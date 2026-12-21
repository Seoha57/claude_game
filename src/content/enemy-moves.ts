// 도감 적 상세 (2026-12-21) — 적이 하는 행동을 미리 돌려서 모은다.
// 행동 예고(decideIntent)만 부르고 act는 부르지 않는다: 진짜 런·플레이어를 건드리지 않게.
// 시드 몇 개 × 열 턴, 뒤 절반은 HP 절반 아래(페이즈 뒤)로 놓고 본다. 등반 보정 없는 기본 숫자.
import { ENEMY_DEFS } from './enemies';
import { makeRng } from '../rng';
import type { CombatState, Enemy, Intent, Player } from '../types';

export interface EnemyMove extends Intent {
  /** HP 절반 아래에서만 나온 행동 */
  late?: boolean;
}

function dummyPlayer(): Player {
  return {
    hp: 80, maxHp: 80, block: 0, statuses: {}, energy: 3, maxEnergy: 3, gold: 0,
    deck: [], draw: [], hand: [], discard: [], exhaust: [], relics: [], potions: [],
  } as unknown as Player;
}

const cache = new Map<string, EnemyMove[]>();

export function enemyMoves(id: string): EnemyMove[] {
  const hit = cache.get(id);
  if (hit) return hit;
  const def = ENEMY_DEFS[id];
  if (!def) return [];
  const early = new Map<string, EnemyMove>();
  const late = new Map<string, EnemyMove>();
  const key = (i: Intent) => `${i.kind}|${i.label ?? ''}|${i.damage ?? ''}|${i.hits ?? ''}|${i.block ?? ''}`;
  for (let seed = 1; seed <= 4; seed++) {
    const hp = def.hpRange[1];
    const e: Enemy = { uid: 'codex', defId: id, hp, maxHp: hp, block: 0, statuses: {}, intent: { kind: 'unknown' }, turn: 0 };
    const state: CombatState = { player: dummyPlayer(), enemies: [e], turn: 0, phase: 'player', log: [], rng: makeRng(seed * 7919 + id.length), flags: {} } as unknown as CombatState;
    for (let turn = 0; turn < 10; turn++) {
      if (turn === 5) { e.hp = Math.floor(hp * 0.4); if (def.onHalfHp) e.phaseTriggered = true; }
      e.turn = turn;
      state.turn = turn;
      let intent: Intent;
      try { intent = def.decideIntent(state, e, turn); } catch { break; }
      if (intent.kind === 'unknown' && !intent.label) continue;
      const k = key(intent);
      if (turn < 5) early.set(k, { ...intent });
      else if (!early.has(k)) late.set(k, { ...intent, late: true });
    }
  }
  const out = [...early.values(), ...late.values()].slice(0, 10);
  cache.set(id, out);
  return out;
}
