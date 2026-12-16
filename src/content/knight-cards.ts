import type { CardDef, CardInstance } from '../types';
import { applyPlusPlus } from './plusplus';

// 방패기사 (2026-12-08, 9주차 업데이트) — 방어도를 쌓아 두고 그 방어도로 친다.
// 정체성은 시그니처 유물 탑 방패의 견고(턴이 넘어가도 방어도 50%가 남음, 최대 75%)와
// "방어도만큼 데미지" 카드들이다. 방어도를 소모하는 큰 한 방(짓누르는 방패·심판의 일격)은
// 막을지 칠지를 매 턴 고르게 만든다. 수치는 tools/level-sim.ts로 맞춘다.
export const KNIGHT_CARD_DEFS: Record<string, CardDef> = {
  // ── Starter ──
  k_strike: {
    id: 'k_strike', name: '검 내려치기', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy',
    description: '6 데미지.',
    effects: [{ kind: 'damage', amount: 6 }],
  },
  k_guard: {
    id: 'k_guard', name: '방패 들기', type: 'skill', rarity: 'starter', cost: 1, target: 'self',
    description: '방어도 +5.',
    effects: [{ kind: 'block', amount: 5 }],
  },
  k_shield_bash: {
    id: 'k_shield_bash', name: '방패 강타', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy',
    description: '방어도 +3. 방어도만큼 데미지.',
    effects: [{ kind: 'block', amount: 3 }, { kind: 'damage_from_block', percent: 100 }],
  },

  // ── Common ──
  k_shield_wall: {
    id: 'k_shield_wall', name: '방패벽', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    description: '방어도 +6. 방어도가 15 이상이면 방어도 +5.',
    effects: [{ kind: 'block', amount: 6 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'block', amount: 5 }] }],
  },
  // 2026-12-10 검사 카드와 겹치던 다섯 장을 바꿨다 (반격 베기·버티기·무거운 휘두르기·요새화·기사의 긍지).
  // 전에는 십자 베기·월광 방어·강타·철벽의 검·검의 정수와 숫자만 다른 같은 카드였다. 방어도를 쌓아 두면 강해지는 쪽으로.
  // 첫 안(반격 5+가시2·버티기 문턱 12·휘두르기 8+50%·요새화 1코 25%·긍지 방어 6+문턱 15)은 knight 2000판, 시드 8800000에서
  //   A0 52.8→58.2%, A5 32.4→37.3%, A10 9.3→11.5% — 너무 셌다(1위). 문턱 20·요새화 2코 20%·휘두르기 6·긍지 방어 4로 낮췄다.
  // 검증(처음 보는 시드 8900000, 바꾸기 전과 나란히): A0 53.7→53.6%, A5 31.1→30.7%, A10 9.7→8.9% (열두 직업 평균 54.4·33.4·9.9).
  k_counter_slash: {
    id: 'k_counter_slash', name: '반격 베기', type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    description: '6 데미지. 방어도가 15 이상이면 가시 +3.',
    effects: [{ kind: 'damage', amount: 6 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'apply_self', status: 'thorns', amount: 3 }] }],
  },
  k_rampart_slam: {
    id: 'k_rampart_slam', name: '성벽 찍기', type: 'attack', rarity: 'common', cost: 1, target: 'all_enemies',
    description: '모든 적에게 방어도의 65%만큼 데미지.',
    effects: [{ kind: 'damage_all_from_block', percent: 65 }],
  },
  k_brace: {
    id: 'k_brace', name: '버티기', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    description: '방어도 +5. 방어도가 20 이상이면 2장 드로우.',
    effects: [
      { kind: 'block', amount: 5 },
      { kind: 'conditional', condition: { kind: 'block_at_least', n: 20 }, then: [{ kind: 'draw', amount: 2 }] },
    ],
  },
  k_pommel: {
    id: 'k_pommel', name: '자루 치기', type: 'attack', rarity: 'common', cost: 0, target: 'enemy',
    description: '4 데미지. 약화 +1.',
    effects: [{ kind: 'damage', amount: 4 }, { kind: 'apply_enemy', status: 'weak', amount: 1 }],
  },
  k_spiked_guard: {
    id: 'k_spiked_guard', name: '가시 방패', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    description: '방어도 +6. 방어도가 15 이상이면 가시 +3.',
    effects: [{ kind: 'block', amount: 6 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'apply_self', status: 'thorns', amount: 3 }] }],
  },
  k_spear_thrust: {
    id: 'k_spear_thrust', name: '창 찌르기', type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    description: '9 데미지.',
    effects: [{ kind: 'damage', amount: 9 }],
  },
  k_shield_toss: {
    id: 'k_shield_toss', name: '방패 던지기', type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    description: '방어도의 65%만큼 데미지. 취약 +1.',
    effects: [{ kind: 'damage_from_block', percent: 65 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 1 }],
  },
  k_rally: {
    id: 'k_rally', name: '집결', type: 'skill', rarity: 'common', cost: 1, target: 'self',
    description: '방어도 +6. 직전이 공격이면 가시 +3.',
    effects: [{ kind: 'block', amount: 6 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_self', status: 'thorns', amount: 3 }] }],
  },
  k_heavy_swing: {
    id: 'k_heavy_swing', name: '무거운 휘두르기', type: 'attack', rarity: 'common', cost: 2, target: 'enemy',
    description: '방어도 +6. 6 데미지. 방어도의 50%만큼 데미지.',
    effects: [{ kind: 'block', amount: 6 }, { kind: 'damage', amount: 6 }, { kind: 'damage_from_block', percent: 50 }],
  },
  k_parry: {
    id: 'k_parry', name: '받아넘기기', type: 'skill', rarity: 'common', cost: 0, target: 'self',
    description: '방어도 +3. 1장 드로우.',
    effects: [{ kind: 'block', amount: 3 }, { kind: 'draw', amount: 1 }],
  },
  k_banner_cut: {
    id: 'k_banner_cut', name: '깃발 베기', type: 'attack', rarity: 'common', cost: 1, target: 'all_enemies',
    description: '모든 적에게 5 데미지. 방어도 +3.',
    effects: [{ kind: 'damage_all', amount: 5 }, { kind: 'block', amount: 3 }],
  },

  // ── Uncommon ──
  k_entrench: {
    id: 'k_entrench', name: '참호', type: 'skill', rarity: 'uncommon', cost: 2, target: 'self',
    description: '방어도를 2배로.',
    effects: [{ kind: 'block_multiply', factor: 2 }],
  },
  k_bulwark: {
    id: 'k_bulwark', name: '굳건한 방벽', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    description: '견고 +25.',
    effects: [{ kind: 'apply_self', status: 'bulwark', amount: 25 }],
  },
  k_fortify: {
    id: 'k_fortify', name: '요새화', type: 'skill', rarity: 'uncommon', cost: 2, target: 'self',
    description: '방어도의 20%만큼 금속화. 소멸.',
    effects: [{ kind: 'apply_self_from_block', status: 'metallicize', percent: 20 }],
    exhaust: true,
  },
  k_crushing_shield: {
    id: 'k_crushing_shield', name: '짓누르는 방패', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy',
    description: '방어도의 2배만큼 데미지. 방어도를 모두 잃는다.',
    effects: [{ kind: 'damage_from_block', percent: 200, consume: true }],
  },
  k_retaliate: {
    id: 'k_retaliate', name: '보복의 맹세', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    description: '가시 +3.',
    effects: [{ kind: 'apply_self', status: 'thorns', amount: 3 }],
  },
  k_oath: {
    id: 'k_oath', name: '기사의 서약', type: 'power', rarity: 'uncommon', cost: 1, target: 'self',
    description: '민첩 +2.',
    effects: [{ kind: 'apply_self', status: 'dexterity', amount: 2 }],
  },
  k_shield_rush: {
    id: 'k_shield_rush', name: '방패 돌격', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy',
    description: '방어도 +6. 방어도의 50%만큼 데미지.',
    effects: [{ kind: 'block', amount: 6 }, { kind: 'damage_from_block', percent: 50 }],
  },
  k_hold_line: {
    id: 'k_hold_line', name: '전열 사수', type: 'skill', rarity: 'uncommon', cost: 2, target: 'self',
    description: '방어도 +14. 모든 적에게 약화 +1.',
    effects: [{ kind: 'block', amount: 14 }, { kind: 'apply_all', status: 'weak', amount: 1 }],
  },
  k_lance_charge: {
    id: 'k_lance_charge', name: '창 돌격', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy',
    description: '16 데미지. 방어도가 15 이상이면 에너지 +1.',
    effects: [{ kind: 'damage', amount: 16 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'energy', amount: 1 }] }],
  },
  k_steadfast: {
    id: 'k_steadfast', name: '굳건함', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self',
    description: '방어도 +8. 방어도가 20 이상이면 금속화 +2.',
    effects: [{ kind: 'block', amount: 8 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 20 }, then: [{ kind: 'apply_self', status: 'metallicize', amount: 2 }] }],
  },
  k_vengeful_blow: {
    id: 'k_vengeful_blow', name: '앙갚음', type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy',
    description: '8 데미지. 방어도가 15 이상이면 +8 데미지.',
    effects: [
      { kind: 'damage', amount: 8 },
      { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'damage', amount: 8 }] },
    ],
  },
  k_whirl_shield: {
    id: 'k_whirl_shield', name: '방패 회전', type: 'attack', rarity: 'uncommon', cost: 2, target: 'all_enemies',
    description: '모든 적에게 방어도만큼 데미지.',
    effects: [{ kind: 'damage_all_from_block', percent: 100 }],
  },
  k_second_wind: {
    id: 'k_second_wind', name: '숨 고르기', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self', exhaust: true,
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 방어도 +5. 2장 드로우.)
    description: '재생 +3. 2장 드로우. 소멸.',
    effects: [{ kind: 'apply_self', status: 'regen', amount: 3 }, { kind: 'draw', amount: 2 }],
  },
  k_iron_resolve: {
    id: 'k_iron_resolve', name: '기사의 긍지', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self',
    description: '방어도 +4. 방어도가 20 이상이면 힘 +2.',
    effects: [
      { kind: 'block', amount: 4 },
      { kind: 'conditional', condition: { kind: 'block_at_least', n: 20 }, then: [{ kind: 'apply_self', status: 'strength', amount: 2 }] },
    ],
  },
  // 11주차 (2026-12-09) — 방어도를 쌓아 두면(견고) 공짜가 된다. 짓누르는 방패·심판의 일격으로 다 쓸지, 들고 있을지.
  k_immovable: {
    id: 'k_immovable', name: '부동의 자세', type: 'skill', rarity: 'uncommon', cost: 1, target: 'self',
    description: '방어도 +7. 방어도가 20 이상이면 에너지 +1.',
    effects: [
      { kind: 'block', amount: 7 },
      { kind: 'conditional', condition: { kind: 'block_at_least', n: 20 }, then: [{ kind: 'energy', amount: 1 }] },
    ],
  },

  // ── Rare ──
  k_radiant_aegis: {
    id: 'k_radiant_aegis', name: '빛나는 방패', type: 'power', rarity: 'rare', cost: 2, target: 'self',
    description: '턴 종료 시 방어도의 30%만큼 모든 적에게 데미지.',
    effects: [{ kind: 'apply_self', status: 'radiant_shield', amount: 30 }],
  },
  // 2026-12-08 2코→1코: 사용자 테스트에서 "코스트가 모자라다"(++이 9 데미지라 가장 센데 2코라 늦게 켜짐).
  // knight 2000판, 시드 8100000: A0 54.4→56.0%, A5 32.9→33.6%, A10 8.6→9.3%.
  k_counter_stance: {
    id: 'k_counter_stance', name: '반격 태세', type: 'power', rarity: 'rare', cost: 1, target: 'self',
    description: '방어도를 얻는 카드를 낼 때마다 무작위 적에게 4 데미지.',
    effects: [{ kind: 'apply_self', status: 'counter_stance', amount: 4 }],
  },
  k_impenetrable: {
    id: 'k_impenetrable', name: '난공불락', type: 'skill', rarity: 'rare', cost: 2, target: 'self',
    description: '방어도 +30. 소멸.',
    effects: [{ kind: 'block', amount: 30 }],
    exhaust: true,
  },
  k_judgement: {
    id: 'k_judgement', name: '심판의 일격', type: 'attack', rarity: 'rare', cost: 2, target: 'enemy',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 방어도의 3배만큼 데미지. 방어도를 모두 잃는다.)
    description: '방어도만큼 데미지. 방어도가 15 이상이면 한 번 더.',
    effects: [{ kind: 'damage_from_block', percent: 100 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'damage_from_block', percent: 100 }] }],
  },
  k_bastion: {
    id: 'k_bastion', name: '철옹성', type: 'power', rarity: 'rare', cost: 2, target: 'self',
    description: '견고 +25. 금속화 +3.',
    effects: [{ kind: 'apply_self', status: 'bulwark', amount: 25 }, { kind: 'apply_self', status: 'metallicize', amount: 3 }],
  },
  k_holy_lance: {
    id: 'k_holy_lance', name: '성스러운 창', type: 'attack', rarity: 'rare', cost: 2, target: 'enemy',
    description: '22 데미지. 방어도 +10.',
    effects: [{ kind: 'damage', amount: 22 }, { kind: 'block', amount: 10 }],
  },
  k_valor: {
    id: 'k_valor', name: '용맹', type: 'skill', rarity: 'rare', cost: 1, target: 'self',
    description: '에너지 +2. 방어도 +6. 소멸.',
    effects: [{ kind: 'energy', amount: 2 }, { kind: 'block', amount: 6 }],
    exhaust: true,
  },
  // 11주차 (2026-12-09) — 짓누르는 방패와 같은 2배지만 방어도를 잃지 않는다. 대신 1코 비싸고, 모든 적 약화로 다음 공격도 막는다.
  k_gatebreaker: {
    id: 'k_gatebreaker', name: '성문 부수기', type: 'attack', rarity: 'rare', cost: 3, target: 'enemy',
    description: '방어도의 2배만큼 데미지. 모든 적에게 약화 +2.',
    effects: [{ kind: 'damage_from_block', percent: 200 }, { kind: 'apply_all', status: 'weak', amount: 2 }],
  },
};

