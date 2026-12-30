import { t } from '../i18n';
import type { CombatState, Enemy, EnemyDef, Intent } from '../types';
import { spawnEnemy } from '../combat/combat';
import { dealDamage, gainBlock } from '../combat/effects';
import { applyStatus, getStatus } from '../combat/statuses';
import { logLine } from '../combat/log';
import { getRunOrNull } from '../state';
import { DEEP_ENEMIES } from './enemies-deep';
import type { RegionId } from '../run/regions';
import { FIELD_TUNING, kegDamage, springHeal, totemHeal } from './field-objects';

/**
 * 흑요암 골렘의 가시는 쌓이지 않고 이 값으로 유지된다 (반피 각성 때 한 번 더 붙는다).
 *
 * 원래는 2턴마다 +3씩 상한 없이 늘었다. 런 시뮬에서 10개 직업 중 8개의 최다
 * 사망 원인이었고, 가시만 떼어내 재면 승률이 0% ↔ 100%로 갈렸다 — HP나 방어
 * 턴은 거의 영향이 없었다(200HP로 낮춰도 0%). 즉 "큰 단타를 들고 왔는가"
 * 하나로 승패가 결정되는 절벽이었다.
 *
 * 가시 3 유지 + 각성 +2로 두면 같은 조건에서 36%. 챕터 1 다른 보스들
 * (여섯 촛불 망령 26%, 광폭한 도살자 75%) 사이에 들어온다.
 */
export const GOLEM_THORNS_CAP = 3;

function attack(amount: number, hits = 1): Intent {
  return { kind: 'attack', damage: amount, hits, label: `${amount}×${hits}` };
}

function wPick(rng: () => number, options: [Intent, number][]): Intent {
  const total = options.reduce((s, [, w]) => s + w, 0);
  let roll = rng() * total;
  for (const [val, w] of options) {
    roll -= w;
    if (roll <= 0) return val;
  }
  return options[options.length - 1][0];
}


/** 예고한 공격을 그대로 친다 (damage × hits) */
function hitPlayer(state: CombatState, self: Enemy): void {
  const it = self.intent;
  if (!it.damage) return;
  for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
}

/** 화약 고블린 폭발 데미지 (도화선 3턴 뒤) */
// 시계탑 파수꾼 (10주차 챕터 2 보스). 종소리 = BASE + STEP × 턴(3턴 16, 6턴 22 …), 울릴 때마다 힘 +BELL_STR.
// 런 전체 사망 수로 같은 챕터 보스들에 맞췄다 (killer-sim 11직업 × 500판, A0, 시드 9600000 — 카르낙 141·거울 여왕 126·
// 시로코 57·수장고 군주 16, 평균 85):
//   처음(HP 236, 손 16, 힘 없음) 4 (1000판에서도 4) — 종 데미지만 턴 따라 늘고 힘이 없어 오래 끌수록 오히려 약했다
//   종마다 힘 2·절반 힘 3 → 10 · 3/4, HP 250 → 26 · 4/4, HP 260, 손 18 → 55
//   5/5, HP 275, 손 18 → 91 ← 채택 · 4/6, HP 285, 손 20 → 103 · 6/6, HP 270 → 126
// 톱니 걸림(한 턴 카드 4장이면 그 턴 종 절반·힘 없음)을 넣고 다시 (같은 시드, 동료 평균 85): 걸림 없이 93 → 4장 48 · 5장 73 ·
//   4장+HP 300 60 · 4장+힘 6, HP 290 74 · 4장+힘 7, HP 290 93 ← 채택. 봇은 걸림을 노리지 않고 낼 수 있는 만큼 낸다.
//   처음 보는 시드 10200000(1000판): A0 99 (거울 여왕 237·카르낙 218·시로코 130·수장고 군주 42), A5 173 (평균 245) — 시로코와 수장고 군주 사이.
const CLOCKWORK_HP: [number, number] = [290, 302];
const CLOCKWORK_WIND_BLOCK = 20;
const CLOCKWORK_HAND_HIT = 18;
const CLOCKWORK_GEAR_HIT = 6;
const CLOCKWORK_BELL_BASE = 10;
const CLOCKWORK_BELL_STEP = 2;
const CLOCKWORK_BELL_STR = 7;
const CLOCKWORK_HALF_STR = 7;
/** 한 턴에 카드를 이만큼 내면 톱니가 걸린다 — 그 턴 종소리 데미지 절반, 힘 없음. 싼 카드를 몰아 내는 턴으로 받아친다. */
export const CLOCKWORK_JAM_AT = 4;

/** 플레이어 턴 시작: 톱니를 다시 감는다 */
export function clockworkTurnStart(state: CombatState): void {
  for (const e of state.enemies) {
    if (e.defId !== 'clockwork_warden' || e.hp <= 0) continue;
    delete e.statuses.gears_jammed;
    e.statuses.clock_gears = CLOCKWORK_JAM_AT;
  }
}

/** 카드를 낼 때마다: 남은 장수를 줄이고, 다 채우면 톱니가 걸린다. 종소리 예고 숫자도 바로 절반으로 바꿔 보여 준다. */
export function clockworkCardPlayed(state: CombatState): void {
  for (const e of state.enemies) {
    if (e.defId !== 'clockwork_warden' || e.hp <= 0 || !e.statuses.clock_gears) continue;
    e.statuses.clock_gears -= 1;
    if (e.statuses.clock_gears > 0) continue;
    delete e.statuses.clock_gears;
    e.statuses.gears_jammed = 1;
    if (e.intent.label?.startsWith('종소리') && e.intent.damage) {
      const dmg = Math.floor(e.intent.damage / 2);
      e.intent = { ...e.intent, damage: dmg, label: `종소리 ${dmg} (걸림)` };
    }
    state.log.push(logLine(() => t('톱니가 걸렸다! 이번 턴 종소리가 둔해진다')));
  }
}
export const POWDER_GOBLIN_BLAST = 30;

/** 저주 카드를 이번 전투의 버린 카드 더미에만 넣는다 — 덱에는 남지 않는다 */
function curseToDiscard(state: CombatState, defId: 'wound' | 'decay', n: number): void {
  for (let i = 0; i < n; i++) {
    state.player.discard.push({ uid: `${defId}-${state.turn}-${Math.floor(state.rng() * 1e9)}`, defId });
  }
  const name = defId === 'wound' ? '상처' : '부식';
  state.log.push(logLine(() => t(`${name} ${n}장이 버린 카드 더미에 섞였다`)));
}

/** 보물 고블린 — HP는 챕터마다 hpPerCh씩 늘린다(rules.ts applyNodeMods). fleeTurn번째 적 턴에 달아난다(0부터) */
export const TREASURE_GOBLIN = {
  hp: [26, 30] as [number, number],
  hpPerCh: 10,
  block: 5,
  blockPerCh: 2,
  fleeTurn: 2,
  /** 일반 전투에 끼어들 확률 (적이 둘 이하인 조합만) */
  chance: 0.12,
  /** 잡으면: 골드 gold + goldPerCh×챕터 (2026-12-21 30+15×챕터·물약 → 10+10×챕터·물약 없음, tools/level-sim.ts) */
  gold: 10,
  goldPerCh: 10,
  /** 물약 칸이 비었으면 물약 하나 — 승률을 원래대로 두려고 껐다 */
  potion: false,
};

function goblinBlock(): number {
  return TREASURE_GOBLIN.block + TREASURE_GOBLIN.blockPerCh * ((getRunOrNull()?.chapter ?? 1) - 1);
}

/** 진엔딩 보스 숫자 — 예고 문구와 실제 효과가 같이 읽는다 (반피 대사의 숫자는 번역 키라 손으로 고친다)
 *
 * 2026-12-30 넷의 난이도를 맞췄다. 봇(CH4=1)이 지는 비율, 처음 보는 시드 310000000, 고치기 전 → 뒤:
 *   A0 (직업당 500판)  차원의 지배자 98.6 → 44.8 · 별을 삼키는 자 22.3 → 49.1 · 공허의 화신 97.0 → 48.8 · 시간의 군주 56.3 그대로(기준)
 *   A5 (직업당 700판)  99.8 → 59.6 · 32.0 → 64.2 · 98.2 → 57.7 · 70.9
 *   3챕터 보스는 A0에서 30~41%다.
 * 가시가 문제였다. 공허의 화신에서 가시만 없애도 97 → 0.5%. 가시 2로 두고 힘으로 맞추면 평균은 맞지만 여러 번 때리는
 * 도적만 98% 진다. 그래서 가시는 1로 두고 쌓이지 않게 하고, 금속화와 힘으로 채웠다.
 * 공허의 화신은 반피에 힘 18을 한꺼번에 주는 안(52.6%)도 됐지만 한 턴에 터져서, 주기마다 힘 6 + 반피 10으로 나눴다.
 * 남은 차이: 도적은 두 보스에게 아직 82·94% 진다(별 48·시간 55). 봇은 가시를 보고 카드를 가리지 않는다.
 */
export const TRUE_BOSS_TUNING = {
  abyssStr: 3, abyssThorns: 1, abyssMetal: 3, abyssCycleStr: 3, abyssDebuff: 2,
  abyssHalfStr: 3, abyssHalfThorns: 1, abyssHalfMetal: 2, abyssHalfDebuff: 2,
  voidThorns: 1, voidMetal: 6, voidCycleStr: 6, voidCycleMetal: 2, voidHalfStr: 10, voidHalfThorns: 1,
  starStr: 4, starCycleStr: 5, starHalfStr: 8,
};

