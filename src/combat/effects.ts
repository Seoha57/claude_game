import type {
  CardInstance,
  CombatState,
  Effect,
  Enemy,
  Note,
  Player,
} from '../types';
import { modifiedAttackDamage, modifiedBlockGain, applyStatus, getStatus, STATUS_INFO } from './statuses';
import { fireDrones } from './combat';
import { getEffectiveDef, cardDef } from '../content/cards';
import { countPlay } from '../content/mastery';
import { ALT_TUNING } from '../content/alt-starts';
import { ENEMY_DEFS, enemyName, clockworkCardPlayed } from '../content/enemies';
import { getRunOrNull } from '../state';
import { playSfx } from '../audio';
import { haptic } from '../haptics';
import { checkRitual } from '../achievements';
import { t, tTarget } from '../i18n';
import { logLine, type Log } from './log';

// Apply raw damage to a combatant, accounting for block. Returns hp damage dealt (post-block).
export function dealDamage(
  state: CombatState,
  attacker: { statuses: any; hp?: number },
  target: { hp: number; block: number; statuses: any; maxHp: number },
  rawAmount: number,
  fromAttack: boolean,
): number {
  // 죽은 공격자는 더 이상 데미지를 줄 수 없음 (가시로 막타 후 남은 다단 히트 차단)
  if (attacker.hp !== undefined && attacker.hp <= 0) return 0;

  let dmg = rawAmount;
  if (fromAttack) {
    dmg = modifiedAttackDamage(rawAmount, attacker as any, target as any);
  }
  // 거울 파편 — 전투마다 플레이어가 처음 받는 공격 한 대를 0으로 (가시는 그대로 반사)
  if (fromAttack && dmg > 0 && target === state.player && !state.flags.mirrorShardUsed
      && getRunOrNull()?.player.relics.includes('mirror_shard')) {
    state.flags.mirrorShardUsed = true;
    state.log.push(logLine(() => `${t('거울 파편')} → ${dmg} ${t('데미지')} ${t('막음')}`));
    dmg = 0;
  }
  const absorbed = Math.min(target.block, dmg);
  target.block -= absorbed;
  // 화면 연출용 누계 — 적 공격을 방어도로 막았을 때 "막음"을 띄운다 (ui/combat-fx.ts)
  if (absorbed > 0 && target === state.player) state.flags.playerBlockAbsorbed = (state.flags.playerBlockAbsorbed ?? 0) + absorbed;
  const hpDmg = dmg - absorbed;
  const hpBefore = target.hp;
  target.hp = Math.max(0, target.hp - hpDmg);
  // 런 기록: 어느 적이 내 HP를 얼마나 깎았나 (run-chronicle.ts — 결과 화면의 "가장 아팠던 적")
  const srcId = (attacker as { defId?: string }).defId;
  if (target === state.player && hpDmg > 0 && srcId) {
    const hurt = (state.flags.hurtBy ??= {});
    hurt[srcId] = (hurt[srcId] ?? 0) + Math.min(hpDmg, hpBefore);
  }
  if (target === state.player) cheatDeath(state);
  // 한방 기록·오버킬 (2026-12-21) — 내 공격이 적에게 들어간 한 대
  if (fromAttack && attacker === state.player && target !== state.player && dmg > 0) {
    const best = state.flags.bestHit;
    if (!best || dmg > best.n) state.flags.bestHit = { n: dmg, card: state.flags.playingCard };
    const uid = (target as Partial<Enemy>).uid;
    if (uid && target.hp === 0 && hpDmg > hpBefore) {
      const ok = (state.flags.overkill ??= {});
      ok[uid] = (ok[uid] ?? 0) + (hpDmg - hpBefore);
    }
  }

  // 가시: 공격을 받기만 하면 발동 (블록으로 전부 막혀도 반사됨, STS 동작)
  if (fromAttack) {
    const thorns = getStatus((target as any).statuses, 'thorns');
    if (thorns > 0) {
      // 반사 데미지는 공격자의 블록을 먼저 깎고, 남으면 HP
      const a = attacker as any;
      const ab = Math.min(a.block ?? 0, thorns);
      if (a.block !== undefined) a.block -= ab;
      if (a.hp !== undefined) a.hp = Math.max(0, a.hp - (thorns - ab));
      if (a === state.player) cheatDeath(state);
    }
  }

  // Phase transition: if target is an enemy and just crossed half HP, fire onHalfHp
  maybeTriggerPhase(state, target as Partial<Enemy>);
  return hpDmg;
}

/** 불사조의 재 — 전투마다 한 번, 플레이어 HP가 0이 되면 이만큼으로 일어선다 */
export const PHOENIX_ASH_HP = 10;
/** 플레이어 HP가 0이 된 자리마다 부른다 (데미지·적의 가시·HP를 내는 카드·중독·부식). 살려 냈으면 true */
export function cheatDeath(state: CombatState): boolean {
  const p = state.player;
  if (p.hp > 0 || state.flags.phoenixUsed || !getRunOrNull()?.player.relics.includes('phoenix_ash')) return false;
  state.flags.phoenixUsed = true;
  p.hp = Math.min(p.maxHp, PHOENIX_ASH_HP);
  state.log.push(logLine(() => `${t('불사조의 재')} → ${t('다시 일어섰다')} (HP ${PHOENIX_ASH_HP})`));
  return true;
}