const KNIGHT_UPGRADE_MAP: Record<string, Partial<CardDef>> = {
  k_strike:          { name: '검 내려치기+', description: '9 데미지.', effects: [{ kind: 'damage', amount: 9 }] },
  k_guard:           { name: '방패 들기+', description: '방어도 +8.', effects: [{ kind: 'block', amount: 8 }] },
  k_shield_bash:     { name: '방패 강타+', description: '방어도 +6. 방어도만큼 데미지.', effects: [{ kind: 'block', amount: 6 }, { kind: 'damage_from_block', percent: 100 }] },
  k_shield_wall:     { name: '방패벽+', description: '방어도 +8. 방어도가 15 이상이면 방어도 +6.', effects: [{ kind: 'block', amount: 8 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'block', amount: 6 }] }] },
  k_counter_slash:   { name: '반격 베기+', description: '8 데미지. 방어도가 15 이상이면 가시 +4.', effects: [{ kind: 'damage', amount: 8 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'apply_self', status: 'thorns', amount: 4 }] }] },
  k_rampart_slam:    { name: '성벽 찍기+', description: '모든 적에게 방어도의 85%만큼 데미지.', effects: [{ kind: 'damage_all_from_block', percent: 85 }] },
  k_brace:           { name: '버티기+', description: '방어도 +8. 방어도가 20 이상이면 2장 드로우.', effects: [{ kind: 'block', amount: 8 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 20 }, then: [{ kind: 'draw', amount: 2 }] }] },
  k_pommel:          { name: '자루 치기+', description: '6 데미지. 약화 +2.', effects: [{ kind: 'damage', amount: 6 }, { kind: 'apply_enemy', status: 'weak', amount: 2 }] },
  k_spiked_guard:    { name: '가시 방패+', description: '방어도 +8. 방어도가 15 이상이면 가시 +4.', effects: [{ kind: 'block', amount: 8 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'apply_self', status: 'thorns', amount: 4 }] }] },
  k_spear_thrust:    { name: '창 찌르기+', description: '12 데미지.', effects: [{ kind: 'damage', amount: 12 }] },
  k_shield_toss:     { name: '방패 던지기+', description: '방어도의 85%만큼 데미지. 취약 +2.', effects: [{ kind: 'damage_from_block', percent: 85 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 2 }] },
  k_rally:           { name: '집결+', description: '방어도 +9. 직전이 공격이면 가시 +4.', effects: [{ kind: 'block', amount: 9 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_self', status: 'thorns', amount: 4 }] }] },
  k_heavy_swing:     { name: '무거운 휘두르기+', description: '방어도 +8. 9 데미지. 방어도의 50%만큼 데미지.', effects: [{ kind: 'block', amount: 8 }, { kind: 'damage', amount: 9 }, { kind: 'damage_from_block', percent: 50 }] },
  k_parry:           { name: '받아넘기기+', description: '방어도 +5. 1장 드로우.', effects: [{ kind: 'block', amount: 5 }, { kind: 'draw', amount: 1 }] },
  k_banner_cut:      { name: '깃발 베기+', description: '모든 적에게 7 데미지. 방어도 +5.', effects: [{ kind: 'damage_all', amount: 7 }, { kind: 'block', amount: 5 }] },
  k_entrench:        { name: '참호+', cost: 1 },
  k_bulwark:         { name: '굳건한 방벽+', cost: 0 },
  k_fortify:         { name: '요새화+', description: '방어도의 30%만큼 금속화. 소멸.', effects: [{ kind: 'apply_self_from_block', status: 'metallicize', percent: 30 }] },
  k_crushing_shield: { name: '짓누르는 방패+', cost: 1 },
  k_retaliate:       { name: '보복의 맹세+', description: '가시 +5.', effects: [{ kind: 'apply_self', status: 'thorns', amount: 5 }] },
  k_oath:            { name: '기사의 서약+', description: '민첩 +3.', effects: [{ kind: 'apply_self', status: 'dexterity', amount: 3 }] },
  k_shield_rush:     { name: '방패 돌격+', description: '방어도 +9. 방어도의 50%만큼 데미지.', effects: [{ kind: 'block', amount: 9 }, { kind: 'damage_from_block', percent: 50 }] },
  k_hold_line:       { name: '전열 사수+', description: '방어도 +18. 모든 적에게 약화 +2.', effects: [{ kind: 'block', amount: 18 }, { kind: 'apply_all', status: 'weak', amount: 2 }] },
  k_lance_charge:    { name: '창 돌격+', description: '20 데미지. 방어도가 15 이상이면 에너지 +1.', effects: [{ kind: 'damage', amount: 20 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'energy', amount: 1 }] }] },
  k_steadfast:       { name: '굳건함+', description: '방어도 +11. 방어도가 20 이상이면 금속화 +3.', effects: [{ kind: 'block', amount: 11 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 20 }, then: [{ kind: 'apply_self', status: 'metallicize', amount: 3 }] }] },
  k_vengeful_blow:   { name: '앙갚음+', description: '10 데미지. 방어도가 15 이상이면 +10 데미지.', effects: [{ kind: 'damage', amount: 10 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'damage', amount: 10 }] }] },
  k_whirl_shield:    { name: '방패 회전+', cost: 1 },
  k_second_wind: { name: '숨 고르기+', description: '재생 +4. 2장 드로우. 소멸.', effects: [{ kind: 'apply_self', status: 'regen', amount: 4 }, { kind: 'draw', amount: 2 }] },
  k_iron_resolve:    { name: '기사의 긍지+', description: '방어도 +7. 방어도가 20 이상이면 힘 +3.', effects: [{ kind: 'block', amount: 7 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 20 }, then: [{ kind: 'apply_self', status: 'strength', amount: 3 }] }] },
  k_radiant_aegis:   { name: '빛나는 방패+', description: '턴 종료 시 방어도의 45%만큼 모든 적에게 데미지.', effects: [{ kind: 'apply_self', status: 'radiant_shield', amount: 45 }] },
  k_counter_stance:  { name: '반격 태세+', description: '방어도를 얻는 카드를 낼 때마다 무작위 적에게 6 데미지.', effects: [{ kind: 'apply_self', status: 'counter_stance', amount: 6 }] },
  k_impenetrable:    { name: '난공불락+', description: '방어도 +40. 소멸.', effects: [{ kind: 'block', amount: 40 }] },
  k_judgement: { name: '심판의 일격+', description: '방어도만큼 데미지. 방어도가 12 이상이면 한 번 더.', effects: [{ kind: 'damage_from_block', percent: 100 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 12 }, then: [{ kind: 'damage_from_block', percent: 100 }] }] },
  k_bastion:         { name: '철옹성+', cost: 1 },
  k_holy_lance:      { name: '성스러운 창+', description: '28 데미지. 방어도 +12.', effects: [{ kind: 'damage', amount: 28 }, { kind: 'block', amount: 12 }] },
  k_valor:           { name: '용맹+', description: '에너지 +2. 방어도 +10. 소멸.', effects: [{ kind: 'energy', amount: 2 }, { kind: 'block', amount: 10 }] },
  k_immovable:       { name: '부동의 자세+', description: '방어도 +10. 방어도가 20 이상이면 에너지 +1.', effects: [{ kind: 'block', amount: 10 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 20 }, then: [{ kind: 'energy', amount: 1 }] }] },
  k_gatebreaker:     { name: '성문 부수기+', cost: 2 },
};

