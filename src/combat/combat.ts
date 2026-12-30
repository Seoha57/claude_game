import type { CombatState, Enemy, Player } from '../types';
import { ENEMY_DEFS, ENEMY_INDEX, enemyName, clockworkTurnStart } from '../content/enemies';
import { relicStrike, drawCards, shuffle, maybeTriggerPhase, applyEnemyStatus, dealDamage, cheatDeath } from './effects';
import { applyStatus, getStatus, BULWARK_MAX } from './statuses';
import { makeRng, randInt, uid } from '../rng';
import { getModifiers } from '../ascension';
import { getRunOrNull } from '../state';
import { checkBurnKill } from '../achievements';
import { getEffectiveDef } from '../content/cards';
import { getActiveSynergies, RELIC_DEFS, SYNERGY_SETS } from '../content/relics';
import { POTION_LIST } from '../content/potions';
import { t, tName, tTarget } from '../i18n';
import { logLine } from './log';
import { towerFloorRule } from '../tower-floors';
import { activeCurrent, currentEnemyHpMult, CURRENT_DEFS, CURRENT_TUNING } from '../run/currents';
import { foesDown } from './foes';
import { ALT_TUNING } from '../content/alt-starts';
import { activeCompanion, COMPANION_DEFS, COMPANION_TUNING } from '../content/companions';

const PLAYER_DRAW = 5;
// 매 턴 2 회복으로 전환된 캐릭터 시작 유물
// 매 턴 회복으로 전환된 캐릭터 시작 유물 → 회복량.
// 피의 성배만 1인 이유: 혈술사는 흡혈로도 회복해서 2를 주면 지속력이 중첩된다.
const TURN_HEAL_RELICS: Record<string, number> = {
  burning_blood: 2,
  energy_battery: 2,
  lucky_coin: 2,
  soul_lantern: 2,
  blood_chalice: 1,
  // 총잡이·도적: sim:run 150런에서 둘만 0.7%였다. 턴당 회복이 없는 두 직업이
  // 정확히 최하위였으므로 다른 직업과 같은 축을 맞춰준다.
  gunner_magazine: 2,
  venom_fang: 2,
  // 정령술사: HP가 62로 가장 낮은데 턴당 회복이 공용 유물(영혼의 등불) 2뿐이었다.
  // 회복만 늘려봤을 때 2.0% → 8.0%. HP를 75로 올려도 4.7%에 그쳐서 축은 회복이다.
  spirit_contract: 2,
  eternal_flame: 2,
  knight_crest: 2,
  // 두 번째 시작 (content/alt-starts.ts) — 시그니처 유물이 회복까지 맡던 직업은 바뀐 유물도 맡는다. 공물 제단은 회복까지 주면 81%라 뺐다
  snipers_scope: 2,
  shuriken_pouch: 2,
};

/** 탑 방패가 주는 견고(%). 방패기사의 정체성이자 가장 큰 손잡이. */
export const TOWER_SHIELD_BULWARK = 50;
/**
 * 탑 방패: 턴 시작에 남은 방어도가 이 값 이상이면 에너지 +1 (0이면 끔).
 * 2026-12-08 실험 — 사용자 테스트에서 "코스트가 모자라다". sim:class knight 1000판 A0/A5, 시드 1000.
 *   기준(끔, 견고 50)            52.7% / 33.4%
 *   10 이상, 견고 50             60.5% / 41.8%  (+8%p — 너무 셈)
 *   15 이상, 견고 50             57.4% / 37.7%
 *   20 이상, 견고 50             55.2% / 36.5%
 *   10 이상, 견고 40             54.5% / 35.2%
 *   10 이상, 견고 30             49.2% / 30.6%
 *   (비교) 2코 넷(반격 태세·짓누르는 방패·방패 회전·참호)을 1코로  57.9% / 33.6%
 *   (비교) 반격 태세만 1코                                          54.9% / 34.3%  ← 이걸 골랐다
 */
export const TOWER_SHIELD_ENERGY_AT = 0;

