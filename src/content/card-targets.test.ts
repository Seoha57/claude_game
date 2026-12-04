// 적 하나를 때리거나 적 하나에 상태를 거는 카드는 대상을 고르게(target: 'enemy') 해야 한다.
// 장갑 도금·견고한 권격·페인트가 'self'라 고르지 못하고 살아 있는 첫 적에게 갔다 (2026-12-04 테스터 제보).
// 효과 쪽(combat/effects.ts)은 대상이 없으면 첫 적을 쓰므로 오류 없이 조용히 틀린다 — 여기서 잡는다.
import { describe, it, expect } from 'vitest';
import { CARD_DEFS, getEffectiveDef } from './cards';
import type { Effect } from '../types';

/** effects.ts에서 targetEnemy를 쓰는 효과 — 새 단일 대상 효과를 만들면 여기에 넣는다 */
const SINGLE_TARGET = new Set(['damage', 'apply_enemy', 'damage_per_attack', 'damage_per_card_this_turn', 'damage_dice', 'apply_enemy_dice', 'lifesteal']);

function singleTargetKinds(effects: Effect[] | undefined): string[] {
  const out: string[] = [];
  for (const e of effects ?? []) {
    if (SINGLE_TARGET.has(e.kind)) out.push(e.kind);
    if (e.kind === 'conditional') out.push(...singleTargetKinds(e.then));
  }
  return out;
}

describe('카드 대상', () => {
  it('적 하나에게 하는 효과가 있으면 대상을 고른다 (강화판까지)', () => {
    const wrong: string[] = [];
    for (const id of Object.keys(CARD_DEFS)) {
      for (const upgraded of [0, 1, 2]) {
        const d = getEffectiveDef({ uid: 't', defId: id, upgraded });
        const kinds = singleTargetKinds(d.effects);
        if (kinds.length && d.target !== 'enemy') wrong.push(`${id}${'+'.repeat(upgraded)} (${d.target}: ${kinds.join(',')})`);
      }
    }
    expect([...new Set(wrong)]).toEqual([]);
  });
});