// ++ 표 — 비율·배수·비용만 있는 카드는 일괄 ++가 올릴 숫자가 없어 +와 똑같았다 (2026-12-09).
// 비율은 25%p씩(빛나는 방패는 매 턴이라 10%p). 참호는 2배 앞에 방어도를 얹어 실제로는 +10.
// 굳건한 방벽은 탑 방패(견고 50)와 합치면 이미 상한(75)이라 견고 대신 방어도를 준다.
const KNIGHT_PLUSPLUS_MAP: Record<string, Partial<CardDef>> = {
  // 에너지를 일괄로 +1 올리면 2코스트에 에너지 +2 — 공짜 23 데미지가 된다 (2026-12-16)
  k_lance_charge:    { description: '24 데미지. 방어도가 15 이상이면 에너지 +1.', effects: [{ kind: 'damage', amount: 24 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'energy', amount: 1 }] }] },
  k_rampart_slam:    { description: '모든 적에게 방어도만큼 데미지.', effects: [{ kind: 'damage_all_from_block', percent: 100 }] },
  k_entrench:        { description: '방어도 +5. 방어도를 2배로.', effects: [{ kind: 'block', amount: 5 }, { kind: 'block_multiply', factor: 2 }] },
  k_bulwark:         { description: '견고 +25. 방어도 +6.', effects: [{ kind: 'apply_self', status: 'bulwark', amount: 25 }, { kind: 'block', amount: 6 }] },
  k_crushing_shield: { description: '방어도의 250%만큼 데미지. 방어도를 모두 잃는다.', effects: [{ kind: 'damage_from_block', percent: 250, consume: true }] },
  k_whirl_shield:    { description: '모든 적에게 방어도의 125%만큼 데미지.', effects: [{ kind: 'damage_all_from_block', percent: 125 }] },
  k_radiant_aegis:   { description: '턴 종료 시 방어도의 55%만큼 모든 적에게 데미지.', effects: [{ kind: 'apply_self', status: 'radiant_shield', amount: 55 }] },
  k_fortify:         { description: '방어도의 40%만큼 금속화. 소멸.', effects: [{ kind: 'apply_self_from_block', status: 'metallicize', percent: 40 }] },
  // 조건(방어도 N 이상)이 붙은 카드는 일괄 ++가 문턱 숫자까지 올릴 수 있어 직접 적는다.
  k_brace:           { description: '방어도 +11. 방어도가 20 이상이면 2장 드로우.', effects: [{ kind: 'block', amount: 11 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 20 }, then: [{ kind: 'draw', amount: 2 }] }] },
  k_iron_resolve:    { description: '방어도 +10. 방어도가 20 이상이면 힘 +4.', effects: [{ kind: 'block', amount: 10 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 20 }, then: [{ kind: 'apply_self', status: 'strength', amount: 4 }] }] },
  k_heavy_swing:     { description: '방어도 +11. 12 데미지. 방어도의 50%만큼 데미지.', effects: [{ kind: 'block', amount: 11 }, { kind: 'damage', amount: 12 }, { kind: 'damage_from_block', percent: 50 }] },
  k_judgement: { cost: 1, description: '방어도만큼 데미지. 방어도가 12 이상이면 한 번 더.', effects: [{ kind: 'damage_from_block', percent: 100 }, { kind: 'conditional', condition: { kind: 'block_at_least', n: 12 }, then: [{ kind: 'damage_from_block', percent: 100 }] }] },
};

