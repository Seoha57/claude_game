// ++ 강화의 설명 숫자와 효과 숫자가 같이 오르는지 — 모든 카드를 돌려 본다 (2026-12-09: 31장이 어긋나 있었다.
// 금속화·드론·소멸 방어는 설명 +3에 효과 +1, 조건부 "+15."는 효과만, 혈액 갑옷은 효과만, 저주는 설명만 올랐다).
import { describe, it, expect } from 'vitest';
import { CARD_DEFS, getEffectiveDef } from './cards';
import type { CardInstance } from '../types';

const nums = (s: string) => (s.match(/\d+/g) ?? []).map(Number).reduce((a, b) => a + b, 0);
/** 효과 안의 숫자 합 (조건의 n 같은 비교값은 뺀다) */
const sumDeep = (o: unknown): number =>
  typeof o === 'number' ? o
    : Array.isArray(o) ? o.reduce((a: number, x) => a + sumDeep(x), 0)
    : o && typeof o === 'object' ? Object.entries(o).filter(([k]) => k !== 'n' && k !== 'value').reduce((a, [, v]) => a + sumDeep(v), 0)
    : 0;

// 숫자 합으로는 같아 보이지 않지만 맞는 것: 다단("9 데미지 2회" — 효과는 타마다 올라간다), 발사 횟수(기본 1이 효과에 안 적힘),
// 주사위 배수 표기(빙결 +🎲 → 2 × 🎲), 손으로 쓴 ++ 정의(세공 주사위).
const OK = new Set(['f_hundred_fists', 'm_chain_lightning', 't_yasakani', 't_blade_flurry', 'n_sync_fire', 'b_frost_bet', 'b_loaded_dice']);

describe('++ 강화', () => {
  it('설명에서 오른 숫자만큼 효과도 오른다', () => {
    const bad: string[] = [];
    for (const id of Object.keys(CARD_DEFS)) {
      if (OK.has(id)) continue;
      const one = getEffectiveDef({ uid: 'a', defId: id, upgraded: 1 } as CardInstance);
      const two = getEffectiveDef({ uid: 'a', defId: id, upgraded: 2 } as CardInstance);
      const dd = nums(two.description) - nums(one.description);
      const de = sumDeep(two.effects) - sumDeep(one.effects);
      if (dd !== de) bad.push(`${id}: 설명 +${dd} 효과 +${de} (${two.description})`);
    }
    expect(bad).toEqual([]);
  });

  it('금속화·드론은 설명대로', () => {
    const ed = (id: string) => getEffectiveDef({ uid: 'a', defId: id, upgraded: 2 } as CardInstance);
    expect(ed('metallicize_card').description).toBe('턴 종료 시 방어도 +5.');
    expect(ed('metallicize_card').effects[0]).toMatchObject({ status: 'metallicize', amount: 5 });
    expect(ed('n_micro_drone').effects[0]).toMatchObject({ status: 'drone_basic', amount: 8 });
    expect(ed('n_micro_drone').description).toContain('8 데미지');
    expect(ed('t_heart_piercer').description).toContain('+18.');
  });
});