export function startCombat(player: Player, enemyDefIds: string[], seed: number): CombatState {
  const rng = makeRng(seed);
  const enemies: Enemy[] = enemyDefIds.map((id) => spawnEnemy(id, rng));

  // Reset combat-only fields
  player.block = 0;
  player.energy = player.maxEnergy;
  player.statuses = {};
  player.draw = shuffle(rng, player.deck.slice());
  player.hand = [];
  player.discard = [];
  player.exhaust = [];

  const state: CombatState = {
    player,
    enemies,
    turn: 0,
    phase: 'start',
    log: [],
    rng,
    flags: {},
  };

  // Decide initial intents
  for (const e of enemies) {
    e.intent = ENEMY_DEFS[e.defId].decideIntent(state, e, 0);
  }

  // Apply relic effects BEFORE first turn so diceMinimum etc. are set
  const run = getRunOrNull();
  const energyBefore = state.player.energy;
  if (run) applyRelicCombatStart(run.player.relics, state);
  const dailyPlayer = run?.dailyConfig?.combatStartStatus;
  if (dailyPlayer) applyStatus(state.player, dailyPlayer.status, dailyPlayer.amount);
  if (run?.dailyConfig?.startStr) applyStatus(state.player, 'strength', run.dailyConfig.startStr);
  // 시련의 탑 층 규칙 (src/tower-floors.ts) — 적 쪽은 spawnEnemy, 손패·에너지는 beginPlayerTurn이 읽는다
  const floorRule = towerFloorRule(run);
  if (floorRule) {
    if (floorRule.playerStatus) applyStatus(state.player, floorRule.playerStatus.status, floorRule.playerStatus.amount);
    state.log.push(logLine(() => `🗼 ${t('층 규칙')}: ${floorRule.name} — ${floorRule.desc}`));
  }
  // 전투 시작 유물의 에너지(행운의 주사위·아드레날린·시간 초월·태엽 장치)는 첫 턴에 얹는다.
  // beginPlayerTurn이 에너지를 최대치로 채우면서 지워 버려, 2026-12-08까지 이 유물들의 에너지는 아무 일도 안 했다.
  const relicEnergy = state.player.energy - energyBefore;
  // 챕터 기류 (run/currents.ts) — 나에게 취약(순풍의 첫 턴 카드는 아래). 적 쪽은 spawnEnemy가 건다
  const cur = activeCurrent(run);
  if (cur) {
    const def = CURRENT_DEFS[cur];
    state.log.push(logLine(() => `${def.icon} ${def.name} — ${def.desc}`));
    if (cur === 'bloody_field') applyStatus(state.player, 'vulnerable', CURRENT_TUNING.bloodyVuln);
  }

  beginPlayerTurn(state);
  if (relicEnergy > 0) state.player.energy += relicEnergy;
  // 순풍: 첫 턴 카드 더 (첫 턴 에너지 +1은 A5 +5%p라 바꿨다)
  if (cur === 'tailwind') drawCards(state, CURRENT_TUNING.tailwindDraw);
  return state;
}

export function spawnEnemy(defId: string, rng: () => number): Enemy {
  const def = ENEMY_DEFS[defId];
  const run = getRunOrNull();
  const mods = getModifiers(run?.ascension ?? 0);
  const baseHp = randInt(rng, def.hpRange[0], def.hpRange[1]);
  // 데일리 제약: 적 HP 배율
  const dailyMult = run?.dailyConfig?.enemyHpMult ?? 1;
  const floorRule = towerFloorRule(run);
  const hp = Math.round(baseHp * mods.enemyHpMult * dailyMult * (floorRule?.enemyHpMult ?? 1) * currentEnemyHpMult(run));
  const enemy: Enemy = {
    uid: uid(),
    defId,
    hp,
    maxHp: hp,
    block: 0,
    statuses: {},
    intent: { kind: 'unknown' },
    turn: 0,
  };
  // 전장 물체는 등반·도전·기류 보정을 받지 않는다 — 숫자는 field-objects.ts 그대로
  if (def.object) { enemy.hp = enemy.maxHp = baseHp; return enemy; }
  if (mods.enemyStrBonus > 0) {
    applyStatus(enemy, 'strength', mods.enemyStrBonus);
  }
  const dailyStr = run?.dailyConfig?.enemyStrBonus ?? 0;
  if (dailyStr > 0) {
    applyStatus(enemy, 'strength', dailyStr);
  }
  const dailyEnemy = run?.dailyConfig?.enemyStartStatus;
  if (dailyEnemy) applyStatus(enemy, dailyEnemy.status, dailyEnemy.amount);
  if (floorRule?.enemyStatus) applyStatus(enemy, floorRule.enemyStatus.status, floorRule.enemyStatus.amount);
  // 챕터 기류 (run/currents.ts)
  const cur = activeCurrent(run);
  // 핏빛 달은 엘리트만 — 보스까지 세지면 A5 -4%p였다
  if (cur === 'blood_moon' && ENEMY_INDEX[defId]?.kind === 'elite') applyStatus(enemy, 'strength', CURRENT_TUNING.bloodMoonStr);
  if (cur === 'bloody_field') applyStatus(enemy, 'vulnerable', CURRENT_TUNING.bloodyVuln);
  return enemy;
}