// 적이 HP 절반 이하로 떨어지면 onHalfHp 페이즈 전환을 한 번 발동.
// 직접 데미지(도트/유물)에서도 호출되도록 export.
export function maybeTriggerPhase(state: CombatState, target: Partial<Enemy>): void {
  if (target.defId === undefined || target.hp === undefined || target.maxHp === undefined) return;
  // 쓰러질 때 한 번 (전장 물체의 폭발·샘) — 데미지·도트·물약 모두 여기를 지난다
  if (target.hp <= 0 && !target.deathFired) {
    const onDeath = ENEMY_DEFS[target.defId]?.onDeath;
    if (onDeath) { target.deathFired = true; onDeath(state, target as Enemy); }
  }
  if (target.hp <= 0 || target.phaseTriggered) return;
  if (target.hp <= target.maxHp / 2) {
    const def = ENEMY_DEFS[target.defId];
    if (def?.onHalfHp) {
      target.phaseTriggered = true;
      const flavor = def.onHalfHp(state, target as Enemy);
      (target as Enemy).phaseLine = flavor;
      const id = target.defId;
      state.log.push(logLine(() => `⚡ ${enemyName(id)}: ${t(flavor)}`));
      playSfx('boss_phase');
      haptic('boss_phase');
    }
  }
}

/** 실제로 얻은 양(민첩·쇠약까지)을 돌려준다 — 로그는 이 값을 적는다 */
export function gainBlock(c: { block: number; statuses: any }, base: number): number {
  const gain = modifiedBlockGain(base, c as any);
  c.block += gain;
  return gain;
}

/**
 * 독니(도적 시그니처): 매 턴 첫 공격에 중독을 얹는다.
 * 중독은 방어도를 무시해서, 도적이 장갑 두꺼운 적을 넘는 유일한 축이다.
 * 600런 A0에서 2 → 4로 올렸을 때 4.8% → 12.5%.
 */
const VENOM_FANG_POISON = 5;
export const CHAIN_LINK_BLOCK = 6;
export const VAMPIRE_FANG_HEAL = 6;

/** 두 번째 시작 유물의 한 대 — 공격이 아니라 힘·취약이 안 붙고, 방어도는 깎는다 */
export function relicStrike(state: CombatState, amount: number, label: () => string, log: Log): void {
  const alive = state.enemies.filter((e) => e.hp > 0);
  if (alive.length === 0 || state.player.hp <= 0) return;
  const tgt = alive[Math.floor(state.rng() * alive.length)];
  const dmg = dealDamage(state, state.player, tgt, amount, false);
  log(() => `${label()} → ${tTarget(enemyName(tgt.defId))} ${dmg} ${t('데미지')}`);
}

function applyVenomFang(isFirstAttack: boolean | undefined, target: Enemy, log: Log): void {
  if (!isFirstAttack) return;
  // 꺼지지 않는 잉걸(마법사 두 번째 시작) — 독니와 같은 자리에서 화상
  if (getRunOrNull()?.player.relics.includes('undying_ember')) {
    applyStatus(target, 'burn', ALT_TUNING.ember);
    log(() => `${t('꺼지지 않는 잉걸')} → ${t('화상')} +${ALT_TUNING.ember}`);
  }
  if (!getRunOrNull()?.player.relics.includes('venom_fang')) return;
  applyStatus(target, 'poison', VENOM_FANG_POISON);
  log(() => `${t('독니')} → ${t('중독')} +${VENOM_FANG_POISON}`);
}

function applyAttackDamage(
  state: CombatState,
  source: Player | Enemy,
  target: Enemy,
  baseAmount: number,
  log: Log,
): number {
  if (target.hp <= 0) return 0;
  applyVenomFang(state.flags.firstAttackThisTurn, target, log);
  const modified = modifyAttackAmount(state, baseAmount);
  const hpDmg = dealDamage(state, source, target, modified, true);
  log(() => `${nameOf(source, state)} → ${nameOf(target, state)}: ${hpDmg} ${t('데미지')}`);
  state.flags.firstAttackThisTurn = false;
  onAttackAfter(state, log);
  return hpDmg;
}

/** 무한 던전 독술 보상: 플레이어가 카드로 거는 중독·화상에만 더한다 (적이 거는 건 그대로). */
function dotBonus(state: CombatState, source: Player | Enemy, status: string): number {
  if (source !== state.player || (status !== 'poison' && status !== 'burn')) return 0;
  return state.flags.endlessDotBonus ?? 0;
}