export const ENEMY_DEFS: Record<string, EnemyDef> = {
  // ── Easy ──
  jaw_worm: {
    id: 'jaw_worm',
    name: '바위턱 유충',
    hpRange: [40, 44],
    decideIntent(state, self, turn) {
      const low = self.hp < self.maxHp * 0.5;
      const last = self.intent.kind;
      return wPick(state.rng, [
        [attack(11, 1), last === 'attack' ? 2 : 5],
        [{ kind: 'attack_block', damage: 7, hits: 1, block: 5 }, last === 'attack_block' ? 1 : 3],
        [{ kind: 'buff', label: '힘+3, 방어+6' }, low ? 5 : (turn === 0 ? 0 : 2)],
      ]);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'attack' && it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.kind === 'buff') {
        applyStatus(self, 'strength', 3);
        gainBlock(self, 6);
      }
    },
  },

  cultist: {
    id: 'cultist',
    name: '검은 신도',
    hpRange: [48, 54],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '의식 +3' };
      return attack(6, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        applyStatus(self, 'ritual', 3);
      } else if (it.kind === 'attack' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
      }
    },
  },

  // ── Medium ──
  fungi_beast: {
    id: 'fungi_beast',
    name: '포자등 괴수',
    hpRange: [28, 34],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 2) return { kind: 'buff', label: '힘 +3' };
      return attack(6, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') applyStatus(self, 'strength', 3);
      else if (it.damage) dealDamage(state, self, state.player, it.damage, true);
    },
  },

  // ── Elite ──
  gremlin_nob: {
    id: 'gremlin_nob',
    name: '임프 두목',
    hpRange: [82, 86],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '격노: 힘 +2' };
      const i = (turn - 1) % 3;
      if (i === 2) return { kind: 'debuff', label: '약화 +2' };
      return attack(14, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') applyStatus(self, 'strength', 2);
      else if (it.kind === 'debuff') applyStatus(state.player, 'weak', 2);
      else if (it.damage) dealDamage(state, self, state.player, it.damage, true);
    },
  },

  // ── Mid-act tougher ──
  sentinel: {
    id: 'sentinel',
    name: '감시 석상',
    hpRange: [38, 42],
    decideIntent(state, self) {
      const low = self.hp < self.maxHp * 0.5;
      return wPick(state.rng, [
        [{ kind: 'attack_block', damage: 9, block: 5, label: '9 / 방어 5' }, low ? 2 : 4],
        [{ kind: 'block', block: 8, label: '방어 8' }, low ? 5 : 2],
        [attack(12, 1), low ? 1 : 3],
      ]);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.kind === 'block' && it.block) {
        gainBlock(self, it.block);
      } else if (it.kind === 'attack' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
      }
    },
  },

  // ── Boss ──
  hexaghost: {
    id: 'hexaghost',
    name: '여섯 촛불 망령',
    hpRange: [200, 212],
    isBoss: true,
    onHalfHp(_state, self) {
      applyStatus(self, 'strength', 3);
      applyStatus(self, 'ritual', 1);
      return '6개의 영혼이 깨어났다! (힘 +3, 의식 +1)';
    },
    decideIntent(_state, _self, turn) {
      // Pattern: turn 0 ritual, then 1: inferno (4x4), 2: sear (5+vuln), 3: inflame, 4: tackle (5x2), repeat 1..4
      if (turn === 0) return { kind: 'buff', label: '의식 +1' };
      const cycle = ((turn - 1) % 4) + 1;
      if (cycle === 1) return { kind: 'attack', damage: 4, hits: 4, label: '4×4' };
      if (cycle === 2) return { kind: 'attack', damage: 5, hits: 1, label: '5 + 취약' };
      if (cycle === 3) return { kind: 'buff', label: '힘 +1' };
      return { kind: 'attack', damage: 5, hits: 2, label: '5×2' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        if (self.turn === 0) applyStatus(self, 'ritual', 1);
        else applyStatus(self, 'strength', 1);
      } else if (it.kind === 'attack' && it.damage) {
        const hits = it.hits ?? 1;
        for (let h = 0; h < hits; h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
        if (hits === 1) applyStatus(state.player, 'vulnerable', 2);
      }
    },
  },

  // ── Chapter 1 alternate bosses ──
  // 2026-12-16: 챕터 1 보스 중 혼자 쉬웠다(조우당 사망 A0 5.1% — 나머지 셋 23~26%). HP 200~215 → 245~260,
  //   6×3 → 7×3, 14 → 16. 고친 뒤 14.4% (A5 15.5 → 28.0). tools/boss-sim.ts
  mad_butcher: {
    id: 'mad_butcher',
    name: '광폭한 도살자',
    hpRange: [245, 260],
    isBoss: true,
    onHalfHp(_state, self) {
      applyStatus(self, 'ritual', 2);
      return '광기가 폭주한다! (의식 +2)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '광기: 힘 +2' };
      const cycle = (turn - 1) % 4;
      if (cycle === 0) return { kind: 'attack', damage: 7, hits: 3, label: '7×3' };
      if (cycle === 1) return { kind: 'attack', damage: 16, hits: 1, label: '16' };
      if (cycle === 2) return { kind: 'buff', label: '힘 +1' };
      return { kind: 'attack', damage: 11, hits: 1, label: '11' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        applyStatus(self, 'strength', self.turn === 0 ? 2 : 1);
      } else if (it.kind === 'attack' && it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },
  obsidian_golem: {
    id: 'obsidian_golem',
    name: '흑요암 골렘',
    hpRange: [215, 225],
    isBoss: true,
    onHalfHp(_state, self) {
      applyStatus(self, 'thorns', 2);
      applyStatus(self, 'metallicize', 3);
      return '균열에서 빛이 솟구친다! (가시 +2, 금속화 +3)';
    },
    decideIntent(_state, self, turn) {
      // 가시는 GOLEM_THORNS_CAP까지만 쌓는다. 상한 없이 2턴마다 +3씩 늘던 때는
      // 전투가 길어질수록 공격 자체가 자살이 돼서, 런 시뮬에서 8개 직업의
      // 최다 사망 원인이었다. 상한에 닿으면 방어로 바꿔 압박은 유지한다.
      const capped = () => (getStatus(self.statuses, 'thorns') >= GOLEM_THORNS_CAP
        ? { kind: 'block', block: 10, label: '방어 10' } as Intent
        : { kind: 'buff', label: '가시 +3' } as Intent);
      if (turn === 0) return capped();
      const cycle = (turn - 1) % 4;
      if (cycle === 0) return { kind: 'block', block: 12, label: '방어 12' };
      if (cycle === 1) return { kind: 'attack', damage: 16, hits: 1, label: '16' };
      if (cycle === 2) return capped();
      return { kind: 'attack', damage: 5, hits: 2, label: '5×2' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        applyStatus(self, 'thorns', 3);
      } else if (it.kind === 'block' && it.block) {
        gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },

  // ── Chapter 2 enemies ──
  blue_slaver: {
    id: 'blue_slaver',
    name: '푸른 포획꾼',
    hpRange: [46, 52],
    decideIntent(state, self) {
      const low = self.hp < self.maxHp * 0.4;
      return wPick(state.rng, [
        [attack(12, 1), low ? 3 : 5],
        [{ kind: 'debuff', label: '약화 +2' }, low ? 4 : 2],
        [attack(7, 2), 2],
      ]);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') applyStatus(state.player, 'weak', 2);
      else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
      }
    },
  },

  red_slaver: {
    id: 'red_slaver',
    name: '붉은 포획꾼',
    hpRange: [46, 52],
    decideIntent(state, self) {
      const low = self.hp < self.maxHp * 0.4;
      return wPick(state.rng, [
        [attack(13, 1), low ? 2 : 5],
        [{ kind: 'debuff', label: '취약 +2' }, low ? 4 : 2],
        [{ kind: 'attack_block', damage: 9, block: 4, label: '9 / 방어 4' }, low ? 3 : 1],
      ]);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') applyStatus(state.player, 'vulnerable', 2);
      else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) dealDamage(state, self, state.player, it.damage, true);
    },
  },

  shield_gremlin: {
    id: 'shield_gremlin',
    name: '방패 임프',
    hpRange: [42, 48],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'block', block: 15, label: '방어 15' };
      return attack(8, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'block' && it.block) gainBlock(self, it.block);
      else if (it.damage) dealDamage(state, self, state.player, it.damage, true);
    },
  },

  // ── Chapter 2 elites ──
  taskmaster: {
    id: 'taskmaster',
    name: '채찍 감독관',
    hpRange: [68, 76],
    decideIntent(_state, _self, turn) {
      if (turn % 3 === 0) return { kind: 'debuff', label: '중독 +6' };
      return attack(10, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') applyStatus(state.player, 'poison', 6);
      else if (it.damage) dealDamage(state, self, state.player, it.damage, true);
    },
  },

  book_of_stabbing: {
    id: 'book_of_stabbing',
    name: '칼날 마도서',
    hpRange: [66, 72],
    decideIntent(_state, _self, turn) {
      const hits = 2 + Math.min(turn, 4);
      return { kind: 'attack', damage: 6, hits, label: `6×${hits}` };
    },
    act(state, self) {
      const it = self.intent;
      if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },

  // ── Chapter 3 normal ──
  looter: {
    id: 'looter',
    name: '소매치기',
    hpRange: [44, 48],
    decideIntent(_state, _self, turn) {
      const i = turn % 4;
      if (i === 1) return { kind: 'debuff', label: '취약+2, 약화+1' };
      if (i === 3) return { kind: 'attack_block', damage: 10, block: 6, label: '10 / 방어 6' };
      return attack(14, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') { applyStatus(state.player, 'vulnerable', 2); applyStatus(state.player, 'weak', 1); }
      else if (it.kind === 'attack_block' && it.damage) { dealDamage(state, self, state.player, it.damage, true); if (it.block) gainBlock(self, it.block); }
      else if (it.damage) dealDamage(state, self, state.player, it.damage, true);
    },
  },

  dark_slime: {
    id: 'dark_slime',
    name: '어둠 슬라임',
    hpRange: [50, 58],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'debuff', label: '중독 +6' };
      if (i === 1) return { kind: 'block', block: 12, label: '방어 12' };
      return attack(10, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') applyStatus(state.player, 'poison', 6);
      else if (it.kind === 'block' && it.block) gainBlock(self, it.block);
      else if (it.damage) dealDamage(state, self, state.player, it.damage, true);
    },
  },

  centurion: {
    id: 'centurion',
    name: '군단 방패병',
    hpRange: [76, 82],
    decideIntent(state, self) {
      const low = self.hp < self.maxHp * 0.4;
      const last = self.intent.kind;
      return wPick(state.rng, [
        [{ kind: 'attack_buff', damage: 16, label: '16 + 힘+2' }, low ? 5 : (last === 'attack_buff' ? 1 : 3)],
        [{ kind: 'attack_block', damage: 12, block: 8, label: '12 / 방어 8' }, last === 'attack_block' ? 1 : 3],
        [attack(16, 1), low ? 4 : 2],
        [attack(10, 2), 2],
      ]);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'attack_buff' && it.damage) { dealDamage(state, self, state.player, it.damage, true); applyStatus(self, 'strength', 2); }
      else if (it.kind === 'attack_block' && it.damage) { dealDamage(state, self, state.player, it.damage, true); if (it.block) gainBlock(self, it.block); }
      else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
      }
    },
  },

  // ── Chapter 3 elite ──
  writhing_mass: {
    id: 'writhing_mass',
    name: '들끓는 살덩이',
    hpRange: [160, 168],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '가시 +5' };
      const i = (turn - 1) % 4;
      if (i === 0) return { kind: 'attack', damage: 9, hits: 3, label: '9×3' };
      if (i === 1) return { kind: 'debuff', label: '약화+2, 취약+2' };
      if (i === 2) return { kind: 'attack', damage: 15, hits: 1, label: '15' };
      return { kind: 'attack_block', damage: 10, block: 10, label: '10 / 방어 10' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') applyStatus(self, 'thorns', 5);
      else if (it.kind === 'debuff') { applyStatus(state.player, 'weak', 2); applyStatus(state.player, 'vulnerable', 2); }
      else if (it.kind === 'attack_block' && it.damage) { dealDamage(state, self, state.player, it.damage, true); if (it.block) gainBlock(self, it.block); }
      else if (it.damage) { for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true); }
    },
  },

  // ── Chapter 2 boss ──
  // 2026-12-16: 챕터 2 보스 중 거의 안 죽였다(A0 0.3%, A5 3.0). HP 250~265 → 300~315, 힘 +2 → +3, 15 → 22, 7×2 → 8×2.
  //   고친 뒤 6.3% / 11.9% — 시계탑 파수꾼·열풍의 망령 줄. tools/boss-sim.ts
  the_collector: {
    id: 'the_collector',
    name: '수장고 군주',
    hpRange: [300, 315],
    isBoss: true,
    onHalfHp(state, self) {
      applyStatus(self, 'strength', 3);
      applyStatus(state.player, 'weak', 2);
      return '수집의 광기! (힘 +3, 플레이어 약화 +2)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '힘 +3, 가시 준비' };
      const cycle = (turn - 1) % 4;
      if (cycle === 0) return { kind: 'attack', damage: 22, hits: 1, label: '22' };
      if (cycle === 1) return { kind: 'attack_block', damage: 8, block: 8, label: '8 / 방어 8' };
      if (cycle === 2) return { kind: 'debuff', label: '취약+1, 약화+1' };
      return { kind: 'attack', damage: 8, hits: 2, label: '8×2' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        applyStatus(self, 'strength', 3);
        applyStatus(self, 'thorns', 2);
      } else if (it.kind === 'attack' && it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.kind === 'debuff') {
        applyStatus(state.player, 'vulnerable', 1);
        applyStatus(state.player, 'weak', 1);
      }
    },
  },

  // ── Chapter 2 alternate bosses ──
  karnak_runemaster: {
    id: 'karnak_runemaster',
    name: '고대 룬술사',
    hpRange: [255, 268],
    isBoss: true,
    onHalfHp(state, self) {
      applyStatus(self, 'strength', 4);
      applyStatus(state.player, 'vulnerable', 2);
      return '고대 룬이 폭주한다! (힘 +4, 플레이어 취약 +2)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '의식 +2' };
      const cycle = (turn - 1) % 5;
      if (cycle === 0) return { kind: 'attack', damage: 16, hits: 1, label: '16' };
      if (cycle === 1) return { kind: 'debuff', label: '취약+2, 약화+2' };
      if (cycle === 2) return { kind: 'attack', damage: 9, hits: 2, label: '9×2' };
      if (cycle === 3) return { kind: 'buff', label: '힘 +2' };
      return { kind: 'attack', damage: 22, hits: 1, label: '22 (대마법)' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        if (self.turn === 0) applyStatus(self, 'ritual', 2);
        else applyStatus(self, 'strength', 2);
      } else if (it.kind === 'debuff') {
        applyStatus(state.player, 'vulnerable', 2);
        applyStatus(state.player, 'weak', 2);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },
  sirocco_phantom: {
    id: 'sirocco_phantom',
    name: '태고의 환영',
    hpRange: [260, 275],
    isBoss: true,
    onHalfHp(_state, self) {
      applyStatus(self, 'strength', 4);
      applyStatus(self, 'ritual', 2);
      return '태고의 본 모습이 드러난다! (힘 +4, 의식 +2)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '태고의 분노: 힘+2 의식+1' };
      const cycle = (turn - 1) % 5;
      if (cycle === 0) return { kind: 'attack', damage: 14, hits: 1, label: '14' };
      if (cycle === 1) return { kind: 'buff', label: '힘 +2' };
      if (cycle === 2) return { kind: 'attack', damage: 8, hits: 2, label: '8×2' };
      if (cycle === 3) return { kind: 'attack_block', damage: 10, block: 8, label: '10 / 방어 8' };
      return { kind: 'attack', damage: 18, hits: 1, label: '18 (불꽃숨결)' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        if (self.turn === 0) {
          applyStatus(self, 'strength', 2);
          applyStatus(self, 'ritual', 1);
        } else {
          applyStatus(self, 'strength', 2);
        }
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },

  // ── Chapter 3 boss ──
  // 2026-12-16: 가시 4가 다단 공격 직업을 죽였다(도적 90~100%, 격투가 80~91%, 조우당 사망 A0 61%). 가시 4 → 2,
  //   반피 힘 +5 → +4. 가시만 줄이니 챕터 3 평균이 너무 쉬워져 HP 300~320 → 340~360. 고친 뒤 A0 40.7%. tools/boss-sim.ts
  void_heart: {
    id: 'void_heart',
    name: '공허의 심장',
    hpRange: [340, 360],
    isBoss: true,
    onHalfHp(state, self) {
      // Clear own debuffs and rage
      for (const k of ['vulnerable', 'weak', 'frail', 'burn', 'freeze', 'poison'] as const) {
        delete self.statuses[k];
      }
      applyStatus(self, 'strength', 4);
      applyStatus(self, 'metallicize', 3);
      applyStatus(state.player, 'vulnerable', 2);
      return '공허가 깨어났다! 디버프 정화 + 힘 +4 / 금속화 +3 / 플레이어 취약 +2';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '힘+3, 가시+2, 금속화+3' };
      const cycle = (turn - 1) % 5;
      if (cycle === 0) return { kind: 'attack', damage: 18, hits: 1, label: '18' };
      if (cycle === 1) return { kind: 'debuff', label: '취약+2, 약화+2' };
      if (cycle === 2) return { kind: 'attack', damage: 9, hits: 3, label: '9×3' };
      if (cycle === 3) return { kind: 'attack_block', damage: 14, block: 14, label: '14 / 방어 14' };
      return { kind: 'buff', label: '힘+2' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        if (self.turn === 0) {
          applyStatus(self, 'strength', 3);
          applyStatus(self, 'thorns', 2);
          applyStatus(self, 'metallicize', 3);
        } else {
          applyStatus(self, 'strength', 2);
        }
      } else if (it.kind === 'debuff') {
        applyStatus(state.player, 'vulnerable', 2);
        applyStatus(state.player, 'weak', 2);
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },

  // ── Chapter 3 alternate bosses ──
  // 2026-12-16: 챕터 3 보스 중 가장 쉬웠다(A0 23.1%). HP 310~325 → 400~415, 시작 힘 +3 → +4. 고친 뒤 44.2%.
  death_apostle: {
    id: 'death_apostle',
    name: '죽음의 사도',
    hpRange: [400, 415],
    isBoss: true,
    onHalfHp(_state, self) {
      applyStatus(self, 'strength', 5);
      applyStatus(self, 'ritual', 2);
      return '광기의 정점! (힘 +5, 의식 +2)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '광기의 힘 +4' };
      const cycle = (turn - 1) % 5;
      if (cycle === 0) return { kind: 'attack', damage: 7, hits: 4, label: '7×4' };
      if (cycle === 1) return { kind: 'attack', damage: 22, hits: 1, label: '22' };
      if (cycle === 2) return { kind: 'buff', label: '힘 +2' };
      if (cycle === 3) return { kind: 'debuff', label: '취약+2, 약화+2' };
      return { kind: 'attack', damage: 6, hits: 5, label: '6×5' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        applyStatus(self, 'strength', self.turn === 0 ? 4 : 2);
      } else if (it.kind === 'debuff') {
        applyStatus(state.player, 'vulnerable', 2);
        applyStatus(state.player, 'weak', 2);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },
  // 2026-12-16: 공허의 심장과 같은 이유(A0 61.1%, 도적 89~94%). 가시 5·반피 +5 → 4·+3. 금속화는 그대로,
  //   HP 320~340 → 370~390. 처음엔 가시 3·금속화 +2로 했다가 19.2%로 너무 쉬워 되돌렸다. 고친 뒤 38.0%.
  isaris_overlord: {
    id: 'isaris_overlord',
    name: '심연의 군림자',
    hpRange: [370, 390],
    isBoss: true,
    onHalfHp(_state, self) {
      applyStatus(self, 'metallicize', 5);
      applyStatus(self, 'thorns', 3);
      applyStatus(self, 'strength', 2);
      return '심연의 군림! (금속화 +5, 가시 +3, 힘 +2)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '금속화 +5, 가시 +4' };
      const cycle = (turn - 1) % 5;
      if (cycle === 0) return { kind: 'block', block: 18, label: '방어 18' };
      if (cycle === 1) return { kind: 'attack', damage: 28, hits: 1, label: '28' };
      if (cycle === 2) return { kind: 'buff', label: '금속화 +3' };
      if (cycle === 3) return { kind: 'attack_block', damage: 16, block: 15, label: '16 / 방어 15' };
      return { kind: 'attack', damage: 12, hits: 2, label: '12×2' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        if (self.turn === 0) {
          applyStatus(self, 'metallicize', 5);
          applyStatus(self, 'thorns', 4);
        } else {
          applyStatus(self, 'metallicize', 3);
        }
      } else if (it.kind === 'block' && it.block) {
        gainBlock(self, it.block);
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },

  // ── Chapter 4 boss (true ending) ──
  abyss_lord: {
    id: 'abyss_lord',
    name: '차원의 지배자',
    hpRange: [420, 440],
    isBoss: true,
    onHalfHp(state, self) {
      for (const k of ['vulnerable', 'weak', 'frail', 'burn', 'freeze', 'poison'] as const) {
        delete self.statuses[k];
      }
      applyStatus(self, 'strength', TRUE_BOSS_TUNING.abyssHalfStr);
      applyStatus(self, 'thorns', TRUE_BOSS_TUNING.abyssHalfThorns);
      applyStatus(self, 'metallicize', TRUE_BOSS_TUNING.abyssHalfMetal);
      applyStatus(state.player, 'vulnerable', TRUE_BOSS_TUNING.abyssHalfDebuff);
      applyStatus(state.player, 'weak', TRUE_BOSS_TUNING.abyssHalfDebuff);
      return '차원이 비명을 지른다! 모든 디버프 정화 + 광폭화';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: `힘+${TRUE_BOSS_TUNING.abyssStr}, 가시+${TRUE_BOSS_TUNING.abyssThorns}, 금속화+${TRUE_BOSS_TUNING.abyssMetal}` };
      const cycle = (turn - 1) % 6;
      if (cycle === 0) return { kind: 'attack', damage: 24, hits: 1, label: '24' };
      if (cycle === 1) return { kind: 'debuff', label: `취약+${TRUE_BOSS_TUNING.abyssDebuff}, 약화+${TRUE_BOSS_TUNING.abyssDebuff}, 쇠약+1` };
      if (cycle === 2) return { kind: 'attack', damage: 11, hits: 3, label: '11×3' };
      if (cycle === 3) return { kind: 'attack_block', damage: 18, block: 20, label: '18 / 방어 20' };
      if (cycle === 4) return { kind: 'buff', label: `힘+${TRUE_BOSS_TUNING.abyssCycleStr}` };
      return { kind: 'attack', damage: 8, hits: 5, label: '8×5' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        if (self.turn === 0) {
          applyStatus(self, 'strength', TRUE_BOSS_TUNING.abyssStr);
          applyStatus(self, 'thorns', TRUE_BOSS_TUNING.abyssThorns);
          applyStatus(self, 'metallicize', TRUE_BOSS_TUNING.abyssMetal);
        } else {
          applyStatus(self, 'strength', TRUE_BOSS_TUNING.abyssCycleStr);
        }
      } else if (it.kind === 'debuff') {
        applyStatus(state.player, 'vulnerable', TRUE_BOSS_TUNING.abyssDebuff);
        applyStatus(state.player, 'weak', TRUE_BOSS_TUNING.abyssDebuff);
        applyStatus(state.player, 'frail', 1);
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },

  // ─────────────────────────────────────────────────────────
  // New enemies (chapter 1)
  // ─────────────────────────────────────────────────────────
  goblin_berserker: {
    id: 'goblin_berserker',
    name: '고블린 광전사',
    hpRange: [38, 44],
    decideIntent(_state, _self, turn) {
      const i = turn % 4;
      if (i === 0) return attack(8, 1);
      if (i === 1) return attack(6, 2);
      if (i === 2) return { kind: 'buff', label: '광기: 힘 +1' };
      return attack(10, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') applyStatus(self, 'strength', 1);
      else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
      }
    },
  },
  wandering_swordsman: {
    id: 'wandering_swordsman',
    name: '유랑 검사',
    hpRange: [32, 38],
    decideIntent(_state, _self, turn) {
      const i = turn % 4;
      if (i === 0) return attack(7, 1);
      if (i === 1) return { kind: 'block', block: 8, label: '방어 8' };
      if (i === 2) return attack(5, 1);
      return { kind: 'attack', damage: 5, hits: 1, label: '5 + 취약' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'block' && it.block) gainBlock(self, it.block);
      else if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if ((self.turn % 4) === 3) applyStatus(state.player, 'vulnerable', 1);
      }
    },
  },
  frenzy_gremlin: {
    id: 'frenzy_gremlin',
    name: '광폭 임프',
    hpRange: [62, 70],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '분노: 힘 +2' };
      const i = (turn - 1) % 4;
      if (i === 0) return attack(4, 3);
      if (i === 1) return attack(11, 1);
      if (i === 2) return { kind: 'buff', label: '힘 +1' };
      return attack(7, 2);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') applyStatus(self, 'strength', self.turn === 0 ? 2 : 1);
      else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
      }
    },
  },

  // ─────────────────────────────────────────────────────────
  // New enemies (chapter 2)
  // ─────────────────────────────────────────────────────────
  arcane_scholar: {
    id: 'arcane_scholar',
    name: '어둠 학자',
    hpRange: [42, 48],
    decideIntent(_state, _self, turn) {
      const i = turn % 4;
      if (i === 0) return attack(8, 1);
      if (i === 1) return { kind: 'debuff', label: '취약 +2' };
      if (i === 2) return attack(12, 1);
      return { kind: 'debuff', label: '약화 +2' };
    },
    act(state, self) {
      const it = self.intent;
      const i = self.turn % 4;
      if (it.kind === 'debuff') {
        if (i === 1) applyStatus(state.player, 'vulnerable', 2);
        else applyStatus(state.player, 'weak', 2);
      } else if (it.damage) dealDamage(state, self, state.player, it.damage, true);
    },
  },
  black_butcher: {
    id: 'black_butcher',
    name: '흑의 도살자',
    hpRange: [52, 60],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return attack(11, 1);
      if (i === 1) return attack(11, 1);
      return { kind: 'attack', damage: 7, hits: 1, label: '7 + 약화' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if ((self.turn % 3) === 2) applyStatus(state.player, 'weak', 1);
      }
    },
  },
  heavy_armored: {
    id: 'heavy_armored',
    name: '중장 기갑병',
    hpRange: [70, 78],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '가시 +3' };
      const i = (turn - 1) % 4;
      if (i === 0) return attack(13, 1);
      if (i === 1) return { kind: 'block', block: 10, label: '방어 10' };
      if (i === 2) return { kind: 'buff', label: '가시 +2' };
      return attack(8, 2);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') applyStatus(self, 'thorns', self.turn === 0 ? 3 : 2);
      else if (it.kind === 'block' && it.block) gainBlock(self, it.block);
      else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
      }
    },
  },

  // ─────────────────────────────────────────────────────────
  // New enemies (chapter 3)
  // ─────────────────────────────────────────────────────────
  dark_knight: {
    id: 'dark_knight',
    name: '암흑 기사',
    hpRange: [58, 66],
    decideIntent(state, self) {
      const low = self.hp < self.maxHp * 0.4;
      const last = self.intent.kind;
      return wPick(state.rng, [
        [attack(13, 1), last === 'attack' ? 2 : 4],
        [{ kind: 'attack_block', damage: 8, block: 8, label: '8 / 방어 8' }, low ? 3 : 2],
        [attack(7, 2), 3],
        [{ kind: 'attack', damage: 10, hits: 1, label: '10 + 취약' }, low ? 4 : 2],
      ]);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
        if (it.label?.includes('취약')) applyStatus(state.player, 'vulnerable', 1);
      }
    },
  },
  corrupted_beast: {
    id: 'corrupted_beast',
    name: '부패한 마수',
    hpRange: [50, 58],
    decideIntent(_state, _self, turn) {
      const i = turn % 4;
      if (i === 0) return { kind: 'attack', damage: 6, hits: 1, label: '6 + 중독 +5' };
      if (i === 1) return attack(10, 1);
      if (i === 2) return { kind: 'attack', damage: 8, hits: 1, label: '8 + 약화' };
      return attack(13, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        const i = self.turn % 4;
        if (i === 0) applyStatus(state.player, 'poison', 5);
        else if (i === 2) applyStatus(state.player, 'weak', 1);
      }
    },
  },
  dragonling: {
    id: 'dragonling',
    name: '마룡 새끼',
    hpRange: [92, 102],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '용의 분노: 힘 +1' };
      const i = (turn - 1) % 4;
      if (i === 0) return attack(15, 1);
      if (i === 1) return attack(8, 2);
      if (i === 2) return { kind: 'buff', label: '힘 +2' };
      return { kind: 'attack', damage: 10, hits: 1, label: '10 + 취약 +1' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') applyStatus(self, 'strength', self.turn === 0 ? 1 : 2);
      else if (it.damage) {
        const hits = it.hits ?? 1;
        for (let h = 0; h < hits; h++) dealDamage(state, self, state.player, it.damage, true);
        if (((self.turn - 1) % 4) === 3) applyStatus(state.player, 'vulnerable', 1);
      }
    },
  },

  // ─────────────────────────────────────────────────────────
  // 추가 적 (다양한 메커니즘)
  // ─────────────────────────────────────────────────────────

  // Chapter 1
  flame_wisp: {
    id: 'flame_wisp',
    name: '불꽃령',
    hpRange: [28, 32],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'attack', damage: 5, hits: 1, label: '5 + 화상 +3' };
      if (i === 1) return attack(8, 1);
      return { kind: 'attack', damage: 6, hits: 1, label: '6 + 화상 +2' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        const i = self.turn % 3;
        if (i === 0) applyStatus(state.player, 'burn', 3);
        else if (i === 2) applyStatus(state.player, 'burn', 2);
      }
    },
  },
  charging_boar: {
    id: 'charging_boar',
    name: '돌격 멧돼지',
    hpRange: [42, 48],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'buff', label: '예열: 힘 +3 (충전)' };
      if (i === 1) return attack(18, 1);
      return attack(6, 1);
    },
    act(state, self) {
      const it = self.intent;
      const i = self.turn % 3;
      if (it.kind === 'buff') {
        applyStatus(self, 'strength', 3);
      } else if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        // After the big charge, lose the buildup
        if (i === 1) applyStatus(self, 'strength', -3);
      }
    },
  },

  // Chapter 2
  curse_priest: {
    id: 'curse_priest',
    name: '저주 사제',
    hpRange: [46, 52],
    decideIntent(_state, _self, turn) {
      const i = turn % 4;
      if (i === 0) return { kind: 'debuff', label: '약화 +2' };
      if (i === 1) return { kind: 'debuff', label: '취약 +2' };
      return attack(9, 1);
    },
    act(state, self) {
      const it = self.intent;
      const i = self.turn % 4;
      if (it.kind === 'debuff') {
        if (i === 0) applyStatus(state.player, 'weak', 2);
        else applyStatus(state.player, 'vulnerable', 2);
      } else if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
      }
    },
  },
  mech_scout: {
    id: 'mech_scout',
    name: '기갑 정찰병',
    hpRange: [50, 58],
    decideIntent(_state, _self, turn) {
      const i = turn % 4;
      // 공격 없이 방어도·가시만 — 예전엔 attack_block에 데미지 0이라 예고에 칼 아이콘과 0이 떴다 (2026-12-11)
      if (i === 0) return { kind: 'block', block: 8, label: '방어 8 + 가시 +2' };
      if (i === 1) return attack(11, 1);
      if (i === 2) return { kind: 'block', block: 10, label: '방어 10' };
      return { kind: 'attack', damage: 7, hits: 1, label: '7 + 약화' };
    },
    act(state, self) {
      const it = self.intent;
      const i = self.turn % 4;
      if (i === 0) {
        gainBlock(self, 8);
        applyStatus(self, 'thorns', 2);
      } else if (it.kind === 'block' && it.block) {
        gainBlock(self, it.block);
      } else if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (i === 3) applyStatus(state.player, 'weak', 1);
      }
    },
  },

  // Chapter 3
  exorcist_hunter: {
    id: 'exorcist_hunter',
    name: '퇴마 사냥꾼',
    hpRange: [68, 76],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return attack(14, 1);
      // 'buff'였을 때는 이 8이 받을 피해 합계에서 빠졌다 (2026-12-30)
      if (i === 1) return { kind: 'attack_buff', damage: 8, hits: 1, label: '8 + 정화' };
      return attack(17, 1);
    },
    act(state, self) {
      const it = self.intent;
      const i = self.turn % 3;
      if (i === 1) {
        // Cleanse own debuffs (anti-DoT counter)
        for (const k of ['vulnerable', 'weak', 'frail', 'burn', 'freeze', 'poison'] as const) {
          delete self.statuses[k];
        }
        dealDamage(state, self, state.player, it.damage ?? 8, true);
      } else if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
      }
    },
  },

  // Elites
  forest_spirit: {
    id: 'forest_spirit',
    name: '숲의 정령',
    hpRange: [88, 96],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '재생 +5' };
      const i = (turn - 1) % 4;
      if (i === 0) return attack(9, 1);
      if (i === 1) return attack(6, 2);
      if (i === 2) return { kind: 'attack', damage: 12, hits: 1, label: '12 + 약화 +1' };
      return { kind: 'buff', label: '재생 +3' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        applyStatus(self, 'regen', self.turn === 0 ? 5 : 3);
      } else if (it.damage) {
        const hits = it.hits ?? 1;
        for (let h = 0; h < hits; h++) dealDamage(state, self, state.player, it.damage, true);
        if (((self.turn - 1) % 4) === 2) applyStatus(state.player, 'weak', 1);
      }
    },
  },
  dimension_sorcerer: {
    id: 'dimension_sorcerer',
    name: '차원 술사',
    hpRange: [72, 80],
    decideIntent(_state, _self, turn) {
      const i = turn % 4;
      if (i === 0) return { kind: 'attack', damage: 5, hits: 1, label: '5 + 카드 1장 버림' };
      if (i === 1) return attack(14, 1);
      if (i === 2) return { kind: 'attack', damage: 7, hits: 1, label: '7 + 카드 1장 버림' };
      return attack(20, 1);
    },
    act(state, self) {
      const it = self.intent;
      const i = self.turn % 4;
      if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (i === 0 || i === 2) {
          // Discard a random card from player's hand
          if (state.player.hand.length > 0) {
            const idx = Math.floor(state.rng() * state.player.hand.length);
            const [c] = state.player.hand.splice(idx, 1);
            state.player.discard.push(c);
            state.log.push(logLine(() => t('차원 술사: 카드 1장 강제 버림')));
          }
        }
      }
    },
  },
  titan_golem: {
    id: 'titan_golem',
    name: '거대 골렘',
    hpRange: [180, 200],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '금속화 +4, 가시 +3' };
      const i = (turn - 1) % 4;
      if (i === 0) return { kind: 'block', block: 18, label: '방어 18' };
      if (i === 1) return attack(22, 1);
      if (i === 2) return { kind: 'attack_block', damage: 12, block: 12, label: '12 / 방어 12' };
      return { kind: 'attack', damage: 14, hits: 1, label: '14 + 약화 +1' };
    },
    act(state, self) {
      const it = self.intent;
      const i = (self.turn - 1) % 4;
      if (it.kind === 'buff') {
        applyStatus(self, 'metallicize', 4);
        applyStatus(self, 'thorns', 3);
      } else if (it.kind === 'block' && it.block) {
        gainBlock(self, it.block);
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (i === 3) applyStatus(state.player, 'weak', 1);
      }
    },
  },

  // ─────────────────────────────────────────────────────────
  // Chapter 4 — 진엔딩 루트 전용
  // ─────────────────────────────────────────────────────────
  void_echo: {
    id: 'void_echo',
    name: '공허의 메아리',
    hpRange: [70, 78],
    decideIntent(_state, _self, turn) {
      // 매 사이클 데미지·히트수 증가하는 가속형
      const cycle = Math.floor(turn / 3);
      const hits = 1 + cycle;
      const dmg = 6 + cycle;
      const i = turn % 3;
      if (i === 2) return { kind: 'debuff', label: '약화+1 취약+1' };
      return { kind: 'attack', damage: dmg, hits, label: `${dmg}×${hits}` };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') {
        applyStatus(state.player, 'weak', 1);
        applyStatus(state.player, 'vulnerable', 1);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },
  dimensional_warden: {
    id: 'dimensional_warden',
    name: '차원의 파수꾼',
    hpRange: [88, 96],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '금속화 +5' };
      const i = (turn - 1) % 4;
      if (i === 0) return { kind: 'attack_block', damage: 18, block: 12, label: '18 / 방어 12' };
      if (i === 1) return { kind: 'block', block: 18, label: '방어 18' };
      if (i === 2) return { kind: 'attack', damage: 11, hits: 2, label: '11×2' };
      return { kind: 'debuff', label: '쇠약+2 약화+1' };
    },
    act(state, self) {
      const it = self.intent;
      const i = (self.turn - 1) % 4;
      if (it.kind === 'buff') {
        applyStatus(self, 'metallicize', 5);
      } else if (it.kind === 'block' && it.block) {
        gainBlock(self, it.block);
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.kind === 'debuff') {
        applyStatus(state.player, 'frail', 2);
        applyStatus(state.player, 'weak', 1);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
        if (i === 2) { /* no debuff */ }
      }
    },
  },
  whispering_madness: {
    id: 'whispering_madness',
    name: '광기의 속삭임',
    hpRange: [62, 70],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'debuff', label: '저주 1장 → 버림' };
      if (i === 1) return { kind: 'attack', damage: 14, hits: 1, label: '14' };
      return { kind: 'attack', damage: 8, hits: 1, label: '8 + 카드 1장 버림' };
    },
    act(state, self) {
      const it = self.intent;
      const i = self.turn % 3;
      if (i === 0) {
        // discard a random card from hand
        if (state.player.hand.length > 0) {
          const idx = Math.floor(state.rng() * state.player.hand.length);
          const [c] = state.player.hand.splice(idx, 1);
          state.player.discard.push(c);
          state.log.push(logLine(() => t('광기의 속삭임: 카드 1장 강제 버림')));
        }
      } else if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (i === 2 && state.player.hand.length > 0) {
          const idx = Math.floor(state.rng() * state.player.hand.length);
          const [c] = state.player.hand.splice(idx, 1);
          state.player.discard.push(c);
          state.log.push(logLine(() => t('광기의 속삭임: 카드 1장 강제 버림')));
        }
      }
    },
  },
  rift_titan: {
    id: 'rift_titan',
    name: '균열의 타이탄',
    hpRange: [150, 165],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '힘+3, 가시+4' };
      const i = (turn - 1) % 4;
      if (i === 0) return { kind: 'attack', damage: 24, hits: 1, label: '24' };
      if (i === 1) return { kind: 'attack', damage: 10, hits: 2, label: '10×2' };
      if (i === 2) return { kind: 'buff', label: '힘 +2' };
      return { kind: 'attack_block', damage: 14, block: 12, label: '14 / 방어 12' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        if (self.turn === 0) {
          applyStatus(self, 'strength', 3);
          applyStatus(self, 'thorns', 4);
        } else {
          applyStatus(self, 'strength', 2);
        }
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },

  // Ch4 — 추가 적
  entropy_wraith: {
    id: 'entropy_wraith',
    name: '엔트로피 망령',
    hpRange: [60, 68],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'attack', damage: 9, hits: 2, label: '9×2' };
      if (i === 1) return { kind: 'debuff', label: '쇠약+2' };
      return { kind: 'attack', damage: 16, hits: 1, label: '16 + 화상 3' };
    },
    act(state, self) {
      const it = self.intent;
      const i = self.turn % 3;
      if (it.kind === 'debuff') {
        applyStatus(state.player, 'frail', 2);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
        if (i === 2) applyStatus(state.player, 'burn', 3);
      }
    },
  },
  null_sentinel: {
    id: 'null_sentinel',
    name: '무의 파수꾼',
    hpRange: [80, 90],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '가시+6' };
      const i = (turn - 1) % 3;
      if (i === 0) return { kind: 'attack_block', damage: 12, block: 14, label: '12 / 방어 14' };
      if (i === 1) return { kind: 'attack', damage: 10, hits: 2, label: '10×2' };
      return { kind: 'buff', label: '금속화+3 방어+10' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        if (self.turn === 0) {
          applyStatus(self, 'thorns', 6);
        } else {
          applyStatus(self, 'metallicize', 3);
          gainBlock(self, 10);
        }
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },
  paradox_shade: {
    id: 'paradox_shade',
    name: '역설의 그림자',
    hpRange: [55, 64],
    decideIntent(state, self, turn) {
      return wPick(state.rng, [
        [{ kind: 'attack', damage: 7, hits: 3, label: '7×3' }, 3],
        [{ kind: 'debuff', label: '약화+1 취약+1 쇠약+1' }, turn > 0 ? 2 : 0],
        [{ kind: 'attack', damage: 20, hits: 1, label: '20' }, self.hp < self.maxHp * 0.5 ? 4 : 2],
      ]);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') {
        applyStatus(state.player, 'weak', 1);
        applyStatus(state.player, 'vulnerable', 1);
        applyStatus(state.player, 'frail', 1);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },

  // Chapter 4 boss alternates (abyss_lord defined above)
  time_sovereign: {
    id: 'time_sovereign',
    name: '시간의 군주',
    hpRange: [420, 440],
    isBoss: true,
    onHalfHp(_state, self) {
      applyStatus(self, 'strength', 6);
      applyStatus(self, 'ritual', 2);
      return '시간이 가속한다! (힘 +6, 의식 +2)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '의식 +2 (매 턴 힘 누적)' };
      const cycle = (turn - 1) % 5;
      if (cycle === 0) return { kind: 'attack', damage: 12, hits: 2, label: '12×2' };
      if (cycle === 1) return { kind: 'attack', damage: 22, hits: 1, label: '22' };
      if (cycle === 2) return { kind: 'debuff', label: '약화+2 취약+2 쇠약+2' };
      if (cycle === 3) return { kind: 'attack', damage: 8, hits: 4, label: '8×4 (가속)' };
      return { kind: 'attack_block', damage: 20, block: 15, label: '20 / 방어 15' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        applyStatus(self, 'ritual', 2);
      } else if (it.kind === 'debuff') {
        applyStatus(state.player, 'weak', 2);
        applyStatus(state.player, 'vulnerable', 2);
        applyStatus(state.player, 'frail', 2);
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },
  void_avatar: {
    id: 'void_avatar',
    name: '공허의 화신',
    hpRange: [440, 460],
    isBoss: true,
    onHalfHp(state, self) {
      // Clear own debuffs and rage
      for (const k of ['vulnerable', 'weak', 'frail', 'burn', 'freeze', 'poison'] as const) {
        delete self.statuses[k];
      }
      applyStatus(self, 'strength', TRUE_BOSS_TUNING.voidHalfStr);
      applyStatus(self, 'thorns', TRUE_BOSS_TUNING.voidHalfThorns);
      applyStatus(state.player, 'frail', 3);
      return '공허가 응답한다! 모든 디버프 정화 + 힘 +10, 가시 +1, 플레이어 쇠약 +3';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: `시작: 가시+${TRUE_BOSS_TUNING.voidThorns}, 금속화+${TRUE_BOSS_TUNING.voidMetal}` };
      const cycle = (turn - 1) % 5;
      if (cycle === 0) return { kind: 'attack', damage: 20, hits: 1, label: '20' };
      if (cycle === 1) return { kind: 'buff', label: `힘+${TRUE_BOSS_TUNING.voidCycleStr}, 금속화+${TRUE_BOSS_TUNING.voidCycleMetal}` };
      if (cycle === 2) return { kind: 'attack', damage: 7, hits: 4, label: '7×4' };
      if (cycle === 3) return { kind: 'debuff', label: '쇠약+3 약화+3' };
      return { kind: 'attack_block', damage: 16, block: 18, label: '16 / 방어 18' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        if (self.turn === 0) {
          applyStatus(self, 'thorns', TRUE_BOSS_TUNING.voidThorns);
          applyStatus(self, 'metallicize', TRUE_BOSS_TUNING.voidMetal);
        } else {
          applyStatus(self, 'strength', TRUE_BOSS_TUNING.voidCycleStr);
          applyStatus(self, 'metallicize', TRUE_BOSS_TUNING.voidCycleMetal);
        }
      } else if (it.kind === 'debuff') {
        applyStatus(state.player, 'frail', 3);
        applyStatus(state.player, 'weak', 3);
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) {
          dealDamage(state, self, state.player, it.damage, true);
        }
      }
    },
  },

  // ─────────────────────────────────────────────────────────
  // 다양성 추가 적
  // ─────────────────────────────────────────────────────────

  // Ch1 — escalating poison; forces quick kills
  poison_spider: {
    id: 'poison_spider',
    name: '독거미',
    hpRange: [26, 32],
    decideIntent(state, self, turn) {
      const stack = 2 + Math.min(turn, 3);
      return wPick(state.rng, [
        [{ kind: 'attack', damage: 5, hits: 1, label: `5 + 중독 ${stack}` }, 4],
        [attack(9, 1), 3],
        [{ kind: 'debuff', label: '약화 +1' }, self.hp < self.maxHp * 0.5 ? 3 : 1],
      ]);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') {
        applyStatus(state.player, 'weak', 1);
      } else if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.label?.includes('중독')) {
          const stack = 2 + Math.min(self.turn, 3);
          applyStatus(state.player, 'poison', stack);
        }
      }
    },
  },

  // Ch2 — life drain tank; sustain forces burst damage
  vampiric_bat: {
    id: 'vampiric_bat',
    name: '흡혈 박쥐',
    hpRange: [48, 56],
    decideIntent(state, self) {
      const low = self.hp < self.maxHp * 0.5;
      return wPick(state.rng, [
        [{ kind: 'attack', damage: 8, hits: 1, label: '8 + 흡혈 3' }, low ? 4 : 3],
        [attack(12, 1), 3],
        [{ kind: 'buff', label: '재생 +2' }, low ? 4 : 2],
      ]);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        applyStatus(self, 'regen', 2);
      } else if (it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.label?.includes('흡혈')) {
          self.hp = Math.min(self.maxHp, self.hp + 3);
          state.log.push(logLine(() => t('흡혈 박쥐: HP +3 회복')));
        }
      }
    },
  },

  // Ch3 — thorns+block counter-attacker; punishes reckless attacking
  mirror_knight: {
    id: 'mirror_knight',
    name: '거울 기사',
    hpRange: [65, 74],
    decideIntent(state, self) {
      const low = self.hp < self.maxHp * 0.4;
      const last = self.intent.kind;
      return wPick(state.rng, [
        [{ kind: 'buff', label: '가시 +2, 방어 8' }, last === 'buff' ? 1 : (low ? 4 : 3)],
        [attack(14, 1), 3],
        [{ kind: 'attack_block', damage: 10, block: 6, label: '10 / 방어 6' }, 3],
        [attack(6, 3), low ? 4 : 2],
      ]);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') {
        applyStatus(self, 'thorns', 2);
        gainBlock(self, 8);
      } else if (it.kind === 'attack_block' && it.damage) {
        dealDamage(state, self, state.player, it.damage, true);
        if (it.block) gainBlock(self, it.block);
      } else if (it.damage) {
        for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
      }
    },
  },

  // ── 2026-11-30 추가 ──
  // 챕터 1 일반: 공격과 함께 가시가 쌓인다. 다단 공격 카드를 많이 쓰면 아프다.
  thorn_toad: {
    id: 'thorn_toad',
    name: '가시 두꺼비',
    hpRange: [34, 38],
    decideIntent(_state, _self, turn) {
      if (turn % 2 === 0) return { kind: 'attack_buff', damage: 6, hits: 1, label: '6 + 가시 +2' };
      return attack(9, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.damage) dealDamage(state, self, state.player, it.damage, true);
      if (it.kind === 'attack_buff') applyStatus(self, 'thorns', 2);
    },
  },
  // 챕터 2 일반: 화살 세 발 → 취약 → 큰 한 발.
  bone_archer: {
    id: 'bone_archer',
    name: '해골 궁수',
    hpRange: [50, 56],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return attack(4, 3);
      if (i === 1) return { kind: 'debuff', label: '취약 +2' };
      return attack(13, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') { applyStatus(state.player, 'vulnerable', 2); return; }
      if (it.damage) for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
    },
  },
  // 챕터 3 일반: 때린 만큼 자기 HP를 채운다. 방어로 막으면 회복도 줄어든다.
  soul_leech: {
    id: 'soul_leech',
    name: '영혼 거머리',
    hpRange: [70, 78],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'attack', damage: 11, hits: 1, label: '11 + 흡혈' };
      if (i === 1) return { kind: 'block', label: '방어 12' };
      return { kind: 'debuff', label: '쇠약+2' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'block') { gainBlock(self, 12); return; }
      if (it.kind === 'debuff') { applyStatus(state.player, 'frail', 2); return; }
      if (it.damage) {
        const before = state.player.hp;
        dealDamage(state, self, state.player, it.damage, true);
        self.hp = Math.min(self.maxHp, self.hp + (before - state.player.hp));
      }
    },
  },
  // 챕터 2 엘리트: 금속화로 시작해 매 턴 방어도가 쌓인다. 빨리 깎아야 한다.
  // 처음 값(HP 108~116, 금속화 4, 16·10)은 A10 3000판에서 1번 죽였다 — 같은 챕터
  // 엘리트(채찍 감독관 46, 칼날 마도서 43)에 한참 못 미쳐 올렸다.
  iron_warden: {
    id: 'iron_warden',
    name: '강철 간수',
    hpRange: [128, 136],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '금속화 +5' };
      const i = (turn - 1) % 3;
      if (i === 0) return attack(19, 1);
      if (i === 1) return { kind: 'attack_block', damage: 12, block: 12, label: '12 / 방어 12' };
      return { kind: 'debuff', label: '약화+2 취약+1' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') { applyStatus(self, 'metallicize', 5); return; }
      if (it.kind === 'debuff') { applyStatus(state.player, 'weak', 2); applyStatus(state.player, 'vulnerable', 1); return; }
      if (it.damage) dealDamage(state, self, state.player, it.damage, true);
      if (it.kind === 'attack_block' && it.block) gainBlock(self, it.block);
    },
  },
  // 챕터 2 보스: 가시와 방어로 버티다가, 반피에 거울이 깨지면 디버프를 털고 힘을 얻는다.
  // 1:1로 잰 값 (챕터 2쯤 덱 = 시작 덱 + 카드 8장·최대 HP +15, 10직업 × 200판):
  //               A0 승률  A10 승률
  //   수장고 군주        67.4%    23.2%
  //   시로코        27.1%     5.5%
  //   거울 여왕     13.5%     1.1%   ← 카르낙(11.5 / 1.5%)과 같은 어려운 쪽
  //   카르낙        11.5%     1.5%
  // 같은 방법으로 강철 간수(올린 뒤) 98.9 / 91.3% — 채찍 감독관(100 / 100)와
  // 칼날 마도서(94.2 / 47.3) 사이.
  mirror_queen: {
    id: 'mirror_queen',
    name: '거울 여왕',
    hpRange: [232, 246],
    isBoss: true,
    onHalfHp(_state, self) {
      for (const k of ['weak', 'vulnerable', 'frail', 'poison', 'burn'] as const) delete (self.statuses as Record<string, number>)[k];
      applyStatus(self, 'strength', 4);
      return '거울이 깨지며 여왕이 분노한다! (디버프 정화, 힘 +4)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '가시 +3, 방어 15' };
      const i = (turn - 1) % 4;
      if (i === 0) return attack(19, 1);
      if (i === 1) return attack(6, 3);
      if (i === 2) return { kind: 'debuff', label: '약화+2 쇠약+2' };
      return { kind: 'block', label: '방어 18 + 가시 +2' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') { applyStatus(self, 'thorns', 3); gainBlock(self, 15); return; }
      if (it.kind === 'debuff') { applyStatus(state.player, 'weak', 2); applyStatus(state.player, 'frail', 2); return; }
      if (it.kind === 'block') { gainBlock(self, 18); applyStatus(self, 'thorns', 2); return; }
      if (it.damage) for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
    },
  },
  // 챕터 2 보스 (10주차, 2026-12-09) — 종이 울릴 때마다 종소리가 커진다. 오래 끌수록 불리하게, 짧게 끝내라는 보스.
  // 절반 아래로 떨어지면 시계가 빨라져 세 턴마다 치던 종을 두 턴마다 친다. 숫자는 아래 CLOCKWORK_* (맞춘 값은 머리 주석).
  clockwork_warden: {
    id: 'clockwork_warden',
    name: '시계탑 파수꾼',
    hpRange: [CLOCKWORK_HP[0], CLOCKWORK_HP[1]],
    isBoss: true,
    onHalfHp(_state, self) {
      gainBlock(self, 15);
      applyStatus(self, 'strength', CLOCKWORK_HALF_STR);
      return '태엽이 튕겨 나가며 시계가 빨라진다! (방어 15, 힘 +7, 종이 두 턴마다)';
    },
    decideIntent(_state, self, turn) {
      if (turn === 0) return { kind: 'block', label: `태엽 감기 (방어 ${CLOCKWORK_WIND_BLOCK})` };
      const cycle = self.phaseTriggered ? 2 : 3;
      const i = (turn - 1) % cycle;
      if (i === cycle - 1) {
        const dmg = CLOCKWORK_BELL_BASE + CLOCKWORK_BELL_STEP * turn;
        return { kind: 'attack', damage: dmg, hits: 1, label: `종소리 ${dmg}` };
      }
      if (i === 0) return attack(CLOCKWORK_HAND_HIT, 1);
      return attack(CLOCKWORK_GEAR_HIT, 3);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'block') { gainBlock(self, CLOCKWORK_WIND_BLOCK); return; }
      if (it.damage) for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
      if (it.label?.startsWith('종소리') && !self.statuses.gears_jammed) applyStatus(self, 'strength', CLOCKWORK_BELL_STR);
    },
  },
  // ── 2026-11-30 추가 보스: 챕터마다 4종이 되게. 거울 여왕 일로 가시는 뺐다 ──
  // 같은 챕터 보스와 1:1로 맞췄다 (10직업 × 150판, 챕터에 맞춘 덱·HP, A0 / A10 승률).
  // 처음 값은 셋 다 한참 쉬웠다 (고블린 왕 86.7%, 나머지는 동료 보스의 3~10배).
  //   챕터 1 (+카드 4·HP 5)    여섯 촛불 망령 29.9/4.2  도살자 58.7/19.7  골렘 51.9/18.9
  //                           고블린 왕 — 아래처럼 런 전체로 다시 맞췄다
  //   고블린 왕은 처음에 도살자(58.7)에 맞췄더니 본편 A0 평균이 51.9 → 54.3%로 올랐다.
  //   새 보스는 보스 뽑기의 1/4을 차지하므로 한 보스가 아니라 챕터 평균에 맞춰야 한다.
  //   1:1에서 챕터 평균(46.8%)에 맞춰도 53.8%여서, 런 전체 사망 수로 맞췄다
  //   (3000판, A0): 여섯 촛불 망령 158 · 도살자 49 · 골렘 127 (평균 111) → 고블린 왕 108.
  //   1:1 덱(시작 덱 + 4장)이 실제 런의 챕터 1 덱과 달라서 1:1만으로는 모자랐다.
  //   챕터 3 (+카드 30·HP 60)  공허의 심장 11.5/3.1  사도 10.5/2.0  군주 7.8/3.3
  //                           역병 의사 11.7/1.5 (그때 HP 340~355)
  //   본편 A0가 여전히 1.3%p 쉬워서 런 전체 사망 수로 다시 맞췄다 (3000판, A0):
  //   공허의 심장 289 · 사도 108 · 군주 254 (평균 217) → 역병 의사 180 → HP 385~400에서 224.
  //   챕터 4 (+카드 40·HP 90)  심연의 군림자 0/0  시간의 군주 5.5/0.9  공허의 화신 0/0
  //                           별을 삼키는 자 4.5/0.2
  goblin_king: {
    id: 'goblin_king',
    name: '고블린 왕',
    hpRange: [250, 260],
    isBoss: true,
    onHalfHp(_state, self) {
      applyStatus(self, 'strength', 5);
      return '왕관이 떨어지자 왕이 분노한다! (힘 +5)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '힘 +2' };
      const i = (turn - 1) % 4;
      if (i === 0) return attack(18, 1);
      if (i === 1) return { kind: 'attack_block', damage: 12, block: 12, label: '12 / 방어 12' };
      if (i === 2) return { kind: 'debuff', label: '약화 +2' };
      return attack(7, 3);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') { applyStatus(self, 'strength', 2); return; }
      if (it.kind === 'debuff') { applyStatus(state.player, 'weak', 2); return; }
      if (it.damage) for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
      if (it.kind === 'attack_block' && it.block) gainBlock(self, it.block);
    },
  },
  // 2026-12-16: 챕터 3 보스 넷 HP를 같이 올리며 385~400 → 420~435 (가시를 줄인 둘 때문에 챕터 평균이 낮아져서).
  //   방패기사를 81~91% 죽이는 건 그대로 둔다 — 중독이 방어도를 지나가는 건 이 보스의 정체성.
  plague_doctor: {
    id: 'plague_doctor',
    name: '역병 의사',
    hpRange: [420, 435],
    isBoss: true,
    onHalfHp(state, self) {
      applyStatus(state.player, 'poison', 6);
      applyStatus(self, 'regen', 4);
      return '역병이 번진다! (플레이어 중독 +6, 재생 +4)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: '재생 +6' };
      const i = (turn - 1) % 4;
      if (i === 0) return { kind: 'attack', damage: 14, hits: 1, label: '14 + 중독 +5' };
      if (i === 1) return { kind: 'debuff', label: '중독 +10' };
      if (i === 2) return attack(30, 1);
      return { kind: 'block', label: '방어 16' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') { applyStatus(self, 'regen', 6); return; }
      if (it.kind === 'debuff') { applyStatus(state.player, 'poison', 10); return; }
      if (it.kind === 'block') { gainBlock(self, 16); return; }
      if (it.damage) dealDamage(state, self, state.player, it.damage, true);
      if (it.label === '14 + 중독 +5') applyStatus(state.player, 'poison', 5);
    },
  },
  star_devourer: {
    id: 'star_devourer',
    name: '별을 삼키는 자',
    hpRange: [560, 580],
    isBoss: true,
    onHalfHp(_state, self) {
      applyStatus(self, 'strength', TRUE_BOSS_TUNING.starHalfStr);
      gainBlock(self, 30);
      return '별빛을 삼켜 몸집이 불어난다! (힘 +8, 방어 30)';
    },
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'buff', label: `힘 +${TRUE_BOSS_TUNING.starStr}` };
      const i = (turn - 1) % 4;
      if (i === 0) return attack(40, 1);
      if (i === 1) return attack(11, 4);
      if (i === 2) return { kind: 'debuff', label: '약화+2 쇠약+2' };
      return { kind: 'block', label: `방어 28 + 힘+${TRUE_BOSS_TUNING.starCycleStr}` };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') { applyStatus(self, 'strength', TRUE_BOSS_TUNING.starStr); return; }
      if (it.kind === 'debuff') { applyStatus(state.player, 'weak', 2); applyStatus(state.player, 'frail', 2); return; }
      if (it.kind === 'block') { gainBlock(self, 28); applyStatus(self, 'strength', TRUE_BOSS_TUNING.starCycleStr); return; }
      if (it.damage) for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
    },
  },

  // ─────────────────────────────────────────────────────────
  // 10주차 새 적 (2026-12-08). 출시 일정은 src/release.ts RELEASES의 enemies.
  // 넣기 전후 (sim:level 2000판, 시드 8400000, 열한 직업 평균): A0 52.1→52.4%, A5 32.4→32.2%, A10 9.6→9.6%.
  // 직업별로 ±1.5%p 안(격투가 A0만 53.3→50.3, A5·A10은 -1·0이라 잡음으로 본다).
  // 사망 원인 (tools/killer-sim.ts 300판×11, A0, 시드 8500000): 혈월 사냥꾼 0.5%, 늪 마녀·점액 군주 0.1%씩 —
  // 기존 챕터 엘리트(꿈틀대는 덩어리 2.5%, 거대 골렘 0.7%) 범위. 죽음은 여전히 보스가 85%다.
  // 출시 전 단계(SIM_STAGE=0)로 재면 검사 A0이 51.4%로 넣기 전과 똑같다 — 조우 표가 그대로다.
  // ─────────────────────────────────────────────────────────

  // 챕터 1 — 둘·셋이 떼로 나온다. 하나하나는 약하고 광역기가 빛난다.
  bat_swarm: {
    id: 'bat_swarm',
    name: '박쥐 떼',
    hpRange: [14, 17],
    decideIntent(_state, _self, turn) {
      return turn % 2 === 0 ? attack(3, 2) : attack(5, 1);
    },
    act(state, self) {
      hitPlayer(state, self);
    },
  },

  // 챕터 1 — 세 턴 뒤 스스로 터진다. 그 전에 잡거나 크게 막는다.
  // 보물 고블린 (2026-12-21) — 일반 전투에 드물게 끼어든다. 치지 않고 자루를 움켜쥔 채 방어만 하다가
  // 세 번째 적 턴에 달아난다(죽은 게 아니라 도망 — 도감·처치 기록에 안 남는다). 그 전에 잡으면 자루(골드·물약).
  // 다른 적을 칠까 고블린을 쫓을까를 고르게 하려는 적. 숫자는 아래 TREASURE_GOBLIN(맞춘 값은 tools/level-sim.ts 머리 주석).
  treasure_goblin: {
    id: 'treasure_goblin',
    name: '보물 고블린',
    hpRange: [TREASURE_GOBLIN.hp[0], TREASURE_GOBLIN.hp[1]],
    decideIntent(_state, _self, turn) {
      if (turn >= TREASURE_GOBLIN.fleeTurn) return { kind: 'flee', label: '도망' };
      const b = goblinBlock();
      return { kind: 'block', block: b, label: `방어 ${b}` };
    },
    act(state, self) {
      if (self.intent.kind === 'flee') {
        self.fled = true;
        self.hp = 0;
        self.block = 0;
        state.log.push(logLine(() => t('보물 고블린이 자루를 메고 달아났다!')));
        return;
      }
      gainBlock(self, goblinBlock());
    },
  },

  // ── 전장 물체 (content/field-objects.ts) — 적이 아니라 전장에 놓인 것. 남아 있어도 전투는 이긴다 ──
  powder_keg: {
    id: 'powder_keg',
    name: '화약통',
    object: true,
    hpRange: [FIELD_TUNING.kegHp, FIELD_TUNING.kegHp],
    decideIntent: () => ({ kind: 'unknown', label: `부수면 폭발 ${kegDamage(getRunOrNull())}` }),
    act() { /* 가만히 있다 */ },
    onDeath(state, self) {
      const n = kegDamage(getRunOrNull());
      state.log.push(logLine(() => `💥 ${enemyName(self.defId)} — ${t('모든 적')} ${n} ${t('데미지')}`));
      // 죽은 통이 공격자면 dealDamage가 0을 돌려주므로 따로 세운 불길로 친다 (방어도는 먼저 깎인다)
      const blast = { statuses: {} };
      for (const e of state.enemies) if (e !== self && e.hp > 0) dealDamage(state, blast, e, n, false);
    },
  },
  healing_spring: {
    id: 'healing_spring',
    name: '치유의 샘',
    object: true,
    hpRange: [FIELD_TUNING.springHp, FIELD_TUNING.springHp],
    decideIntent: () => ({ kind: 'unknown', label: `부수면 회복 ${springHeal(getRunOrNull())}` }),
    act() { /* 가만히 있다 */ },
    onDeath(state, self) {
      const n = springHeal(getRunOrNull());
      const p = state.player;
      const got = Math.min(n, p.maxHp - p.hp);
      p.hp += got;
      state.log.push(logLine(() => `💧 ${enemyName(self.defId)} — HP +${got}`));
    },
  },
  healing_totem: {
    id: 'healing_totem',
    name: '치유 토템',
    object: true,
    hpRange: [FIELD_TUNING.totemHp, FIELD_TUNING.totemHp],
    decideIntent: () => ({ kind: 'buff', label: `적 회복 ${totemHeal(getRunOrNull())}` }),
    act(state, self) {
      const n = totemHeal(getRunOrNull());
      for (const e of state.enemies) {
        if (e === self || e.hp <= 0 || ENEMY_DEFS[e.defId]?.object) continue;
        e.hp = Math.min(e.maxHp, e.hp + n);
      }
      state.log.push(logLine(() => `🌿 ${enemyName(self.defId)} — ${t('적 회복')} ${n}`));
    },
  },
  war_banner: {
    id: 'war_banner',
    name: '전투 깃발',
    object: true,
    hpRange: [FIELD_TUNING.bannerHp, FIELD_TUNING.bannerHp],
    decideIntent: () => ({ kind: 'buff', label: `적 힘 +${FIELD_TUNING.bannerStr}` }),
    act(state, self) {
      for (const e of state.enemies) {
        if (e === self || e.hp <= 0 || ENEMY_DEFS[e.defId]?.object) continue;
        applyStatus(e, 'strength', FIELD_TUNING.bannerStr);
      }
      state.log.push(logLine(() => `🚩 ${enemyName(self.defId)} — ${t('적 힘')} +${FIELD_TUNING.bannerStr}`));
    },
  },

  powder_goblin: {
    id: 'powder_goblin',
    name: '화약 고블린',
    hpRange: [24, 28],
    decideIntent(_state, _self, turn) {
      if (turn < 3) return { kind: 'buff', label: `도화선 ${3 - turn}` };
      return { kind: 'attack', damage: POWDER_GOBLIN_BLAST, hits: 1, label: `폭발 ${POWDER_GOBLIN_BLAST}` };
    },
    act(state, self) {
      if (self.intent.kind !== 'attack') return;
      hitPlayer(state, self);
      self.hp = 0;
      state.flags.goblinBlasts = (state.flags.goblinBlasts ?? 0) + 1;
      state.log.push(logLine(() => t('화약 고블린이 터졌다!')));
    },
  },

  // 챕터 1 엘리트 — 중독과 상처로 오래 끄는 싸움을 벌을 준다.
  bog_witch: {
    id: 'bog_witch',
    name: '늪 마녀',
    hpRange: [74, 80],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'debuff', label: '중독 +4' };
      const i = (turn - 1) % 3;
      if (i === 0) return { kind: 'attack', damage: 10, hits: 1, label: '10 + 상처 1장' };
      if (i === 1) return attack(6, 2);
      return { kind: 'block', block: 12, label: '방어 12 + 중독 +3' };
    },
    act(state, self) {
      const it = self.intent;
      if (self.turn === 0) { applyStatus(state.player, 'poison', 4); return; }
      if (it.kind === 'block') { gainBlock(self, 12); applyStatus(state.player, 'poison', 3); return; }
      hitPlayer(state, self);
      if (it.label?.includes('상처')) curseToDiscard(state, 'wound', 1);
    },
    onHalfHp(_state, self) {
      applyStatus(self, 'strength', 2);
      return '늪이 끓어오른다 — 힘 +2';
    },
  },

  // 챕터 2 — 쇠약으로 방어도를 깎아 놓고 세게 친다. 방어로 버티는 덱의 적.
  chain_jailer: {
    id: 'chain_jailer',
    name: '사슬 간수',
    hpRange: [56, 62],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'block', block: 8, label: '방어 8 + 쇠약 +2' };
      if (i === 1) return attack(14, 1);
      return attack(6, 2);
    },
    act(state, self) {
      if (self.intent.kind === 'block') { gainBlock(self, 8); applyStatus(state.player, 'frail', 2); return; }
      hitPlayer(state, self);
    },
  },

  // 챕터 2 — 첫 턴은 숨어 있다가 턴마다 더 세게 문다. 빨리 잡아야 한다.
  mimic_chest: {
    id: 'mimic_chest',
    name: '상자 미믹',
    hpRange: [52, 58],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'block', block: 14, label: '잠복: 방어 14' };
      return attack(Math.min(24, 9 + (turn - 1) * 3), 1);
    },
    act(state, self) {
      if (self.intent.kind === 'block') { gainBlock(self, 14); return; }
      hitPlayer(state, self);
    },
  },

  // 챕터 2 엘리트 — 반피가 되면 새끼 둘로 갈라진다(적은 셋까지).
  slime_lord: {
    id: 'slime_lord',
    name: '점액 군주',
    hpRange: [112, 120],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return attack(13, 1);
      if (i === 1) return { kind: 'attack', damage: 7, hits: 1, label: '7 + 상처 2장' };
      return { kind: 'buff', label: '힘 +2, 방어 10' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') { applyStatus(self, 'strength', 2); gainBlock(self, 10); return; }
      hitPlayer(state, self);
      if (it.label?.includes('상처')) curseToDiscard(state, 'wound', 2);
    },
    onHalfHp(state) {
      for (let n = 0; n < 2 && state.enemies.filter((e) => e.hp > 0).length < 3; n++) {
        const e = spawnEnemy('slime_spawn', state.rng);
        e.intent = ENEMY_DEFS.slime_spawn.decideIntent(state, e, 0);
        state.enemies.push(e);
      }
      return '점액 군주가 갈라진다!';
    },
  },
  // 점액 군주가 낳는 새끼 (조우 표에는 없다)
  slime_spawn: {
    id: 'slime_spawn',
    name: '점액 새끼',
    hpRange: [16, 20],
    decideIntent(_state, _self, turn) {
      return turn % 2 === 0 ? attack(5, 1) : { kind: 'debuff', label: '약화 +1' };
    },
    act(state, self) {
      if (self.intent.kind === 'debuff') { applyStatus(state.player, 'weak', 1); return; }
      hitPlayer(state, self);
    },
  },

  // 챕터 3 — 약화·쇠약을 번갈아 걸고 부식 저주를 섞는다.
  hex_doll: {
    id: 'hex_doll',
    name: '저주 인형',
    hpRange: [40, 46],
    decideIntent(_state, _self, turn) {
      const i = turn % 4;
      if (i === 0) return { kind: 'attack', damage: 7, hits: 1, label: '7 + 약화 +1' };
      if (i === 1) return { kind: 'attack', damage: 7, hits: 1, label: '7 + 쇠약 +1' };
      if (i === 2) return { kind: 'debuff', label: '저주: 부식 1장' };
      return attack(11, 1);
    },
    act(state, self) {
      const i = self.turn % 4;
      if (i === 2) { curseToDiscard(state, 'decay', 1); return; }
      hitPlayer(state, self);
      if (i === 0) applyStatus(state.player, 'weak', 1);
      if (i === 1) applyStatus(state.player, 'frail', 1);
    },
  },

  // 챕터 3 — 숨어서 방어를 두르고, 나와서 여러 번 벤다.
  shade_assassin: {
    id: 'shade_assassin',
    name: '그림자 암살자',
    hpRange: [48, 54],
    decideIntent(_state, _self, turn) {
      if (turn === 0) return { kind: 'block', block: 18, label: '은신: 방어 18' };
      const i = (turn - 1) % 3;
      if (i === 0) return attack(6, 3);
      if (i === 1) return { kind: 'block', block: 12, label: '은신: 방어 12, 힘 +2' };
      return attack(16, 1);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'block') {
        gainBlock(self, it.block ?? 0);
        if (self.turn > 0) applyStatus(self, 'strength', 2);
        return;
      }
      hitPlayer(state, self);
    },
  },

  // 챕터 3 엘리트 — 표식(취약) → 연타 → 처형. 처형 턴을 보고 막는다.
  blood_moon_hunter: {
    id: 'blood_moon_hunter',
    name: '혈월 사냥꾼',
    hpRange: [150, 162],
    decideIntent(_state, _self, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'debuff', label: '표식: 취약 +2, 방어 12' };
      if (i === 1) return attack(9, 2);
      return { kind: 'attack', damage: 28, hits: 1, label: '처형 28' };
    },
    act(state, self) {
      if (self.intent.kind === 'debuff') { applyStatus(state.player, 'vulnerable', 2); gainBlock(self, 12); return; }
      hitPlayer(state, self);
    },
    onHalfHp(_state, self) {
      applyStatus(self, 'strength', 3);
      return '혈월이 떠오른다 — 힘 +3';
    },
  },

  // 2챕터 갈림길·4챕터 새 적 (2026-12-30)
  ...DEEP_ENEMIES,
};

