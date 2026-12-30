// 2챕터 갈림길의 새 적 일곱(제련소 넷·기록고 셋)과 4챕터 새 적 다섯 (2026-12-30).
// 적 정의(enemies.ts ENEMY_DEFS)에 합쳐진다. 언제 나오는지는 release.ts RELEASES, 어디 나오는지는 enemies.ts의 조우 표
// (REGION_*·CH4_*). 숫자를 맞춘 기록은 tools/level-sim.ts 머리 주석 "갈림길·4챕터 새 적".
import type { CombatState, Enemy, EnemyDef, Intent } from '../types';
import { dealDamage, gainBlock } from '../combat/effects';
import { applyStatus } from '../combat/statuses';
import { logLine } from '../combat/log';
import { t } from '../i18n';

const attack = (damage: number, hits = 1): Intent => ({ kind: 'attack', damage, hits, label: `${damage}×${hits}` });
/** 공격 뒤에 상태 하나를 거는 예고 */
const attackWith = (damage: number, extra: string): Intent => ({ kind: 'attack', damage, hits: 1, label: `${damage} + ${extra}` });

function hitPlayer(state: CombatState, self: Enemy): void {
  const it = self.intent;
  if (!it.damage) return;
  for (let h = 0; h < (it.hits ?? 1); h++) dealDamage(state, self, state.player, it.damage, true);
}

/** 상처를 이번 전투의 버린 카드 더미에 (덱에는 남지 않는다) */
function woundToDiscard(state: CombatState, n: number): void {
  for (let i = 0; i < n; i++) state.player.discard.push({ uid: `wound-${state.turn}-${Math.floor(state.rng() * 1e9)}`, defId: 'wound' });
  state.log.push(logLine(() => t(`상처 ${n}장이 버린 카드 더미에 섞였다`)));
}