export function applyEffect(
  state: CombatState,
  effect: Effect,
  source: Player | Enemy,
  targetEnemy: Enemy | null,
  log: Log,
): void {
  const player = state.player;
  switch (effect.kind) {
    case 'damage': {
      const times = effect.times ?? 1;
      const tgt = targetEnemy ?? state.enemies.find((e) => e.hp > 0) ?? null;
      if (!tgt) return;
      for (let i = 0; i < times; i++) {
        if (tgt.hp <= 0) break;
        // 시그니처(독니): 매 턴 첫 공격 시 적에게 중독 부여
        applyVenomFang(state.flags.firstAttackThisTurn, tgt, log);
        const modified = modifyAttackAmount(state, effect.amount);
        const hpDmg = dealDamage(state, source, tgt, modified, true);
        log(() => `${nameOf(source, state)} → ${nameOf(tgt, state)}: ${hpDmg} ${t('데미지')}`);
        state.flags.firstAttackThisTurn = false;
        onAttackAfter(state, log);
      }
      return;
    }
    case 'damage_all': {
      const isFirst = state.flags.firstAttackThisTurn;
      state.flags.firstAttackThisTurn = false;
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        applyVenomFang(isFirst, e, log);
        const modified = modifyAttackAmount(state, effect.amount);
        const hpDmg = dealDamage(state, source, e, modified, true);
        log(() => `${t('전체')} → ${nameOf(e, state)}: ${hpDmg} ${t('데미지')}`);
        onAttackAfter(state, log);
      }
      return;
    }
    case 'block': {
      const gain = gainBlock(source as any, effect.amount);
      log(() => `${nameOf(source, state)} ${t('방어도')} +${gain}`);
      return;
    }
    case 'draw': {
      drawCards(state, effect.amount);
      log(() => `${effect.amount}${t('장 드로우')}`);
      return;
    }
    case 'energy': {
      player.energy += effect.amount;
      log(() => `${t('에너지')} +${effect.amount}`);
      return;
    }
    case 'apply_self': {
      applyStatus(source as any, effect.status, effect.amount);
      log(() => `${nameOf(source, state)} ${statusName(effect.status)} +${effect.amount}`);
      playStatusSfx(effect.status, true);
      if (effect.status === 'ritual') {
        checkRitual(getStatus((source as any).statuses, 'ritual'));
      }
      return;
    }
    case 'apply_enemy': {
      const tgt = targetEnemy ?? state.enemies.find((e) => e.hp > 0) ?? null;
      if (!tgt) return;
      applyEnemyStatus(tgt, effect.status, effect.amount + dotBonus(state, source, effect.status), log);
      playStatusSfx(effect.status, false);
      return;
    }
    case 'apply_all': {
      const amt = effect.amount + dotBonus(state, source, effect.status);
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        applyEnemyStatus(e, effect.status, amt, log);
      }
      log(() => `${t('모든 적에게')} ${statusName(effect.status)} +${amt}`);
      playStatusSfx(effect.status, false);
      return;
    }
    case 'heal': {
      player.hp = Math.min(player.maxHp, player.hp + effect.amount);
      log(() => `${t('회복')} +${effect.amount}`);
      onHealTrigger(state, log);
      return;
    }
    case 'lose_hp': {
      player.hp = Math.max(0, player.hp - effect.amount);
      log(() => `HP -${effect.amount}`);
      cheatDeath(state);
      const ba = getStatus(player.statuses, 'blood_armor');
      if (ba > 0) {
        const blockGain = gainBlock(player, effect.amount * ba);
        log(() => `${t('피의 방벽')} → ${t('방어도')} +${blockGain}`);
      }
      const bp = getStatus(player.statuses, 'blood_power');
      if (bp > 0) {
        applyStatus(player, 'strength', bp);
        log(() => `${t('피의 광기')} → ${t('힘')} +${bp}`);
      }
      const run = getRunOrNull();
      // 드로우는 고단계에서만 유독 셌다 (500판: A10 -4.0%p, A0 -1.0%p).
      // 매 턴 공짜 카드가 긴 전투에서 복리로 불어나 혈술사 혼자 전환율을 끌어올렸다.
      if (run?.player.relics.includes('hemomancy_core') && !state.flags.hemocoreUsedThisTurn) {
        state.flags.hemocoreUsedThisTurn = true;
        const gain = gainBlock(player, 3);
        log(() => `${t('혈술의 핵')} → ${t('방어도')} +${gain}`);
      }
      if (run?.player.relics.includes('blood_bell') && player.hp > 0) damageAllEnemies(state, ALT_TUNING.bell, () => t('핏방울 종'), log);
      return;
    }
    case 'exhaust_random_hand': {
      const eligible = player.hand.filter((c) => c.defId !== 'parasite');
      if (eligible.length === 0) return;
      const pick = eligible[Math.floor(state.rng() * eligible.length)];
      const idx = player.hand.indexOf(pick);
      player.hand.splice(idx, 1);
      player.exhaust.push(pick);
      log(() => t('무작위 카드 소멸'));
      triggerOnExhaust(state, log);
      return;
    }
    case 'discard_random': {
      for (let i = 0; i < effect.amount; i++) {
        if (player.hand.length === 0) break;
        const idx = Math.floor(state.rng() * player.hand.length);
        const [c] = player.hand.splice(idx, 1);
        player.discard.push(c);
      }
      log(() => `${effect.amount}${t('장 무작위 버림')}`);
      return;
    }
    case 'block_all_enemies_attack_lose':
      return;
    case 'conditional': {
      if (evalCondition(state, effect.condition)) {
        for (const inner of effect.then) {
          applyEffect(state, inner, source, targetEnemy, log);
        }
      }
      return;
    }
    case 'damage_per_attack': {
      const count = state.flags.attackCount ?? 0;
      const amount = effect.amount * count;
      if (amount <= 0) return;
      applyEffect(state, { kind: 'damage', amount }, source, targetEnemy, log);
      return;
    }
    case 'damage_per_card_this_turn': {
      const count = state.flags.cardsPlayedThisTurn ?? 0;
      const amount = effect.amount * count;
      if (amount <= 0) return;
      applyEffect(state, { kind: 'damage', amount }, source, targetEnemy, log);
      return;
    }
    case 'fire_all_drones': {
      const times = effect.times ?? 1;
      for (let i = 0; i < times; i++) {
        log(() => t('일제 발사!'));
        fireDrones(state);
      }
      return;
    }
    // ── 갬블러 주사위 효과 (base × dice → 기본 효과로 위임) ──
    case 'damage_dice': {
      const total = effect.base * (state.flags.diceRoll ?? 1);
      applyEffect(state, { kind: 'damage', amount: total, times: effect.times }, source, targetEnemy, log);
      return;
    }
    case 'damage_all_dice': {
      const total = effect.base * (state.flags.diceRoll ?? 1);
      applyEffect(state, { kind: 'damage_all', amount: total }, source, targetEnemy, log);
      return;
    }
    case 'block_dice': {
      const total = effect.base * (state.flags.diceRoll ?? 1);
      applyEffect(state, { kind: 'block', amount: total }, source, targetEnemy, log);
      return;
    }
    case 'apply_enemy_dice': {
      const total = effect.base * (state.flags.diceRoll ?? 1);
      applyEffect(state, { kind: 'apply_enemy', status: effect.status, amount: total }, source, targetEnemy, log);
      return;
    }
    case 'apply_self_dice': {
      const total = effect.base * (state.flags.diceRoll ?? 1);
      applyEffect(state, { kind: 'apply_self', status: effect.status, amount: total }, source, targetEnemy, log);
      return;
    }
    case 'heal_dice': {
      const total = effect.base * (state.flags.diceRoll ?? 1);
      applyEffect(state, { kind: 'heal', amount: total }, source, targetEnemy, log);
      return;
    }
    case 'fix_dice': {
      state.flags.fixedDice = effect.value;
      log(() => `${t('다음 턴 주사위')} ${effect.value}${t('로 고정!')}`);
      return;
    }
    case 'add_dice': {
      state.flags.diceBonus = (state.flags.diceBonus ?? 0) + effect.amount;
      log(() => `🎲 ${t('다음 턴 주사위')} +${effect.amount}`);
      return;
    }
    case 'set_dice_reroll': {
      state.flags.diceReroll = true;
      log(() => `🎲 ${t('주사위가 1이면 다시 굴립니다!')}`);
      return;
    }
    case 'set_dice_minimum': {
      state.flags.diceMinimum = Math.max(state.flags.diceMinimum ?? 0, effect.value);
      log(() => `🎲 ${t('주사위 최솟값')} ${effect.value}!`);
      return;
    }
    case 'lifesteal': {
      const tgt = targetEnemy ?? state.enemies.find((e) => e.hp > 0) ?? null;
      if (!tgt) return;
      const times = effect.times ?? 1;
      let totalHealed = 0;
      const cap = state.flags.endlessLifestealCap;
      for (let i = 0; i < times; i++) {
        const dmgDealt = applyAttackDamage(state, source, tgt, effect.amount, log);
        totalHealed += cap === undefined ? dmgDealt : Math.min(dmgDealt, Math.ceil(effect.amount * cap));
      }
      if (totalHealed > 0) {
        player.hp = Math.min(player.maxHp, player.hp + totalHealed);
        log(() => `${t('흡혈')} +${totalHealed}`);
        onHealTrigger(state, log);
      }
      return;
    }
    case 'lifesteal_all': {
      let totalHealed = 0;
      const capAll = state.flags.endlessLifestealCap;
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        const dmgDealt = applyAttackDamage(state, source, e, effect.amount, log);
        totalHealed += capAll === undefined ? dmgDealt : Math.min(dmgDealt, Math.ceil(effect.amount * capAll));
      }
      if (totalHealed > 0) {
        player.hp = Math.min(player.maxHp, player.hp + totalHealed);
        log(() => `${t('흡혈')} +${totalHealed}`);
        onHealTrigger(state, log);
      }
      return;
    }
    // ── 방패기사: 지금 방어도를 데미지로 (힘·약화·취약은 보통 공격처럼 걸린다) ──
    case 'damage_from_block': {
      const amount = Math.floor((player.block * effect.percent) / 100);
      if (effect.consume && player.block > 0) {
        const lost = player.block;
        player.block = 0;
        log(() => `${t('방어도')} -${lost}`);
      }
      applyEffect(state, { kind: 'damage', amount }, source, targetEnemy, log);
      return;
    }
    case 'damage_all_from_block': {
      const amount = Math.floor((player.block * effect.percent) / 100);
      applyEffect(state, { kind: 'damage_all', amount }, source, targetEnemy, log);
      return;
    }
    case 'apply_self_from_block': {
      const amount = Math.floor((player.block * effect.percent) / 100);
      if (amount > 0) applyEffect(state, { kind: 'apply_self', status: effect.status, amount }, source, targetEnemy, log);
      return;
    }
    case 'block_multiply': {
      const gain = player.block * (effect.factor - 1);
      if (gain <= 0) return;
      player.block += gain;
      log(() => `${t('방어도')} +${gain}`);
      return;
    }
    // ── 음유시인 ──
    case 'melody_advance': {
      for (let i = 0; i < effect.amount; i++) {
        if (stepMelody(state, log)) fireChord(state, log);
      }
      return;
    }
    case 'complete_chord': {
      for (let i = 0; i < 3; i++) {
        if (stepMelody(state, log)) { fireChord(state, log); break; }
      }
      return;
    }
    case 'damage_per_chord': {
      const amount = effect.base + effect.per * (state.flags.chords ?? 0);
      applyEffect(state, { kind: 'damage', amount }, source, targetEnemy, log);
      return;
    }
  }
}