export function beginPlayerTurn(state: CombatState): void {
  state.turn += 1;
  state.phase = 'player';
  state.flags.drawToFront = false; // 턴 시작 드로우는 손패 오른쪽으로 (아래 끝에서 다시 켠다)
  // 전투 로그의 적 턴 강조가 이 줄에서 끝난다(combat-ui.ts). 이 줄을 아무도 안 남겨서,
  // 적 턴 뒤 내 턴에 낸 카드까지 적 행동처럼 빨갛게 강조됐다. 첫 턴은 앞에 적 턴이 없다.
  if (state.turn > 1) state.log.push(logLine(() => `── ${t('플레이어 턴')} ──`));
  const p = state.player;
  // 1턴째에는 방어도를 지우지 않는다. startCombat이 유물(닻·용의 비늘·튼튼한
  // 장화·황금 칩)을 먼저 적용한 뒤 이 함수를 부르기 때문에, 지우면 "전투 시작 시
  // 방어도 +N" 유물이 통째로 무효가 된다 — 실제로 네 개가 0을 주고 있었다.
  // 견고(방패기사)면 방어도 일부가 남는다. 최대 BULWARK_MAX% — 다 남기면 끝없이 쌓인다.
  if (state.turn > 1) {
    const keep = Math.min(BULWARK_MAX, getStatus(p.statuses, 'bulwark'));
    const kept = keep > 0 ? Math.floor((p.block * keep) / 100) : 0;
    if (kept > 0) state.log.push(logLine(() => `${t('견고')} → ${t('방어도')} ${kept} ${t('유지')}`));
    p.block = kept;
  }
  p.energy = Math.max(0, p.maxEnergy + (towerFloorRule(getRunOrNull())?.energyDelta ?? 0));
  // 탑 방패: 남은 방어도가 넉넉하면 에너지 +1 (실험 손잡이 — 0이면 끔)
  if (TOWER_SHIELD_ENERGY_AT > 0 && state.turn > 1 && p.block >= TOWER_SHIELD_ENERGY_AT
      && getRunOrNull()?.player.relics.includes('tower_shield')) {
    p.energy += 1;
    state.log.push(logLine(() => `${t('탑 방패')} → ${t('에너지')} +1`));
  }
  state.flags.firstAttackThisTurn = true;
  state.flags.lastPlayedType = undefined;
  // Reset per-turn signature counters
  state.flags.cardsPlayedThisTurn = 0;
  state.flags.fighterProcThisTurn = false;
  state.flags.resonanceUsedThisTurn = false;
  state.flags.hemocoreUsedThisTurn = false;
  state.flags.tuningForkUsedThisTurn = false;
  state.flags.attacksThisTurn = 0;
  clockworkTurnStart(state);

  // Innate cards — on turn 1 only, pull all innates from draw pile to hand
  // up to hand cap (10). Then normal draw fills the rest.
  if (state.turn === 1) {
    const innates: typeof p.draw = [];
    const rest: typeof p.draw = [];
    for (const c of p.draw) {
      const def = getEffectiveDef(c);
      if (def.innate) innates.push(c);
      else rest.push(c);
    }
    p.draw = rest;
    for (const c of innates) {
      // 손패가 차면 남은 선천 카드는 뽑을 더미 맨 위로 돌려놓는다 (예전엔 그 전투에서 사라졌다)
      if (p.hand.length >= 10) p.draw.push(c);
      else p.hand.push(c);
    }
  }

  // Per-turn relic effects
  const run = getRunOrNull();
  // 동행 용병 (content/companions.ts) — 방패병·궁수는 내 턴이 시작될 때
  const comp = activeCompanion(run);
  if (comp === 'shieldbearer') {
    p.block += COMPANION_TUNING.shieldBlock;
    state.log.push(logLine(() => `${COMPANION_DEFS.shieldbearer.icon} ${COMPANION_DEFS.shieldbearer.name} → ${t('방어도')} +${COMPANION_TUNING.shieldBlock}`));
  } else if (comp === 'archer') {
    companionStrike(state, 'archer', COMPANION_TUNING.archerDmg, true);
  }
  if (run) {
    if (run.player.relics.includes('demon_seal') && state.turn % 2 === 0) applyStatus(p, 'strength', 1);
    if (run.player.relics.includes('mage_orb')) {
      const alive = state.enemies.filter((e) => e.hp > 0);
      if (alive.length > 0) {
        const target = alive[Math.floor(state.rng() * alive.length)];
        // Direct damage (non-attack, no strength/vuln scaling)
        // 4로 시작해 4턴째부터 턴마다 1씩 커진다. 고정 4는 적 HP가 불어나는
        // 고단계에서 값이 떨어졌다 (A10 7.8 → 9.5%).
        const orb = 4 + Math.max(0, state.turn - 3);
        const absorbed = Math.min(target.block, orb);
        target.block -= absorbed;
        target.hp = Math.max(0, target.hp - (orb - absorbed));
        // 마법사는 턴당 회복 수단이 없는 유일한 직업이었다 (65 HP, 10개 중 9위).
        // 런 시뮬에서 회복을 가진 직업들이 상위를 쓸고 있었고, 마법사는 보스도
        // 못 보고 평균 8.6노드에서 끝났다. 결정이 때린 만큼 조금 돌려받는다.
        p.hp = Math.min(p.maxHp, p.hp + 2);
        state.log.push(logLine(() => `${t('마탑의 결정')} → ${tTarget(enemyName(target.defId))} ${orb} ${t('데미지')}`));
        maybeTriggerPhase(state, target);
      }
    }
    if (run.player.relics.includes('storm_core')) {
      const alive = state.enemies.filter((e) => e.hp > 0);
      if (alive.length > 0) {
        const target = alive[Math.floor(state.rng() * alive.length)];
        const absorbed = Math.min(target.block, 6);
        target.block -= absorbed;
        target.hp = Math.max(0, target.hp - (6 - absorbed));
        state.log.push(logLine(() => `${t('폭풍의 핵')} → ${tTarget(enemyName(target.defId))} 6 ${t('데미지')}`));
        maybeTriggerPhase(state, target);
      }
    }
    // 서리의 핵·폭풍의 깃발: 매 턴이던 것을 짝수 턴만 (2026-12-16, 희귀 평균 +13.4%p 중 +22.6 · 언커먼 +9.2 중 +15.2)
    if (run.player.relics.includes('frost_core') && state.turn % 2 === 0) {
      const alive = state.enemies.filter((e) => e.hp > 0);
      if (alive.length > 0) {
        const target = alive[Math.floor(state.rng() * alive.length)];
        applyStatus(target, 'weak', 1);
        state.log.push(logLine(() => `${t('서리의 핵')} → ${enemyName(target.defId)} ${t('약화')} +1`));
      }
    }
    if (run.player.relics.includes('storm_banner') && state.turn % 2 === 0) p.block += 3;
    // 시너지 폭풍의 눈(폭풍의 깃발 + 폭풍의 핵): 매 턴 모든 적에게 취약 +1
    if (run.player.relics.includes('storm_banner') && run.player.relics.includes('storm_core')) {
      for (const e of state.enemies) if (e.hp > 0) applyStatus(e, 'vulnerable', 1);
    }
    if (run.player.relics.includes('bag_of_marbles')) {
      for (const e of state.enemies) if (e.hp > 0) applyStatus(e, 'vulnerable', 1);
    }
    if (run.player.relics.includes('incendiary_round')) {
      for (const e of state.enemies) if (e.hp > 0) applyStatus(e, 'burn', 2);
    }
    if (run.player.relics.includes('ember_charm')) {
      const alive = state.enemies.filter((e) => e.hp > 0);
      if (alive.length > 0) {
        const tgt = alive[Math.floor(state.rng() * alive.length)];
        applyStatus(tgt, 'burn', 2);
        state.log.push(logLine(() => `${t('불씨 부적')} → ${enemyName(tgt.defId)} ${t('화상')} +2`));
      }
    }
    // 성배: 재생이 소모된 만큼 3까지 되돌린다
    if (run.player.relics.includes('holy_chalice')) {
      const regen = getStatus(p.statuses, 'regen');
      if (regen > 0 && regen < 3) applyStatus(p, 'regen', 3 - regen);
    }
    // 투혼: 5턴째부터 매 턴 힘 +1. 원래 전투 시작 시 +1 한 번이 전부라 긴
    // 전투에서 값이 떨어졌다 (A10 6.8 → 7.8%). 3턴째부터로 하면 A0가 터진다.
    if (run.player.relics.includes('fighting_spirit') && state.turn >= 5) {
      applyStatus(p, 'strength', 1);
      state.log.push(logLine(() => `${t('투혼')} → ${t('힘')} +1`));
    }
    for (const [r, amount] of Object.entries(TURN_HEAL_RELICS)) {
      if (!run.player.relics.includes(r)) continue;
      const before = p.hp;
      p.hp = Math.min(p.maxHp, p.hp + amount);
      if (p.hp > before) state.log.push(logLine(() => `${t(RELIC_DEFS[r].name)} → ${t('회복')} +${p.hp - before}`));
    }
  }

  // ── 갬블러 주사위 ──
  if (run?.characterClass === 'gambler') {
    if (state.flags.fixedDice) {
      state.flags.diceRoll = state.flags.fixedDice;
      state.flags.fixedDice = undefined;
      state.log.push(logLine(() => `🎲 ${t('주사위 고정!')} → ${state.flags.diceRoll}`));
    } else {
      let roll = 1 + Math.floor(state.rng() * 3); // 1~3
      if (state.flags.diceReroll && roll === 1) {
        const prev = roll;
        roll = 1 + Math.floor(state.rng() * 3);
        state.log.push(logLine(() => `🎲 ${t('리롤!')} ${prev} → ${roll}`));
      }
      if (state.flags.diceMinimum && roll < state.flags.diceMinimum) {
        roll = state.flags.diceMinimum;
        state.log.push(logLine(() => `🎲 ${t('최솟값 보정')} → ${roll}`));
      }
      state.flags.diceRoll = roll;
      state.log.push(logLine(() => `🎲 ${t('주사위')} → ${state.flags.diceRoll}`));
    }
    // 더하기(판돈 올리기 등)는 굴린 다음에 — 2026-12-16 전엔 "다음 턴 🎲 → 5"처럼 자연 최대(3)를 넘는 값으로
    // 고정해서 굴림이 없어지고 최솟값·리롤 카드와도 따로 놀았다(고정 카드들이 갬블러 커먼·언커먼 평균보다 +11~14%p).
    if (state.flags.diceBonus) {
      const bonus = state.flags.diceBonus;
      state.flags.diceBonus = undefined;
      state.flags.diceRoll = (state.flags.diceRoll ?? 1) + bonus;
      state.log.push(logLine(() => `🎲 +${bonus} → ${state.flags.diceRoll}`));
    }
    // 룰렛 구슬 (갬블러 두 번째 시작)
    if (run.player.relics.includes('roulette_ball') && (state.flags.diceRoll ?? 1) >= ALT_TUNING.rouletteAt) {
      p.energy += 1;
      state.log.push(logLine(() => `${t('룰렛 구슬')} → ${t('에너지')} +1`));
    }
  }

  // ── 드론 화력 ──
  fireDrones(state);

  // Start-of-turn statuses for player
  applyStartOfTurnStatuses(p, state, () => t('플레이어'));
  cheatDeath(state);
  if (p.hp <= 0) { state.phase = 'lost'; return; }

  // 데일리 제약: 손패 ±N
  const drawCount = Math.max(1, PLAYER_DRAW + (run?.dailyConfig?.handDrawDelta ?? 0) + (towerFloorRule(run)?.handDrawDelta ?? 0));
  drawCards(state, drawCount);
  // 회중시계: 3의 배수 턴에 2장 더
  if (state.turn % 3 === 0 && run?.player.relics.includes('pocket_watch')) {
    drawCards(state, POCKET_WATCH_DRAW);
    state.log.push(logLine(() => `${t('회중시계')} → ${t('카드')} +${POCKET_WATCH_DRAW}`));
  }
  if (run?.player.relics.includes('hourglass')) drawCards(state, 1);
  // 영원한 모래시계: 시간의 모래시계(매 턴 1장)와 숫자만 다르던 것을 짝수 턴 몰아 받기로 (2026-12-11)
  if (run?.player.relics.includes('eternal_hourglass') && state.turn % 2 === 0) { drawCards(state, 1); p.energy += 1; }
  if (run?.player.relics.includes('void_crown')) drawCards(state, 1);
  // 여기부터 턴 중 드로우(카드·물약·유물)는 손패 맨 왼쪽에 들어간다 (2026-12-10 테스터: 오른쪽 끝에 붙으면
  // 휴대폰에서 밀어야 보였다. 이미 아는 카드 사이에서 새로 뽑은 걸 바로 찾게)
  state.flags.drawToFront = true;
}