// ── Encounter tables ──
export const EASY_ENCOUNTERS: string[][] = [
  ['thorn_toad'],
  ['jaw_worm'],
  ['cultist'],
  ['fungi_beast', 'fungi_beast'],
  ['wandering_swordsman'],
  ['goblin_berserker'],
  ['flame_wisp'],
  ['flame_wisp', 'flame_wisp'],
  ['poison_spider'],
  ['poison_spider', 'fungi_beast'],
  // 10주차
  ['bat_swarm', 'bat_swarm'],
];

export const NORMAL_ENCOUNTERS: string[][] = [
  ['thorn_toad', 'jaw_worm'],
  ['jaw_worm', 'fungi_beast'],
  ['cultist', 'fungi_beast'],
  ['sentinel'],
  ['jaw_worm', 'jaw_worm'],
  ['goblin_berserker', 'fungi_beast'],
  ['wandering_swordsman', 'cultist'],
  ['goblin_berserker', 'wandering_swordsman'],
  ['charging_boar'],
  ['flame_wisp', 'cultist'],
  ['charging_boar', 'flame_wisp'],
  ['poison_spider', 'wandering_swordsman'],
  ['poison_spider', 'jaw_worm'],
  // 10주차
  ['bat_swarm', 'bat_swarm', 'bat_swarm'],
  ['powder_goblin', 'jaw_worm'],
  ['powder_goblin', 'cultist'],
];