// ── 음유시인: 선율과 화음 (2026-12-10) ─────────────────────────────
// 음표 카드(도·미·솔·자유)를 도→미→솔 순서로 내면 선율이 한 음씩 나아가고, 솔에서 화음이 된다.
// 순서가 아닌 음은 선율을 끊지도 잇지도 않는다(그대로). 음표 없는 카드도 그대로. 턴이 넘어가도 이어진다.
export const MELODY_NOTES = ['do', 'mi', 'sol'] as const;
/** 낡은 류트(음유시인 시작 유물): 화음마다 모든 적에게 */
export const OLD_LUTE_DAMAGE = 4;
/** 낡은 류트: 화음마다 회복 — 다른 직업 시작 유물 대부분이 "매 턴 HP 2 회복"이라 버티는 힘을 화음에 붙였다 */
export const OLD_LUTE_HEAL = 4;

export function nextNote(state: CombatState): (typeof MELODY_NOTES)[number] {
  return MELODY_NOTES[state.flags.melody ?? 0];
}

/** 이 음표 카드를 지금 내면 선율을 잇나, 화음이 되나 — 전투 규칙과 화면 미리보기가 같이 쓴다 */
export function melodyOutcome(state: CombatState, note: Note | undefined): { inMelody: boolean; chord: boolean } {
  if (!note) return { inMelody: false, chord: false };
  const ok = note === 'any' || note === nextNote(state) || getStatus(state.player.statuses, 'perfect_pitch') > 0;
  return { inMelody: ok, chord: ok && (state.flags.melody ?? 0) === MELODY_NOTES.length - 1 };
}