export const DEEP_ENEMIES: Record<string, EnemyDef> = {
  // ── 녹슨 제련소 — 불과 쇠. 화상과 방어도로 천천히 조인다 ──
  // 쇳물을 끼얹고, 웅크리고, 망치로 친다.
  smelter: {
    id: 'smelter', name: '제련공', hpRange: [52, 58],
    decideIntent(_s, _e, turn) {
      const i = turn % 3;
      if (i === 0) return attackWith(8, '화상 +3');
      if (i === 1) return { kind: 'block', block: 10, label: '방어 10' };
      return attack(15);
    },
    act(state, self) {
      if (self.intent.kind === 'block') { gainBlock(self, 10); return; }
      hitPlayer(state, self);
      if (self.turn % 3 === 0) applyStatus(state.player, 'burn', 3);
    },
  },
  // 땅속에 숨었다가 튀어나온다. 숨은 턴에는 두껍고, 나온 턴에는 아프다.
  tunnel_borer: {
    id: 'tunnel_borer', name: '갱도 벌레', hpRange: [44, 50],
    decideIntent(_s, _e, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'block', block: 16, label: '잠복 (방어 16)' };
      if (i === 1) return attack(17);
      return attack(5, 3);
    },
    act(state, self) {
      if (self.intent.kind === 'block') { gainBlock(self, 16); return; }
      hitPlayer(state, self);
    },
  },
  // 엘리트 — 세 턴마다 내려찍는다. 예열할 때마다 힘이 붙어 다음 압착이 더 아프다.
  press_golem: {
    id: 'press_golem', name: '압착기', hpRange: [138, 148],
    decideIntent(_s, _e, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'buff', label: '예열: 힘 +2, 방어 10' };
      if (i === 1) return attack(8, 2);
      return { kind: 'attack', damage: 24, hits: 1, label: '압착 24' };
    },
    act(state, self) {
      if (self.intent.kind === 'buff') { applyStatus(self, 'strength', 2); gainBlock(self, 10); return; }
      hitPlayer(state, self);
    },
  },
  // 보스 — 화상으로 시간을 재촉한다. 반피가 되면 용광로가 넘친다.
  furnace_lord: {
    id: 'furnace_lord', name: '용광로 군주', hpRange: [266, 278], isBoss: true,
    onHalfHp(state, self) {
      applyStatus(self, 'strength', 5);
      applyStatus(state.player, 'burn', 5);
      return '용광로가 넘쳐흐른다! (힘 +5, 플레이어 화상 +5)';
    },
    decideIntent(_s, _e, turn) {
      if (turn === 0) return { kind: 'debuff', label: '화상 +4' };
      const i = (turn - 1) % 4;
      if (i === 0) return attack(20);
      if (i === 1) return { kind: 'block', label: '방어 18 + 힘 +2' };
      if (i === 2) return attack(7, 3);
      return attackWith(14, '화상 +5');
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') { applyStatus(state.player, 'burn', 4); return; }
      if (it.kind === 'block') { gainBlock(self, 18); applyStatus(self, 'strength', 2); return; }
      hitPlayer(state, self);
      if ((self.turn - 1) % 4 === 3) applyStatus(state.player, 'burn', 5);
    },
  },

  // ── 잠긴 기록고 — 먹물과 저주. 디버프로 손발을 묶는다 ──
  // 먹물로 상처를 새긴다. 오래 끌수록 덱이 더러워진다.
  ink_tendril: {
    id: 'ink_tendril', name: '먹물 덩굴', hpRange: [48, 54],
    decideIntent(_s, _e, turn) {
      const i = turn % 3;
      if (i === 0) return attackWith(7, '약화 +1');
      if (i === 1) return attack(5, 3);
      return { kind: 'debuff', label: '상처 1장' };
    },
    act(state, self) {
      if (self.intent.kind === 'debuff') { woundToDiscard(state, 1); return; }
      hitPlayer(state, self);
      if (self.turn % 3 === 0) applyStatus(state.player, 'weak', 1);
    },
  },
  // 옆에 있는 적까지 힘을 준다. 먼저 끄는 게 낫다.
  candle_scribe: {
    id: 'candle_scribe', name: '촛대 필경사', hpRange: [38, 44],
    decideIntent(_s, _e, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'buff', label: '모든 적 힘 +2' };
      if (i === 1) return attack(11);
      return attackWith(7, '화상 +3');
    },
    act(state, self) {
      if (self.intent.kind === 'buff') { for (const e of state.enemies) if (e.hp > 0) applyStatus(e, 'strength', 2); return; }
      hitPlayer(state, self);
      if (self.turn % 3 === 2) applyStatus(state.player, 'burn', 3);
    },
  },
  // 엘리트 — 입을 막고(약화·쇠약) 책을 덮는다.
  sealed_librarian: {
    id: 'sealed_librarian', name: '봉인된 사서', hpRange: [122, 132],
    decideIntent(_s, _e, turn) {
      const i = turn % 4;
      if (i === 0) return { kind: 'debuff', label: '침묵: 약화 +2, 쇠약 +2' };
      if (i === 1) return attack(20);
      if (i === 2) return attack(7, 3);
      return { kind: 'block', label: '방어 14 + 힘 +3' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') { applyStatus(state.player, 'weak', 2); applyStatus(state.player, 'frail', 2); return; }
      if (it.kind === 'block') { gainBlock(self, 14); applyStatus(self, 'strength', 3); return; }
      hitPlayer(state, self);
    },
  },

  // ── 4챕터: 차원의 문 너머 ──
  // 손패를 뜯어먹고, 먹은 만큼 아문다.
  memory_eater: {
    id: 'memory_eater', name: '기억 포식자', hpRange: [70, 78],
    decideIntent(_s, _e, turn) {
      const i = turn % 3;
      if (i === 0) return attackWith(12, '카드 1장 버림');
      if (i === 1) return attack(8, 2);
      return { kind: 'buff', label: '회복 12, 힘 +2' };
    },
    act(state, self) {
      if (self.intent.kind === 'buff') { self.hp = Math.min(self.maxHp, self.hp + 12); applyStatus(self, 'strength', 2); return; }
      hitPlayer(state, self);
      if (self.turn % 3 === 0 && state.player.hand.length > 0) {
        const [c] = state.player.hand.splice(Math.floor(state.rng() * state.player.hand.length), 1);
        state.player.discard.push(c);
        state.log.push(logLine(() => t('기억 포식자: 카드 1장 강제 버림')));
      }
    },
  },
  // 끌어당겼다가 떨어뜨린다. 세 번째 턴을 보고 막는다.
  gravity_shard: {
    id: 'gravity_shard', name: '중력 파편', hpRange: [62, 70],
    decideIntent(_s, _e, turn) {
      const i = turn % 3;
      if (i === 0) return { kind: 'debuff', label: '쇠약 +2, 방어 12' };
      if (i === 1) return attack(10);
      return { kind: 'attack', damage: 26, hits: 1, label: '낙하 26' };
    },
    act(state, self) {
      if (self.intent.kind === 'debuff') { applyStatus(state.player, 'frail', 2); gainBlock(self, 12); return; }
      hitPlayer(state, self);
    },
  },
  // 거꾸로 기도한다. 기도가 길어질수록 세진다.
  inverted_pilgrim: {
    id: 'inverted_pilgrim', name: '거꾸로 선 순례자', hpRange: [74, 82],
    decideIntent(_s, _e, turn) {
      if (turn === 0) return { kind: 'buff', label: '의식 +1' };
      const i = (turn - 1) % 3;
      if (i === 0) return attack(14);
      if (i === 1) return attack(6, 3);
      return { kind: 'debuff', label: '약화 +2' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') { applyStatus(self, 'ritual', 1); return; }
      if (it.kind === 'debuff') { applyStatus(state.player, 'weak', 2); return; }
      hitPlayer(state, self);
    },
  },
  // 엘리트 — 금속화로 버티며 취약을 걸고 연타한다.
  grave_star_sentry: {
    id: 'grave_star_sentry', name: '별무덤 파수병', hpRange: [158, 170],
    decideIntent(_s, _e, turn) {
      if (turn === 0) return { kind: 'buff', label: '금속화 +6' };
      const i = (turn - 1) % 3;
      if (i === 0) return attack(23);
      if (i === 1) return { kind: 'debuff', label: '취약 +2, 방어 14' };
      return attack(9, 3);
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'buff') { applyStatus(self, 'metallicize', 6); return; }
      if (it.kind === 'debuff') { applyStatus(state.player, 'vulnerable', 2); gainBlock(self, 14); return; }
      hitPlayer(state, self);
    },
  },
  // 엘리트 — 반피가 되면 제 이름을 떠올린다.
  nameless_king: {
    id: 'nameless_king', name: '이름 잃은 왕', hpRange: [172, 184],
    onHalfHp(_s, self) {
      applyStatus(self, 'strength', 4);
      gainBlock(self, 15);
      return '왕이 제 이름을 기억해 냈다! (힘 +4, 방어 15)';
    },
    decideIntent(_s, _e, turn) {
      const i = turn % 4;
      if (i === 0) return attackWith(16, '흡혈');
      if (i === 1) return { kind: 'debuff', label: '상처 2장' };
      if (i === 2) return attack(12, 2);
      return { kind: 'block', label: '방어 16 + 힘 +2' };
    },
    act(state, self) {
      const it = self.intent;
      if (it.kind === 'debuff') { woundToDiscard(state, 2); return; }
      if (it.kind === 'block') { gainBlock(self, 16); applyStatus(self, 'strength', 2); return; }
      const before = state.player.hp;
      hitPlayer(state, self);
      if (self.turn % 4 === 0) self.hp = Math.min(self.maxHp, self.hp + Math.max(0, before - state.player.hp));
    },
  },
};