export const ELITE_ENCOUNTERS: string[][] = [
  ['gremlin_nob'],
  ['sentinel', 'sentinel'],
  ['frenzy_gremlin'],
  ['forest_spirit'],
  ['bog_witch'],
];

export const BOSS_ENCOUNTERS: string[][] = [['hexaghost'], ['mad_butcher'], ['obsidian_golem'], ['goblin_king']];

// Chapter 2
export const CH2_NORMAL_ENCOUNTERS: string[][] = [
  ['bone_archer'],
  ['bone_archer', 'shield_gremlin'],
  ['blue_slaver'],
  ['red_slaver'],
  ['blue_slaver', 'shield_gremlin'],
  ['red_slaver', 'fungi_beast'],
  ['shield_gremlin', 'shield_gremlin'],
  ['arcane_scholar'],
  ['black_butcher'],
  ['arcane_scholar', 'shield_gremlin'],
  ['black_butcher', 'arcane_scholar'],
  ['curse_priest'],
  ['mech_scout'],
  ['curse_priest', 'shield_gremlin'],
  ['mech_scout', 'arcane_scholar'],
  ['vampiric_bat'],
  ['vampiric_bat', 'blue_slaver'],
  ['vampiric_bat', 'curse_priest'],
  // 10주차
  ['chain_jailer'],
  ['chain_jailer', 'shield_gremlin'],
  ['mimic_chest'],
  ['mimic_chest', 'curse_priest'],
];