/** 선율 한 음 진행. 이을 때 붙는 파워(박자 타기·마에스트로)가 터진다. 화음이 되면 true — 화음 효과는 부른 쪽이 fireChord로. */
function stepMelody(state: CombatState, log: Log): boolean {
  const p = state.player;
  const m = (state.flags.melody ?? 0) + 1;
  const chord = m >= MELODY_NOTES.length;
  state.flags.melody = chord ? 0 : m;
  if (getRunOrNull()?.player.relics.includes('wind_chime')) relicStrike(state, ALT_TUNING.chime, () => t('작은 풍경'), log);
  const rhythm = getStatus(p.statuses, 'rhythm');
  if (rhythm > 0) {
    const gain = gainBlock(p, rhythm);
    log(() => `${t('박자 타기')} → ${t('방어도')} +${gain}`);
  }
  const strike = getStatus(p.statuses, 'melody_strike');
  if (strike > 0) {
    const alive = state.enemies.filter((e) => e.hp > 0);
    if (alive.length > 0) {
      const tgt = alive[Math.floor(state.rng() * alive.length)];
      const dmg = dealDamage(state, p, tgt, strike, false);
      log(() => `${t('마에스트로')} → ${tTarget(enemyName(tgt.defId))} ${dmg} ${t('데미지')}`);
    }
  }
  return chord;
}

function damageAllEnemies(state: CombatState, amount: number, label: () => string, log: Log): void {
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const dmg = dealDamage(state, state.player, e, amount, false);
    log(() => `${label()} → ${tTarget(enemyName(e.defId))} ${dmg} ${t('데미지')}`);
  }
}

/** 화음 완성 — 유물(낡은 류트·조율 소리굽쇠)과 화음 파워(울림·화음 방벽·교향곡·앙코르) */
export function fireChord(state: CombatState, log: Log): void {
  const p = state.player;
  state.flags.chords = (state.flags.chords ?? 0) + 1;
  log(() => `♪ ${t('화음!')}`);
  const run = getRunOrNull();
  if (run?.player.relics.includes('old_lute')) {
    damageAllEnemies(state, OLD_LUTE_DAMAGE, () => t('낡은 류트'), log);
    const heal = Math.min(p.maxHp - p.hp, OLD_LUTE_HEAL);
    if (heal > 0 && p.hp > 0) {
      p.hp += heal;
      log(() => `${t('낡은 류트')} → HP +${heal}`);
    }
  }
  if (run?.player.relics.includes('tuning_fork') && !state.flags.tuningForkUsedThisTurn) {
    state.flags.tuningForkUsedThisTurn = true;
    p.energy += 1;
    log(() => `${t('조율 소리굽쇠')} → ${t('에너지')} +1`);
  }
  const dmg = getStatus(p.statuses, 'chord_damage');
  if (dmg > 0) damageAllEnemies(state, dmg, () => t('울림'), log);
  const block = getStatus(p.statuses, 'chord_block');
  if (block > 0) {
    const gain = gainBlock(p, block);
    log(() => `${t('화음 방벽')} → ${t('방어도')} +${gain}`);
  }
  const str = getStatus(p.statuses, 'chord_strength');
  if (str > 0) {
    applyStatus(p, 'strength', str);
    log(() => `${t('교향곡')} → ${t('힘')} +${str}`);
  }
  const draw = getStatus(p.statuses, 'chord_draw');
  if (draw > 0) {
    drawCards(state, draw);
    log(() => `${t('앙코르')} → ${draw}${t('장 드로우')}`);
  }
}

function evalCondition(state: CombatState, cond: import('../types').EffectCondition): boolean {
  switch (cond.kind) {
    case 'nth_or_more':
      return (state.flags.cardsPlayedThisTurn ?? 0) >= cond.n;
    case 'first_this_turn':
      return (state.flags.cardsPlayedThisTurn ?? 0) === 1;
    case 'after_type':
      // playCard ensures lastPlayedType holds the PREVIOUS card's type while effects run.
      return state.flags.lastPlayedType === cond.type;
    case 'block_at_least':
      return state.player.block >= cond.n;
    case 'in_melody':
      return !!state.flags.inMelody;
    case 'chord':
      return !!state.flags.chordNow;
    case 'dice_at_least':
      return (state.flags.diceRoll ?? 1) >= cond.n;
  }
}

function nameOf(c: Player | Enemy, _state: CombatState): string {
  if ((c as Player).deck !== undefined) return t('플레이어');
  const e = c as Enemy;
  return enemyName(e.defId);
}

function statusName(key: string): string {
  return (STATUS_INFO as any)[key]?.name ?? key;
}

// 적에게 상태이상 적용. 보스는 빙결 저항:
// 1) 최대 1턴만 빙결  2) 해제 후 2턴간 면역
export function applyEnemyStatus(e: Enemy, status: any, amount: number, log: Log): void {
  const def = ENEMY_DEFS[e.defId];
  if (status === 'freeze' && def?.isBoss && amount > 0) {
    if ((e.freezeImmuneTurns ?? 0) > 0) {
      log(() => `${enemyName(e.defId)} ${t('빙결 면역')} — ${e.freezeImmuneTurns}${t('턴 남음')}`);
      return;
    }
    const cur = getStatus(e.statuses, 'freeze');
    const allowed = Math.max(0, 1 - cur);
    if (allowed <= 0) {
      log(() => `${enemyName(e.defId)} ${t('빙결 저항 — 더 얼지 않음')}`);
      return;
    }
    applyStatus(e, 'freeze', allowed);
    log(() => `${enemyName(e.defId)} ${t('빙결')} +${allowed} (${t('보스 저항')})`);
    return;
  }
  // 독 약병 — 카드로 거는 중독에 +2
  if (status === 'poison' && amount > 0 && getRunOrNull()?.player.relics.includes('toxic_vial')) amount += TOXIC_VIAL_BONUS;
  applyStatus(e, status, amount);
  log(() => `${enemyName(e.defId)} ${statusName(status)} +${amount}`);
}
export const TOXIC_VIAL_BONUS = 2;