export function fireDrones(state: CombatState): void {
  const p = state.player;
  const str = getStatus(p.statuses, 'strength');
  const alive = () => state.enemies.filter((e) => e.hp > 0);
  const pick = () => { const a = alive(); return a.length > 0 ? a[Math.floor(state.rng() * a.length)] : null; };

  const droneBasic = getStatus(p.statuses, 'drone_basic');
  if (droneBasic > 0) {
    const tgt = pick();
    if (tgt) {
      const dmg = droneBasic + str;
      const absorbed = Math.min(tgt.block, dmg);
      tgt.block -= absorbed;
      tgt.hp = Math.max(0, tgt.hp - (dmg - absorbed));
      state.log.push(logLine(() => `${t('경량 드론')} → ${tTarget(enemyName(tgt.defId))} ${dmg} ${t('데미지')}`));
      maybeTriggerPhase(state, tgt);
    }
  }

  const droneHeavy = getStatus(p.statuses, 'drone_heavy');
  if (droneHeavy > 0 && state.turn % 2 === 0) {
    const tgt = pick();
    if (tgt) {
      const dmg = droneHeavy + str;
      const absorbed = Math.min(tgt.block, dmg);
      tgt.block -= absorbed;
      tgt.hp = Math.max(0, tgt.hp - (dmg - absorbed));
      state.log.push(logLine(() => `${t('중형 드론')} → ${tTarget(enemyName(tgt.defId))} ${dmg} ${t('데미지')}`));
      maybeTriggerPhase(state, tgt);
    }
  }

  const droneAoe = getStatus(p.statuses, 'drone_aoe');
  if (droneAoe > 0 && state.turn % 3 === 0) {
    for (const e of alive()) {
      const dmg = droneAoe + str;
      const absorbed = Math.min(e.block, dmg);
      e.block -= absorbed;
      e.hp = Math.max(0, e.hp - (dmg - absorbed));
      state.log.push(logLine(() => `${t('공성 드론')} → ${tTarget(enemyName(e.defId))} ${dmg} ${t('데미지')}`));
      maybeTriggerPhase(state, e);
    }
  }

  const droneIce = getStatus(p.statuses, 'drone_ice');
  if (droneIce > 0 && state.turn % 2 === 0) {
    const tgt = pick();
    if (tgt) {
      const log = (make: () => string) => state.log.push(logLine(make));
      applyEnemyStatus(tgt, 'freeze', droneIce, log);
    }
  }

  const droneBurn = getStatus(p.statuses, 'drone_burn');
  if (droneBurn > 0) {
    const tgt = pick();
    if (tgt) {
      applyStatus(tgt, 'burn', droneBurn);
      state.log.push(logLine(() => `${t('화염 드론')} → ${tTarget(enemyName(tgt.defId))} ${t('화상')} +${droneBurn}`));
    }
  }

  const droneRecon = getStatus(p.statuses, 'drone_recon');
  if (droneRecon > 0) {
    drawCards(state, droneRecon);
    state.log.push(logLine(() => `${t('정찰 드론')} → ${droneRecon}${t('장 드로우')}`));
  }

  const droneShield = getStatus(p.statuses, 'drone_shield');
  if (droneShield > 0 && state.turn % 2 === 0) {
    p.block += droneShield;
    state.log.push(logLine(() => `${t('보호 드론')} → ${t('방어도')} +${droneShield}`));
  }
}