export const CH2_ELITE_ENCOUNTERS: string[][] = [
  ['iron_warden'],
  ['taskmaster'],
  ['book_of_stabbing'],
  ['taskmaster', 'shield_gremlin'],
  ['heavy_armored'],
  ['heavy_armored', 'arcane_scholar'],
  ['dimension_sorcerer'],
  ['slime_lord'],
];

export const CH2_BOSS_ENCOUNTERS: string[][] = [['the_collector'], ['karnak_runemaster'], ['sirocco_phantom'], ['mirror_queen'], ['clockwork_warden']];

// 2챕터 갈림길 (run/regions.ts) — 고른 지역이 있으면 위 세 표 대신 이 표를 쓴다. 예전 적은 어울리는 쪽에 나눠 두었다.
export const REGION_ENCOUNTERS: Record<RegionId, { normal: string[][]; elite: string[][]; boss: string[][] }> = {
  foundry: {
    normal: [
      ['blue_slaver'],
      ['blue_slaver', 'shield_gremlin'],
      ['red_slaver'],
      ['red_slaver', 'fungi_beast'],
      ['shield_gremlin', 'shield_gremlin'],
      ['black_butcher'],
      ['mech_scout'],
      ['mech_scout', 'shield_gremlin'],
      ['chain_jailer'],
      ['chain_jailer', 'shield_gremlin'],
      ['smelter'],
      ['smelter', 'shield_gremlin'],
      ['smelter', 'mech_scout'],
      ['tunnel_borer'],
      ['tunnel_borer', 'blue_slaver'],
      ['tunnel_borer', 'tunnel_borer'],
    ],
    elite: [['iron_warden'], ['taskmaster'], ['taskmaster', 'shield_gremlin'], ['heavy_armored'], ['press_golem']],
    boss: [['the_collector'], ['clockwork_warden'], ['furnace_lord']],
  },
  archive: {
    normal: [
      ['bone_archer'],
      ['arcane_scholar'],
      ['arcane_scholar', 'curse_priest'],
      ['curse_priest'],
      ['vampiric_bat'],
      ['vampiric_bat', 'curse_priest'],
      ['mimic_chest'],
      ['mimic_chest', 'curse_priest'],
      ['ink_tendril'],
      ['ink_tendril', 'arcane_scholar'],
      ['ink_tendril', 'candle_scribe'],
      ['candle_scribe', 'bone_archer'],
      ['candle_scribe', 'vampiric_bat'],
    ],
    elite: [['book_of_stabbing'], ['dimension_sorcerer'], ['slime_lord'], ['sealed_librarian']],
    boss: [['karnak_runemaster'], ['sirocco_phantom'], ['mirror_queen']],
  },
};