// 상태이상 적용 시 알맞은 SFX 재생.
// onSelf=true: 플레이어가 본인에게 (버프), false: 적에게 (디버프)
function playStatusSfx(statusKey: string, onSelf: boolean): void {
  if (statusKey === 'burn') return playSfx('burn_apply');
  if (statusKey === 'freeze') return playSfx('freeze_apply');
  if (statusKey === 'poison') return playSfx('poison_apply');
  // 본인 적용은 보통 버프, 적 적용은 디버프
  if (onSelf) playSfx('buff_apply');
  else playSfx('debuff_apply');
}

export function drawCards(state: CombatState, n: number): void {
  const p = state.player;
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (p.hand.length >= 10) break;
    if (p.draw.length === 0) {
      if (p.discard.length === 0) break;
      p.draw = shuffle(state.rng, p.discard);
      p.discard = [];
    }
    const c = p.draw.pop();
    // 턴 중 드로우는 맨 왼쪽에 — 여러 장이면 마지막에 뽑은 게 가장 왼쪽 (나머지는 한 칸씩 오른쪽으로)
    if (c) { if (state.flags.drawToFront) p.hand.unshift(c); else p.hand.push(c); drawn++; }
  }
  if (drawn > 0) playSfx('card_draw');
}

export function shuffle<T>(rng: () => number, arr: T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Resolve a played card (effects + post-play movement)
export function playCard(
  state: CombatState,
  card: CardInstance,
  targetEnemy: Enemy | null,
  log: Log,
): void {
  // 이 카드가 낸 데미지에 카드 이름을 붙이려고 (dealDamage의 한방 기록)
  const prev = state.flags.playingCard;
  state.flags.playingCard = card.defId;
  try { playCardInner(state, card, targetEnemy, log); } finally { state.flags.playingCard = prev; }
}

function playCardInner(
  state: CombatState,
  card: CardInstance,
  targetEnemy: Enemy | null,
  log: Log,
): void {
  const def = getEffectiveDef(card);
  if (!def) return;
  const p = state.player;
  // remove from hand first
  const idx = p.hand.findIndex((c) => c.uid === card.uid);
  // 카드가 손패에 없으면(이미 사용됨) 효과를 적용하지 않는다.
  // 빠른 더블클릭으로 분리된 옛 DOM 엘리먼트가 핸들러를 재발동해도
  // 효과/에너지가 중복 적용되는 것을 막는다.
  if (idx < 0) return;
  p.hand.splice(idx, 1);
  const plays = (state.flags.plays ??= {});
  plays[card.defId] = (plays[card.defId] ?? 0) + 1;
  // 카드 숙련 (content/mastery.ts) — 덱에 있는 카드만 센다. 숙련은 다음에 낼 때부터
  if (p.deck.some((c) => c.uid === card.uid) && countPlay(card, def)) {
    const name = card.defId;
    state.log.push(logLine(() => `★ ${cardDef(name).name} ${t('숙련!')}`));
  }

  // Snapshot alive enemies before effects for on_kill scaling detection
  const beforeAlive = state.enemies.filter((e) => e.hp > 0).length;
  const aliveBefore = state.enemies.filter((e) => e.hp > 0);

  // ── 원소 공명 (마법사) — 방어 카드 사용 시 드로우 (턴당 1회) ──
  const run = getRunOrNull();
  if (run?.player.relics.includes('elemental_resonance')
      && def.type === 'skill' && !state.flags.resonanceUsedThisTurn) {
    state.flags.resonanceUsedThisTurn = true;
    drawCards(state, 1);
    p.block += 3;
    log(() => `${t('원소 공명')} → ${t('카드')} +1, ${t('방어도')} +3`);
  }

  // 정령 계약서 (정령술사) — power 카드 사용 시 방어도 +3
  if (run?.player.relics.includes('spirit_contract') && def.type === 'power') {
    p.block += 3;
    log(() => `${t('정령 계약서')} → ${t('방어도')} +3`);
  }

  // 드론 코어 (공학자) — power 카드 사용 시 랜덤 적에게 4 데미지 + 방어도 +4
  if (run?.player.relics.includes('drone_core') && def.type === 'power') {
    const alive = state.enemies.filter((e) => e.hp > 0);
    if (alive.length > 0) {
      const droneTarget = alive[Math.floor(state.rng() * alive.length)];
      const absorbed = Math.min(droneTarget.block, 4);
      droneTarget.block -= absorbed;
      droneTarget.hp = Math.max(0, droneTarget.hp - (4 - absorbed));
      log(() => `${t('드론 코어')} → ${tTarget(enemyName(droneTarget.defId))} 4 ${t('데미지')}`);
      maybeTriggerPhase(state, droneTarget);
    }
    p.block += 4;
    log(() => `${t('드론 코어')} → ${t('방어도')} +4`);
  }

  // 단단한 장갑 — 방어 카드마다 방어도 +1 (민첩과 무관한 고정값)
  if (run?.player.relics.includes('steady_gloves') && def.type === 'skill') {
    p.block += 2;
    log(() => `${t('단단한 장갑')} → ${t('방어도')} +2`);
  }

  // 가시나무 띠 (격투가 두 번째 시작) — 방어 카드마다 가시
  if (run?.player.relics.includes('bramble_band') && def.type === 'skill') {
    applyStatus(p, 'thorns', ALT_TUNING.bramble);
    log(() => `${t('가시나무 띠')} → ${t('가시')} +${ALT_TUNING.bramble}`);
  }

  // Track cards played this turn for 일심
  state.flags.cardsPlayedThisTurn = (state.flags.cardsPlayedThisTurn ?? 0) + 1;
  // 표창 주머니 (도적 두 번째 시작) — 한 턴의 세 번째 카드
  if (run?.player.relics.includes('shuriken_pouch') && state.flags.cardsPlayedThisTurn === 3) {
    relicStrike(state, ALT_TUNING.shuriken, () => t('표창 주머니'), log);
    drawCards(state, 1);
  }
  clockworkCardPlayed(state);
  // 박자기 — 한 턴의 5번째 카드에 에너지 +1 (턴마다 한 번). 4번째였을 때 언커먼 평균 +9.2%p 중 +16.3 (2026-12-16)
  if (run?.player.relics.includes('metronome') && state.flags.cardsPlayedThisTurn === 5) {
    p.energy += 1;
    log(() => `${t('박자기')} → ${t('에너지')} +1`);
  }
  if (run?.player.relics.includes('one_mind_belt')
      && (state.flags.cardsPlayedThisTurn ?? 0) >= 3
      && !state.flags.fighterProcThisTurn) {
    applyStatus(p, 'strength', 1);
    state.flags.fighterProcThisTurn = true;
    log(() => `${t('일심')} → ${t('힘')} +1`);
  }

  // 공격 카드 사용 시 attackCount 증가 (per-card, 검혼/열 번째 매듭/탄창 데미지 공용)
  if (def.type === 'attack') {
    state.flags.attackCount = (state.flags.attackCount ?? 0) + 1;
    const ac = state.flags.attackCount;
    if (run?.player.relics.includes('gwihon_charm') && ac % 5 === 0) log(() => t('검혼 발동!'));
    if (run?.player.relics.includes('pen_nib') && ac % 10 === 0) log(() => `${t('열 번째 매듭')} → ${t('데미지 2배!')}`);
    // 사슬 고리: 이번 턴 세 번째 공격 카드에 방어도 +6
    state.flags.attacksThisTurn = (state.flags.attacksThisTurn ?? 0) + 1;
    // 수동 조종기 (공학자 두 번째 시작) — 매 턴 첫 공격 카드에 드론이 함께 쏜다
    if (run?.player.relics.includes('manual_controller') && state.flags.attacksThisTurn === 1) {
      log(() => t('일제 발사!'));
      fireDrones(state);
    }
    if (run?.player.relics.includes('chain_link') && state.flags.attacksThisTurn === 3) {
      p.block += CHAIN_LINK_BLOCK;
      log(() => `${t('사슬 고리')} → ${t('방어도')} +${CHAIN_LINK_BLOCK}`);
    }
    if (run?.player.relics.includes('battle_horn') && ac % 5 === 0) {
      applyStatus(p, 'strength', 1);
      log(() => `${t('전투 나팔')} → ${t('힘')} +1`);
    }
  }

  // 탄창(총잡이): 공격 카드 3장마다 카드 1장 드로우 (attackCount 공용)
  if (run?.player.relics.includes('gunner_magazine') && def.type === 'attack') {
    if (state.flags.attackCount! % 3 === 0) {
      drawCards(state, 1);
      applyStatus(p, 'strength', 1);
      log(() => `${t('탄창')} → ${t('카드')} +1, ${t('힘')} +1`);
    }
  }

  // 음유시인: 이 카드가 선율을 잇나·화음을 완성하나. 효과 안의 조건(선율:·화음:)이 보고, 화음 효과는 카드 효과 뒤에 터진다.
  const melody = melodyOutcome(state, def.note);
  state.flags.inMelody = melody.inMelody;
  state.flags.chordNow = melody.inMelody && stepMelody(state, log);
  const chordFromCard = state.flags.chordNow;

  // 효과를 적용하기 전에 lastPlayedType는 "직전 카드 타입" (이 카드 적용 전 상태) 유지.
  // 콤보 조건 (after_type)이 정확히 평가되도록 함.
  for (const e of def.effects) {
    applyEffect(state, e, p, targetEnemy, log);
  }
  // 효과 적용 끝난 후에야 lastPlayedType을 이 카드 타입으로 갱신
  state.flags.lastPlayedType = def.type;
  state.flags.inMelody = false;
  state.flags.chordNow = false;
  if (chordFromCard) fireChord(state, log);

  // 반격 태세(방패기사): 방어도를 얻는 카드를 낼 때마다 무작위 적에게 N (공격이 아니라 힘·약화가 안 걸린다)
  const counter = getStatus(p.statuses, 'counter_stance');
  if (counter > 0 && def.effects.some((e) => e.kind === 'block' || e.kind === 'block_multiply' || e.kind === 'block_dice')) {
    const alive = state.enemies.filter((e) => e.hp > 0);
    if (alive.length > 0) {
      const tgt = alive[Math.floor(state.rng() * alive.length)];
      const dmg = dealDamage(state, p, tgt, counter, false);
      log(() => `${t('반격 태세')} → ${tTarget(enemyName(tgt.defId))} ${dmg} ${t('데미지')}`);
    }
  }

  // movement — power cards are removed from play after use (like StS)
  if (def.exhaust || def.type === 'power') {
    p.exhaust.push(card);
    triggerOnExhaust(state, log);
  } else {
    p.discard.push(card);
  }

  // Permanent scaling — bonusDamage persists across combats
  if (def.scaling) {
    if (def.scaling.kind === 'on_play') {
      card.bonusDamage = (card.bonusDamage ?? 0) + def.scaling.amount;
      const gain = def.scaling.amount;
      log(() => `${getEffectiveDef(card).name}: ${t('영구 데미지')} +${gain}`);
    } else if (def.scaling.kind === 'on_kill') {
      const afterAlive = state.enemies.filter((e) => e.hp > 0).length;
      if (afterAlive < beforeAlive) {
        card.bonusDamage = (card.bonusDamage ?? 0) + def.scaling.amount;
        const gain = def.scaling.amount;
        log(() => `${getEffectiveDef(card).name}: ${t('처치!')} ${t('영구 데미지')} +${gain}`);
      }
    }
  }

  // 흡혈 송곳니 — 이 카드로 쓰러뜨린 적마다 회복 (전투 중에 불려 나온 적은 세지 않는다)
  const killed = aliveBefore.filter((e) => e.hp <= 0).length;
  if (killed > 0 && run?.player.relics.includes('vampire_fang') && p.hp > 0) {
    const heal = Math.min(p.maxHp - p.hp, VAMPIRE_FANG_HEAL * killed);
    p.hp += heal;
    if (heal > 0) log(() => `${t('흡혈 송곳니')} → HP +${heal}`);
  }
}

// Fire on-exhaust passive effects (powers like 속박 해방, 확산탄, 용의 분노, 인형의 숲)
function triggerOnExhaust(state: CombatState, log: Log): void {
  const p = state.player;
  // 공물 제단 (정령술사 두 번째 시작)
  if (getRunOrNull()?.player.relics.includes('offering_altar')) {
    p.block += ALT_TUNING.altarBlock;
    log(() => `${t('공물 제단')} → ${t('방어도')} +${ALT_TUNING.altarBlock}`);
    relicStrike(state, ALT_TUNING.altarDmg, () => t('공물 제단'), log);
  }
  const str = getStatus(p.statuses, 'on_exhaust_str');
  if (str > 0) {
    applyStatus(p, 'strength', str);
    log(() => `${t('소멸의 힘')} → ${t('힘')} +${str}`);
  }
  const draw = getStatus(p.statuses, 'on_exhaust_draw');
  if (draw > 0) {
    drawCards(state, draw);
    log(() => `${t('소멸 드로우')} → ${draw}${t('장 드로우')}`);
  }
  const block = getStatus(p.statuses, 'on_exhaust_block');
  if (block > 0) {
    const gain = gainBlock(p, block);
    log(() => `${t('소멸 방어')} → ${t('방어도')} +${gain}`);
  }
  const energy = getStatus(p.statuses, 'on_exhaust_energy');
  if (energy > 0) {
    p.energy += energy;
    log(() => `${t('소멸 에너지')} → ${t('에너지')} +${energy}`);
  }
}

// ── Signature relic hooks ─────────────────────────────────────────
// 데미지 카드가 적에 적용되기 직전 호출 (per-hit). 카운터는 playCard에서 per-card로 관리.
// attackCountOverride: 미리보기용 — 카드를 내면 공격 카운터가 먼저 +1 되므로
// 그 시점의 값을 넘겨 실제와 같은 보너스를 계산한다.
export const WHETSTONE_BONUS = 8;
export function modifyAttackAmount(state: CombatState, base: number, attackCountOverride?: number): number {
  const run = getRunOrNull();
  if (!run) return base;
  const ac = attackCountOverride ?? state.flags.attackCount ?? 0;
  // ac가 0이면 아직 공격 카드를 낸 적이 없다. 0 % N === 0이라 그냥 두면
  // 데미지를 주는 스킬·파워 카드가 첫 사용부터 공짜로 보너스를 받는다.
  if (ac <= 0) return base;
  let amount = base;
  // 숫돌: 전투의 첫 공격 카드 +8
  if (ac === 1 && run.player.relics.includes('whetstone')) amount += WHETSTONE_BONUS;
  // 두 번째 시작 유물 셋 — 응수의 칼자루(직전이 방어 카드) · 저격 조준경(이번 턴 첫 공격 카드) · 기병창(방어도가 서 있으면)
  if (state.flags.lastPlayedType === 'skill' && run.player.relics.includes('riposte_hilt')) amount += ALT_TUNING.riposte;
  if (run.player.relics.includes('snipers_scope')) {
    // 미리보기는 카드를 내기 전이라 공격 카드면 이번 턴 공격 수가 아직 하나 적다
    const nth = (state.flags.attacksThisTurn ?? 0) + (ac > (state.flags.attackCount ?? 0) ? 1 : 0);
    if (nth === 1) amount += ALT_TUNING.sniper;
  }
  if (state.player.block >= ALT_TUNING.lanceAt && run.player.relics.includes('cavalry_lance')) amount += ALT_TUNING.lance;
  // 검혼: 5번째 공격마다 +6
  if (run.player.relics.includes('gwihon_charm') && ac % 5 === 0) {
    amount += 6;
  }
  // 열 번째 매듭: 10번째 공격마다 2배 (검혼/탄창 보너스도 같이 2배가 됨)
  if (run.player.relics.includes('pen_nib') && ac % 10 === 0) {
    amount *= 2;
  }
  return amount;
}

// 데미지 적용 후 호출 (per-hit) — 현재 후속 트리거 없음
export function onAttackAfter(_state: CombatState, _log: Log): void {
}

// 회복(heal) 또는 재생(regen) 발동 시 호출 (성직자 신성한 인장)
export function onHealTrigger(state: CombatState, log: Log): void {
  const run = getRunOrNull();
  if (!run) return;
  if (run.player.relics.includes('holy_seal')) {
    state.player.block += 2;
    log(() => `${t('신성한 인장')} → ${t('방어도')} +2`);
  }
  // 징벌의 성구 (성직자 두 번째 시작)
  if (run.player.relics.includes('verdict_scripture')) relicStrike(state, ALT_TUNING.verdict, () => t('징벌의 성구'), log);
}