function applyStartOfTurnStatuses(c: any, state: CombatState, name: () => string): void {
  const poison = getStatus(c.statuses, 'poison');
  if (poison > 0) {
    c.hp = Math.max(0, c.hp - poison);
    applyStatus(c, 'poison', -1);
    state.log.push(logLine(() => `${name()} ${t('중독')} ${poison} ${t('데미지')}`));
    // 도트로 보스가 절반 HP를 넘겼을 수 있으니 페이즈 전환 체크
    if (c !== state.player) maybeTriggerPhase(state, c);
  }
}

export const POCKET_WATCH_DRAW = 2;
export const TEMPERANCE_BLOCK = 8;

/** 용병의 한 대 — 공격이 아니라 힘·약화가 안 붙고, 방어도는 깎는다. 전장 물체는 노리지 않는다 */
function companionStrike(state: CombatState, id: 'spearman' | 'archer', n: number, random: boolean): void {
  const foes = state.enemies.filter((e) => e.hp > 0 && !ENEMY_DEFS[e.defId]?.object);
  if (foes.length === 0) return;
  const target = random ? foes[Math.floor(state.rng() * foes.length)] : foes[0];
  const hp = dealDamage(state, { statuses: {} }, target, n, false);
  state.log.push(logLine(() => `${COMPANION_DEFS[id].icon} ${COMPANION_DEFS[id].name} → ${tTarget(enemyName(target.defId))} ${hp} ${t('데미지')}`));
}