// Chapter 3
export const CH3_NORMAL_ENCOUNTERS: string[][] = [
  ['soul_leech'],
  ['soul_leech', 'looter'],
  ['looter'],
  ['dark_slime'],
  ['centurion'],
  ['looter', 'dark_slime'],
  ['centurion', 'shield_gremlin'],
  ['dark_knight'],
  ['corrupted_beast'],
  ['dark_knight', 'corrupted_beast'],
  ['dark_knight', 'dark_slime'],
  ['corrupted_beast', 'looter'],
  ['exorcist_hunter'],
  ['exorcist_hunter', 'corrupted_beast'],
  ['mirror_knight'],
  ['mirror_knight', 'dark_slime'],
  // 10주차
  ['hex_doll', 'dark_knight'],
  ['hex_doll', 'looter'],
  ['shade_assassin'],
  ['shade_assassin', 'dark_slime'],
];

export const CH3_ELITE_ENCOUNTERS: string[][] = [
  ['writhing_mass'],
  ['book_of_stabbing', 'taskmaster'],
  ['dragonling'],
  ['dragonling', 'corrupted_beast'],
  ['titan_golem'],
  ['blood_moon_hunter'],
];

export const CH3_BOSS_ENCOUNTERS: string[][] = [['void_heart'], ['death_apostle'], ['isaris_overlord'], ['plague_doctor']];