export function knightGetEffectiveDef(card: CardInstance): CardDef {
  const base = KNIGHT_CARD_DEFS[card.defId];
  if (!base) return { id: card.defId, name: '???', type: 'skill', rarity: 'common', cost: 0, target: 'none', description: '삭제된 카드', effects: [] };
  if (!card.upgraded) return base;
  const up = KNIGHT_UPGRADE_MAP[card.defId];
  const plusDef = up ? { ...base, ...up } : base;
  if ((card.upgraded ?? 0) >= 2) return applyPlusPlus(plusDef, KNIGHT_PLUSPLUS_MAP[card.defId]);
  return plusDef;
}

export function canUpgradeKnight(card: CardInstance): boolean {
  return (card.upgraded ?? 0) < 2 && card.defId in KNIGHT_UPGRADE_MAP;
}

const KNIGHT_CARD_LIST = Object.values(KNIGHT_CARD_DEFS);
export const KNIGHT_COMMON_CARDS   = KNIGHT_CARD_LIST.filter((c) => c.rarity === 'common');
export const KNIGHT_UNCOMMON_CARDS = KNIGHT_CARD_LIST.filter((c) => c.rarity === 'uncommon');
export const KNIGHT_RARE_CARDS     = KNIGHT_CARD_LIST.filter((c) => c.rarity === 'rare');