export function endPlayerTurn(state: CombatState): void {
  const p = state.player;
  // 턴을 끝낸 뒤에 태어난 적(점액 새끼)은 다음 턴부터 움직인다 — 예고도 못 보고 바로 맞았다 (2026-12-30)
  const acting = state.enemies.slice();

  // 창병 — 내 턴이 끝날 때 맨 앞 적에게 (적이 치기 전)
  if (activeCompanion(getRunOrNull()) === 'spearman') companionStrike(state, 'spearman', COMPANION_TUNING.spearDmg, false);

  // 절제의 부적 — 남긴 에너지 1당 방어도 (적 턴을 막는다)
  if (p.energy > 0 && getRunOrNull()?.player.relics.includes('temperance_charm')) {
    const gain = p.energy * TEMPERANCE_BLOCK;
    p.block += gain;
    state.log.push(logLine(() => `${t('절제의 부적')} → ${t('방어도')} +${gain}`));
  }

  // 저주 카드 턴 종료 효과 (손에 있을 때)
  let doubts = 0;
  for (const c of p.hand) {
    if (c.defId === 'decay') {
      p.hp = Math.max(0, p.hp - 2);
      state.log.push(logLine(() => `${t('부식')} → HP -2`));
      cheatDeath(state);
    } else if (c.defId === 'doubt') {
      doubts += 1;
    }
  }
  if (p.hp <= 0) { state.phase = 'lost'; return; }

  // End-of-turn hand handling
  const retained: typeof p.hand = [];
  for (const c of p.hand) {
    const def = getEffectiveDef(c);
    if (def.retain) {
      retained.push(c);
    } else if (def.ethereal && c.defId !== 'parasite') {
      p.exhaust.push(c);
    } else {
      p.discard.push(c);
    }
  }
  p.hand = retained;

  // Player end-of-turn statuses
  endOfTurnStatuses(p, state, () => t('플레이어'));
  // 의심의 약화는 약화가 하나 줄어든 뒤에 건다 — 먼저 걸면 바로 줄어 아무 일도 안 했다 (2026-12-30)
  if (doubts > 0) {
    applyStatus(p, 'weak', doubts);
    state.log.push(logLine(() => `${t('의심')} → ${t('약화')} +${doubts}`));
  }
  cheatDeath(state);
  if (p.hp <= 0) {
    state.phase = 'lost';
    return;
  }

  state.phase = 'enemy_act';
  state.log.push(logLine(() => `── ${t('턴')} ${state.turn} ${t('적 행동')} ──`));
  for (const e of acting) {
    if (e.hp <= 0) continue;
    e.block = 0;
    // 로그 줄을 두 언어로 만들므로 이름도 그때그때 읽는다 (src/combat/log.ts)
    const eName = () => enemyName(e.defId);
    applyStartOfTurnStatuses(e, state, eName);
    if (e.hp <= 0) continue;
    // Freeze — skip enemy action, consume one stack
    const frozen = getStatus(e.statuses, 'freeze');
    if (frozen > 0) {
      state.log.push(logLine(() => `${eName()} ${t('빙결 — 행동 불가')}`));
      applyStatus(e, 'freeze', -1);
      // 빙결이 완전히 풀리면 보스에게 2턴 면역 부여
      if (getStatus(e.statuses, 'freeze') <= 0 && ENEMY_DEFS[e.defId]?.isBoss) {
        e.freezeImmuneTurns = 2;
        state.log.push(logLine(() => `${eName()} ${t('빙결 저항 — 2턴간 면역')}`));
      }
    } else {
      ENEMY_DEFS[e.defId].act(state, e);
      if (state.player.hp <= 0) {
        state.phase = 'lost';
        return;
      }
      // 보스 빙결 면역 쿨다운 감소 (행동한 턴에만 감소)
      if ((e.freezeImmuneTurns ?? 0) > 0) {
        e.freezeImmuneTurns! -= 1;
      }
    }
    // 적이 자기 공격 중 가시 등으로 죽었으면 턴종료 상태처리(재생 부활 등) 스킵
    if (e.hp <= 0) continue;
    endOfTurnStatuses(e, state, eName);
    e.turn += 1;
    e.intent = ENEMY_DEFS[e.defId].decideIntent(state, e, e.turn);
  }

  // 내 취약은 적 턴이 끝나고 줄어든다 (위 endOfTurnStatuses 주석)
  if (getStatus(p.statuses, 'vulnerable') > 0) applyStatus(p, 'vulnerable', -1);

  // Check victory (전장 물체는 남아 있어도 이긴다)
  if (foesDown(state)) {
    state.phase = 'won';
    return;
  }

  beginPlayerTurn(state);
}