// Chapter 4 (true ending route) — 보스 직전 강화 기회
export const CH4_NORMAL_ENCOUNTERS: string[][] = [
  ['void_echo'],
  ['dimensional_warden'],
  ['whispering_madness'],
  ['entropy_wraith'],
  ['null_sentinel'],
  ['paradox_shade'],
  ['void_echo', 'whispering_madness'],
  ['dimensional_warden', 'void_echo'],
  ['entropy_wraith', 'paradox_shade'],
  ['null_sentinel', 'entropy_wraith'],
  // 2026-12-30 새 적 셋
  ['memory_eater'],
  ['memory_eater', 'void_echo'],
  ['gravity_shard', 'paradox_shade'],
  ['gravity_shard', 'gravity_shard'],
  ['inverted_pilgrim'],
  ['inverted_pilgrim', 'whispering_madness'],
];

export const CH4_ELITE_ENCOUNTERS: string[][] = [
  ['rift_titan'],
  ['dimensional_warden', 'whispering_madness'],
  ['rift_titan', 'void_echo'],
  ['null_sentinel', 'paradox_shade'],
  ['rift_titan', 'entropy_wraith'],
  // 2026-12-30 새 엘리트 둘
  ['grave_star_sentry'],
  ['grave_star_sentry', 'gravity_shard'],
  ['nameless_king'],
  ['nameless_king', 'inverted_pilgrim'],
];

