// ++ 강화의 설명 숫자와 효과 숫자가 같이 오르는지 — 모든 카드를 돌려 본다 (2026-12-09: 31장이 어긋나 있었다.
// 금속화·드론·소멸 방어는 설명 +3에 효과 +1, 조건부 "+15."는 효과만, 혈액 갑옷은 효과만, 저주는 설명만 올랐다).
import { describe, it, expect } from 'vitest';
import { CARD_DEFS, getEffectiveDef, canUpgrade } from './cards';
import type { CardInstance } from '../types';

// 방패기사 비율 표기: "방어도만큼" = 100%, "방어도의 2배만큼" = 200% — ++ 표에서 %로 바꿔 적는다
const normPct = (s: string) => s.replace(/방어도만큼/g, '방어도의 100%만큼').replace(/방어도의 (\d+)배만큼/g, (_m, n) => `방어도의 ${Number(n) * 100}%만큼`);
const nums = (s: string) => (normPct(s).match(/\d+/g) ?? []).map(Number).reduce((a, b) => a + b, 0);
/** 효과 안의 숫자 합 (조건의 n 같은 비교값은 뺀다) */
const sumDeep = (o: unknown): number =>
  typeof o === 'number' ? o
    : Array.isArray(o) ? o.reduce((a: number, x) => a + sumDeep(x), 0)
    : o && typeof o === 'object' ? Object.entries(o).filter(([k]) => k !== 'n' && k !== 'value').reduce((a, [, v]) => a + sumDeep(v), 0)
    : 0;

// 숫자 합으로는 같아 보이지 않지만 맞는 것: 다단("9 데미지 2회" — 효과는 타마다 올라간다), 발사 횟수(기본 1이 효과에 안 적힘),
// 주사위 배수 표기(빙결 +🎲 → 2 × 🎲), 손으로 쓴 ++ 정의(세공 주사위).
// 음유시인 "화음이면 한 번 더"(고음·합창·종지·대합창)는 설명에 숫자가 한 번만 적히고 효과에는 두 번 들어 있다.
const OK = new Set(['f_hundred_fists', 'f_nen_bullet', 'm_chain_lightning', 't_yasakani', 't_blade_flurry', 'n_sync_fire', 'b_frost_bet', 'b_loaded_dice',
  'r_high_note', 'r_chorus', 'r_cadence', 'r_grand_chorus',
  // 2026-12-11 "2회 더"·"세 번"·"한 번 더" — 같은 숫자가 효과에 여러 번 들어 있다
  'infinite_cut', 'g_airstrike', 'f_flame_kick',
  // 한 번 더 / 문턱이 내려가는 ++ (2026-12-11)
  'm_quasar', 'b_roulette', 'k_judgement',
  // 직업 간 같은 글 정리 (2026-12-11) — 같은 숫자가 효과에 두 번(한 번 더·2회 전체 공격), 드론 발사 횟수
  't_silvermoon', 's_void_explosion', 'n_shrapnel', 'n_drone_fury', 'n_precise']);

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

  it('++는 +와 다르다 (비율·배수·비용만 있는 카드도)', () => {
    // 2026-12-09: 참호·짓누르는 방패 등 방패기사 7장과 흡혈 카드 6장이 ++에서 아무것도 안 바뀌었다
    const key = (d: { cost: number; effects: unknown; description: string }) => JSON.stringify([d.cost, d.effects, d.description]);
    const same: string[] = [];
    for (const id of Object.keys(CARD_DEFS)) {
      const one = { uid: 'a', defId: id, upgraded: 1 } as CardInstance;
      if (!canUpgrade({ uid: 'a', defId: id } as CardInstance) || !canUpgrade(one)) continue;
      if (key(getEffectiveDef(one)) === key(getEffectiveDef({ ...one, upgraded: 2 }))) same.push(id);
    }
    expect(same).toEqual([]);
  });

  it('금속화·드론은 설명대로', () => {
    const ed = (id: string) => getEffectiveDef({ uid: 'a', defId: id, upgraded: 2 } as CardInstance);
    expect(ed('metallicize_card').description).toBe('턴 종료 시 방어도 +5.');
    expect(ed('metallicize_card').effects[0]).toMatchObject({ status: 'metallicize', amount: 5 });
    expect(ed('n_micro_drone').effects[0]).toMatchObject({ status: 'drone_basic', amount: 8 });
    expect(ed('n_micro_drone').description).toContain('8 데미지');
    expect(ed('t_heart_piercer').description).toContain('+18.');
    expect(ed('v_drain').description).toBe('10 흡혈 데미지.');
    expect(ed('v_drain').effects[0]).toMatchObject({ kind: 'lifesteal', amount: 10 });
    expect(ed('k_entrench')).toMatchObject({ name: '참호++', cost: 1 });
    expect(ed('k_crushing_shield').effects[0]).toMatchObject({ percent: 250, consume: true });
    expect(ed('v_blood_shield').cost).toBe(0);
  });
});