function endOfTurnStatuses(c: any, state: CombatState, name: () => string): void {
  const regen = getStatus(c.statuses, 'regen');
  // 죽은 대상은 재생으로 부활하지 않는다
  if (regen > 0 && c.hp > 0) {
    if (c.maxHp !== undefined) {
      c.hp = Math.min(c.maxHp, c.hp + regen);
      state.log.push(logLine(() => `${name()} ${t('재생')} ${regen} ${t('회복')}`));
      // 성직자 신성한 인장: 재생이 발동할 때마다 방어도 +3
      if (c === state.player) {
        const run = getRunOrNull();
        if (run?.player.relics.includes('holy_seal')) {
          c.block += 2;
          state.log.push(logLine(() => `${t('신성한 인장')} → ${t('방어도')} +2`));
        }
        if (run?.player.relics.includes('verdict_scripture')) {
          relicStrike(state, ALT_TUNING.verdict, () => t('징벌의 성구'), (make) => state.log.push(logLine(make)));
        }
      }
    }
    applyStatus(c, 'regen', -1);
  }
  const ritual = getStatus(c.statuses, 'ritual');
  if (ritual > 0) {
    applyStatus(c, 'strength', ritual);
    state.log.push(logLine(() => `${name()} ${t('의식')}: ${t('힘')} +${ritual}`));
  }
  const metal = getStatus(c.statuses, 'metallicize');
  if (metal > 0) {
    c.block += metal;
  }
  // 방패 광휘(방패기사): 턴 끝에 남은 방어도의 N%만큼 모든 적에게 (공격이 아니라 힘이 안 붙는다)
  const radiant = c === state.player ? getStatus(c.statuses, 'radiant_shield') : 0;
  if (radiant > 0) {
    const dmg = Math.floor((c.block * radiant) / 100);
    if (dmg > 0) {
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        const hp = dealDamage(state, c, e, dmg, false);
        state.log.push(logLine(() => `${t('방패 광휘')} → ${tTarget(enemyName(e.defId))} ${hp} ${t('데미지')}`));
      }
    }
  }
  // Burn — direct damage at end of turn (block doesn't absorb), then decay
  const burn = getStatus(c.statuses, 'burn');
  if (burn > 0) {
    const wasAlive = c.hp > 0;
    c.hp = Math.max(0, c.hp - burn);
    state.log.push(logLine(() => `${name()} ${t('화상')} ${burn} ${t('데미지')}`));
    applyStatus(c, 'burn', -1);
    // Achievement: enemy killed by burn (c is enemy if it's not the player object)
    if (wasAlive && c.hp <= 0 && c !== state.player) {
      checkBurnKill();
    }
    // 도트로 보스가 절반 HP를 넘겼을 수 있으니 페이즈 전환 체크
    if (c !== state.player) maybeTriggerPhase(state, c);
  }
  // decay debuffs/buffs that decay
  // 내 취약은 여기서 줄이지 않고 적 턴이 끝난 뒤 줄인다(endPlayerTurn 끝) — 취약은 적이 칠 때만 의미가 있는데,
  // 적이 내 턴 전에 건 취약이 적이 치기 전에 하나 줄어 '취약 1'은 아무 일도 안 했다(2026-12-13).
  // 바꾼 전후 (sim:level 2000판, 시드 8700000, 열두 직업 평균): A0 54.9→54.5%, A5 33.1→33.1%, A10 9.2→9.2%.
  // 직업별로 ±0.8%p 안 — 적이 거는 취약이 대부분 2 이상이라 실제 차이는 '취약 1'과 상태 칸 표시뿐이다.
  for (const k of ['vulnerable', 'weak', 'frail'] as const) {
    if (k === 'vulnerable' && c === state.player) continue;
    if (getStatus(c.statuses, k) > 0) applyStatus(c, k, -1);
  }
}

export function canPlayCard(state: CombatState, costAfterMods: number): boolean {
  return state.player.energy >= costAfterMods;
}

/** 지금 전투가 엘리트·보스인가. 무한 던전은 5의 배수 웨이브(엘리트·보스)다. */
function isEliteOrBossFight(): boolean {
  const run = getRunOrNull();
  if (!run) return false;
  if (run.endless) return run.endless.wave > 0 && run.endless.wave % 5 === 0;
  const node = run.map.find((n) => n.id === run.currentNodeId);
  return node?.kind === 'elite' || node?.kind === 'boss';
}