export const CH4_BOSS_ENCOUNTERS: string[][] = [
  ['abyss_lord'],
  ['star_devourer'],
  ['time_sovereign'],
  ['void_avatar'],
];

export function pickEncounter(rng: () => number, table: string[][]): string[] {
  return table[Math.floor(rng() * table.length)];
}


/** 조우 표에는 없고 전투 중에 불려 나오는 적 → 부르는 적. 도감 완성에 들어가므로 부르는 적이 표에 있어야 한다. */
export const SUMMONED_BY: Record<string, string> = { slime_spawn: 'slime_lord' };
/** 조우 표에 없이 일반 전투에 끼어드는 적 (run/rules.ts encounterFor) — 도감은 1챕터 일반 적으로 둔다 */
export const SPECIAL_SPAWNS: string[] = ['treasure_goblin', 'powder_keg', 'healing_spring', 'healing_totem', 'war_banner'];

// ── 도감용 색인: 적 id → 등장 챕터 / 종류 ──
export type EnemyKind = 'normal' | 'elite' | 'boss';

export const ENEMY_INDEX: Record<string, { chapter: number; kind: EnemyKind }> = (() => {
  const index: Record<string, { chapter: number; kind: EnemyKind }> = {};
  const tables: { chapter: number; kind: EnemyKind; table: string[][] }[] = [
    { chapter: 1, kind: 'normal', table: EASY_ENCOUNTERS },
    { chapter: 1, kind: 'normal', table: NORMAL_ENCOUNTERS },
    { chapter: 1, kind: 'elite',  table: ELITE_ENCOUNTERS },
    { chapter: 1, kind: 'boss',   table: BOSS_ENCOUNTERS },
    { chapter: 2, kind: 'normal', table: CH2_NORMAL_ENCOUNTERS },
    { chapter: 2, kind: 'elite',  table: CH2_ELITE_ENCOUNTERS },
    { chapter: 2, kind: 'boss',   table: CH2_BOSS_ENCOUNTERS },
    ...Object.values(REGION_ENCOUNTERS).flatMap((r) => (['normal', 'elite', 'boss'] as const).map((kind) => ({ chapter: 2, kind, table: r[kind] }))),
    { chapter: 3, kind: 'normal', table: CH3_NORMAL_ENCOUNTERS },
    { chapter: 3, kind: 'elite',  table: CH3_ELITE_ENCOUNTERS },
    { chapter: 3, kind: 'boss',   table: CH3_BOSS_ENCOUNTERS },
    { chapter: 4, kind: 'normal', table: CH4_NORMAL_ENCOUNTERS },
    { chapter: 4, kind: 'elite',  table: CH4_ELITE_ENCOUNTERS },
    { chapter: 4, kind: 'boss',   table: CH4_BOSS_ENCOUNTERS },
  ];
  for (const { chapter, kind, table } of tables) {
    for (const ids of table) {
      for (const id of ids) {
        if (!index[id]) index[id] = { chapter, kind };
      }
    }
  }
  // 다른 적이 불러내는 적은 부르는 적의 챕터에 둔다
  for (const [id, parent] of Object.entries(SUMMONED_BY)) {
    if (!index[id] && index[parent]) index[id] = { chapter: index[parent].chapter, kind: 'normal' };
  }
  for (const id of SPECIAL_SPAWNS) index[id] ??= { chapter: 1, kind: 'normal' };
  // 조우 테이블에 없는 적(소환수 등)은 보스 플래그로만 분류
  for (const [id, def] of Object.entries(ENEMY_DEFS)) {
    if (!index[id]) index[id] = { chapter: 0, kind: def.isBoss ? 'boss' : 'normal' };
  }
  return index;
})();

/** 화면용 적 이름 — 현재 언어로. */
export function enemyName(defId: string): string {
  const d = ENEMY_DEFS[defId];
  return d ? t(d.name) : defId;
}