export function applyRelicCombatStart(relics: string[], cs: CombatState): void {
  if (relics.includes('vajra')) applyStatus(cs.player, 'strength', 1);
  if (relics.includes('fighting_spirit')) applyStatus(cs.player, 'strength', 1);
  if (relics.includes('oddly_smooth_stone')) applyStatus(cs.player, 'dexterity', 2);
  // 탑 방패(방패기사 시그니처): 견고 — 턴이 넘어가도 방어도 절반이 남는다
  if (relics.includes('tower_shield')) applyStatus(cs.player, 'bulwark', TOWER_SHIELD_BULWARK);
  if (relics.includes('anchor')) cs.player.block += 10;
  if (relics.includes('frozen_dart')) {
    for (const e of cs.enemies) applyStatus(e, 'weak', 1);
  }
  if (relics.includes('thick_hide')) applyStatus(cs.player, 'metallicize', 2);
  if (relics.includes('holy_charm')) drawCards(cs, 3);
  // 강철 의지: 무쇠 팔찌(힘 +1)를 키운 것뿐이던 보스 유물 — 큰 싸움에서만 크게 (2026-12-11)
  if (relics.includes('iron_will')) applyStatus(cs.player, 'strength', isEliteOrBossFight() ? 3 : 1);
  if (relics.includes('sturdy_boots')) cs.player.block += cs.player.hp * 2 <= cs.player.maxHp ? 15 : 5;
  if (relics.includes('dragon_scale')) { cs.player.block += 20; applyStatus(cs.player, 'metallicize', 3); }
  if (relics.includes('adrenaline_surge')) {
    cs.player.energy += 2;
    drawCards(cs, 2);
  }
  if (relics.includes('spiked_armor')) applyStatus(cs.player, 'thorns', 3);
  if (relics.includes('thorn_mail')) { applyStatus(cs.player, 'thorns', 3); applyStatus(cs.player, 'metallicize', 3); }
  if (relics.includes('spiked_shield')) { cs.player.block += 6; applyStatus(cs.player, 'thorns', 2); }
  if (relics.includes('ember_stone')) {
    for (const e of cs.enemies) applyStatus(e, 'burn', 4);
  }
  if (relics.includes('titan_heart')) applyStatus(cs.player, 'strength', 1);
  if (relics.includes('berserk_mask')) applyStatus(cs.player, 'strength', 3);
  if (relics.includes('kinetic_belt')) { applyStatus(cs.player, 'dexterity', 1); drawCards(cs, 1); }
  // 격노의 깃발: 언커먼인데 힘 +3이 보스 유물보다 셌다(+23.7%p). 힘 +2로도 +18 — 힘은 값이 커서 몰린 때만 크게 준다.
  if (relics.includes('fury_banner')) applyStatus(cs.player, 'strength', cs.player.hp * 2 <= cs.player.maxHp ? 3 : 1);
  if (relics.includes('phoenix_feather')) applyStatus(cs.player, 'regen', 5);
  if (relics.includes('champion_belt')) {
    applyStatus(cs.player, 'strength', 1);
    applyStatus(cs.player, 'dexterity', 1);
  }
  if (relics.includes('holy_chalice')) applyStatus(cs.player, 'regen', 3);
  if (relics.includes('prototype_chip')) applyStatus(cs.player, 'drone_basic', 6);
  if (relics.includes('war_drum')) {
    for (const e of cs.enemies) { applyStatus(e, 'weak', 1); applyStatus(e, 'vulnerable', 1); }
  }
  if (relics.includes('master_scabbard')) {
    applyStatus(cs.player, 'strength', 2); drawCards(cs, 1);
  }
  if (relics.includes('iron_gauntlet')) {
    applyStatus(cs.player, 'thorns', 4); cs.player.block += 8;
  }
  if (relics.includes('arcane_focus')) {
    for (const e of cs.enemies) applyStatus(e, 'vulnerable', 2);
    drawCards(cs, 1);
  }
  if (relics.includes('blessed_water')) {
    applyStatus(cs.player, 'regen', 3); applyStatus(cs.player, 'metallicize', 2);
  }
  if (relics.includes('lethal_poison')) {
    for (const e of cs.enemies) applyStatus(e, 'poison', 8);
  }
  if (relics.includes('soul_crystal')) {
    cs.player.energy += 1; cs.player.block += 10;
  }
  if (relics.includes('lucky_die')) cs.player.energy += 1;
  // 공허의 왕관: 드로우만으로는 보스 유물 중 꼴찌였다(-0.4 → 드로우 2·HP -6으로도 +6.8%p, 다른 보스 14~20)
  if (relics.includes('void_crown')) cs.player.energy += 1;
  if (relics.includes('golden_chip')) { cs.player.block += 12; applyStatus(cs.player, 'dexterity', 1); }
  if (relics.includes('gamblers_instinct')) {
    drawCards(cs, 1); applyStatus(cs.player, 'strength', 1);
  }
  // 사냥꾼의 표식: 엘리트·보스 전투만. 무한 던전은 5의 배수 웨이브가 엘리트·보스다.
  if (relics.includes('hunters_mark') && isEliteOrBossFight()) {
    for (const e of cs.enemies) applyStatus(e, 'vulnerable', 3);
    cs.log.push(logLine(() => `${t('사냥꾼의 표식')} → ${t('취약')} +3`));
  }
  if (relics.includes('loaded_die')) {
    applyStatus(cs.player, 'strength', 2); cs.player.block += 4;
  }
  // Synergy sets
  for (const syn of getActiveSynergies(relics)) {
    if (syn.timing !== 'combat_start') continue;
    cs.log.push(logLine(() => `⚡ ${t('시너지')}: ${tName(SYNERGY_SETS.find((x) => x.id === syn.id)!.name)}`));
    switch (syn.id) {
      case 'eye_of_storm':
        break; // 설명대로 매 턴 시작 시 — beginPlayerTurn (2026-12-11: 전투 시작에 한 번만 걸리고 있었다)
      case 'time_beyond':
        cs.player.energy += 1;
        break;
      case 'exploit_weakness':
        for (const e of cs.enemies) applyStatus(e, 'frail', 1);
        break;
      case 'warlord':
        applyStatus(cs.player, 'strength', 2);
        break;
      case 'guardians_oath':
        applyStatus(cs.player, 'metallicize', 4);
        break;
      case 'spirit_bond':
        drawCards(cs, 1); cs.player.block += 4;
        break;
      case 'gamblers_fortune':
        cs.flags.diceMinimum = Math.max(cs.flags.diceMinimum ?? 0, 2);
        break;
      case 'master_alchemist': {
        const run = getRunOrNull();
        if (run && run.player.potions.length < 3) {
          const list = POTION_LIST;
          run.player.potions.push(list[Math.floor(cs.rng() * list.length)].id);
        }
        break;
      }
      case 'perfect_rhythm':
        drawCards(cs, 2);
        break;
      case 'apex_hunter':
        for (const e of cs.enemies) applyStatus(e, 'weak', 2);
        break;
      case 'wildfire':
        for (const e of cs.enemies) applyStatus(e, 'burn', 4);
        break;
      // 6주차 새 시너지 (2026-12-08)
      case 'venom_study':
        for (const e of cs.enemies) applyStatus(e, 'poison', 4);
        break;
      case 'undying_pact':
        applyStatus(cs.player, 'regen', 3);
        break;
      case 'clockwork':
        cs.player.energy += 1;
        break;
      case 'steady_guard':
        applyStatus(cs.player, 'metallicize', 3);
        break;
    }
  }
}
