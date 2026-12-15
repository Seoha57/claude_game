import type { CardDef, CardInstance } from '../types';

export const FIGHTER_CARD_DEFS: Record<string, CardDef> = {
  // ── Starter ──
  f_quick_kick: {
    id: 'f_quick_kick',
    name: '속공각',
    type: 'attack',
    rarity: 'starter',
    cost: 1,
    target: 'enemy',
    description: '7 데미지.',
    effects: [{ kind: 'damage', amount: 7 }],
  },
  f_nen_guard: {
    id: 'f_nen_guard',
    name: '강철 방어',
    type: 'skill',
    rarity: 'starter',
    cost: 1,
    target: 'self',
    description: '방어도 +8.',
    effects: [{ kind: 'block', amount: 8 }],
  },

  // ── Common (includes starter-special) ──
  f_upper_kick: {
    id: 'f_upper_kick',
    name: '승천각',
    type: 'attack',
    rarity: 'common',
    cost: 2,
    target: 'enemy',
    description: '8 데미지. 취약 +2. 직전이 공격이면 +4 데미지.',
    effects: [{ kind: 'damage', amount: 8 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 2 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 4 }] }],
  },
  f_low_kick: {
    id: 'f_low_kick',
    name: '하단 차기',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '4 데미지 2회. 약화 +1.',
    effects: [{ kind: 'damage', amount: 4, times: 2 }, { kind: 'apply_enemy', status: 'weak', amount: 1 }],
  },
  f_aerial_stomp: {
    id: 'f_aerial_stomp',
    name: '낙하 강타',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'all_enemies',
    description: '모든 적에게 6 데미지. 가시 +2.',
    effects: [{ kind: 'damage_all', amount: 6 }, { kind: 'apply_self', status: 'thorns', amount: 2 }],
  },
  f_dragon_kick: {
    id: 'f_dragon_kick',
    name: '연속 타격',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'all_enemies',
    description: '모든 적에게 5 데미지. 직전이 공격이면 모든 적에게 취약 +1.',
    effects: [{ kind: 'damage_all', amount: 5 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_all', status: 'vulnerable', amount: 1 }] }],
  },
  f_heavy_punch: {
    id: 'f_heavy_punch',
    name: '서릿발',
    type: 'attack',
    rarity: 'common',
    cost: 2,
    target: 'enemy',
    description: '11 데미지. 빙결 +1.',
    effects: [
      { kind: 'damage', amount: 11 },
      { kind: 'apply_enemy', status: 'freeze', amount: 1 },
    ],
  },
  f_combo: {
    id: 'f_combo',
    name: '강렬한 주먹',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '7 데미지. 1장 드로우. 직전이 방어카드면 방어도 +5.',
    effects: [
      { kind: 'damage', amount: 7 },
      { kind: 'draw', amount: 1 },
      { kind: 'conditional', condition: { kind: 'after_type', type: 'skill' }, then: [{ kind: 'block', amount: 5 }] },
    ],
  },
  f_nen_bullet: {
    id: 'f_nen_bullet',
    name: '삼연격',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '3 데미지 3회. 직전이 공격이면 +2회 추가.',
    effects: [{ kind: 'damage', amount: 3, times: 3 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 3, times: 2 }] }],
  },
  f_iron_body: {
    id: 'f_iron_body',
    name: '견고한 권격',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'enemy', // 적 하나를 때리거나 약화를 건다 — 예전엔 'self'라 고르지 못하고 첫 적에게 갔다 (2026-12-04)
    description: '5 데미지. 방어도 +5.',
    effects: [
      { kind: 'damage', amount: 5 },
      { kind: 'block', amount: 5 },
    ],
  },
  f_ki_focus: {
    id: 'f_ki_focus',
    name: '낮은 자세',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 힘 +2. 0코 — 언커먼 파워 "힘 +2"보다 좋았다)
    type: 'skill', rarity: 'common', cost: 0, target: 'self',
    description: '방어도 +4. 직전이 공격이면 힘 +1.',
    effects: [{ kind: 'block', amount: 4 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_self', status: 'strength', amount: 1 }] }],
  },
  f_dodge: {
    id: 'f_dodge',
    name: '잔상',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'self',
    description: '방어도 +5. 1장 드로우. 직전이 공격이면 방어도 +4.',
    effects: [{ kind: 'block', amount: 5 }, { kind: 'draw', amount: 1 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'block', amount: 4 }] }],
  },
  f_focus: {
    id: 'f_focus',
    name: '집중 방어',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'self',
    description: '방어도 +6. 가시 +2. 무작위 카드 1장 소멸.',
    effects: [{ kind: 'block', amount: 6 }, { kind: 'apply_self', status: 'thorns', amount: 2 }, { kind: 'exhaust_random_hand' }],
  },

  // ── Uncommon ──
  f_needle_throw: {
    id: 'f_needle_throw',
    name: '독 바르기',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    target: 'enemy',
    description: '5 데미지. 중독 +3. 직전이 공격이면 중독 +3.',
    effects: [{ kind: 'damage', amount: 5 }, { kind: 'apply_enemy', status: 'poison', amount: 3 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_enemy', status: 'poison', amount: 3 }] }],
  },
  f_lion_roar: {
    id: 'f_lion_roar',
    name: '파멸의 일격',
    type: 'attack',
    rarity: 'uncommon',
    cost: 2,
    target: 'enemy',
    description: '12 데미지. 약화 +1. 직전이 공격이면 취약 +2.',
    effects: [{ kind: 'damage', amount: 12 }, { kind: 'apply_enemy', status: 'weak', amount: 1 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_enemy', status: 'vulnerable', amount: 2 }] }],
  },
  f_snap_shot: {
    id: 'f_snap_shot',
    name: '목 풀기',
    type: 'skill',
    rarity: 'uncommon',
    cost: 0,
    target: 'self',
    description: 'HP -3. 에너지 +1. 1장 드로우.',
    effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'energy', amount: 1 }, { kind: 'draw', amount: 1 }],
  },
  f_slide_grab: {
    id: 'f_slide_grab',
    name: '철벽 태세',
    type: 'skill',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '방어도 +7. 직전이 공격이면 방어도 +5.',
    effects: [{ kind: 'block', amount: 7 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'block', amount: 5 }] }],
    ethereal: true,
  },
  f_hadouken: {
    id: 'f_hadouken',
    name: '투기 각성',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '힘 +1. 가시 +2.',
    effects: [{ kind: 'apply_self', status: 'strength', amount: 1 }, { kind: 'apply_self', status: 'thorns', amount: 2 }],
  },
  f_mount: {
    id: 'f_mount',
    name: '활력 순환',
    type: 'skill',
    rarity: 'uncommon',
    cost: 0,
    target: 'self',
    description: '재생 +3. 직전이 공격이면 재생 +2. 소멸.',
    exhaust: true,
    effects: [{ kind: 'apply_self', status: 'regen', amount: 3 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_self', status: 'regen', amount: 2 }] }],
  },
  f_double_open: {
    id: 'f_double_open',
    name: '내공 방벽',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '턴 종료 시 방어도 +2. 가시 +2.',
    effects: [{ kind: 'apply_self', status: 'metallicize', amount: 2 }, { kind: 'apply_self', status: 'thorns', amount: 2 }],
  },
  f_saro_hwanyeol: {
    id: 'f_saro_hwanyeol',
    name: '점화 연타',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    target: 'enemy',
    description: '6 데미지. 직전이 공격이면 +3 데미지. 사용할 때마다 영구 데미지 +2.',
    effects: [{ kind: 'damage', amount: 6 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 3 }] }],
    scaling: { kind: 'on_play', amount: 2 },
  },
  f_red_dragon: {
    id: 'f_red_dragon',
    name: '붉은 불꽃',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '카드 소멸 시 방어도 +3.',
    effects: [{ kind: 'apply_self', status: 'on_exhaust_block', amount: 3 }],
  },

  // ── Rare (1차 각성기) ──
  f_golden_thunder: {
    id: 'f_golden_thunder',
    name: '천둥의 수호자',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 32 데미지. 취약 +2. 3코)
    type: 'attack', rarity: 'rare', cost: 2, target: 'enemy',
    description: '18 데미지. 취약 +2. 이번 턴 3번째 이상 카드면 18 데미지 더.',
    effects: [{ kind: 'damage', amount: 18 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 2 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 18 }] }],
  },
  f_flame_kick: {
    id: 'f_flame_kick',
    name: '작열 회전각',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 모든 적에게 21 데미지. 2코)
    type: 'attack', rarity: 'rare', cost: 2, target: 'all_enemies',
    description: '모든 적에게 12 데미지. 직전이 공격이면 한 번 더.',
    effects: [{ kind: 'damage_all', amount: 12 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage_all', amount: 12 }] }],
  },
  f_sky_fall: {
    id: 'f_sky_fall',
    name: '무한 투지',
    type: 'power',
    rarity: 'rare',
    cost: 2,
    target: 'self',
    description: '턴 시작 시 힘 +1. 가시 +3. 선천.',
    effects: [{ kind: 'apply_self', status: 'ritual', amount: 1 }, { kind: 'apply_self', status: 'thorns', amount: 3 }],
    innate: true,
  },
  f_my_rhythm: {
    id: 'f_my_rhythm',
    name: '나의 전투 리듬!!',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'enemy',
    description: 'HP -3. 6 데미지 3회.',
    effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'damage', amount: 6, times: 3 }],
  },

  // ── 격투가 콤보 시너지 ─────────────────────────────────────
  f_focused_strike: {
    id: 'f_focused_strike',
    name: '집중타',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '6 데미지. 이번 턴 첫 카드면 +6 데미지.',
    effects: [
      { kind: 'damage', amount: 6 },
      { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'damage', amount: 6 }] },
    ],
  },
  f_combo_punch: {
    id: 'f_combo_punch',
    name: '콤보 펀치',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    target: 'enemy',
    description: '6 데미지. 가시 +1. 직전이 공격이면 +6 데미지.',
    effects: [{ kind: 'damage', amount: 6 }, { kind: 'apply_self', status: 'thorns', amount: 1 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 6 }] }],
  },
  f_dragon_fury: {
    id: 'f_dragon_fury',
    name: '용의 분노',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'enemy',
    description: '데미지 = 2 × 이번 전투 누적 공격 수. 직전이 공격이면 힘 +1.',
    effects: [{ kind: 'damage_per_attack', amount: 2 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_self', status: 'strength', amount: 1 }] }],
  },

  // ── 풀 확장 (격투가) ──────────────────────────────────────
  f_jab: {
    id: 'f_jab',
    name: '잽',
    type: 'attack', rarity: 'common', cost: 0, target: 'enemy',
    description: '5 데미지.',
    effects: [{ kind: 'damage', amount: 5 }],
  },
  f_combination: {
    id: 'f_combination',
    name: '콤비네이션',
    type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy',
    description: '5 데미지 2회. 직전이 공격이면 +5 데미지.',
    effects: [
      { kind: 'damage', amount: 5, times: 2 },
      { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 5 }] },
    ],
  },
  f_counter: {
    id: 'f_counter',
    name: '카운터',
    type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy',
    description: '8 데미지. 가시 +3.',
    effects: [
      { kind: 'damage', amount: 8 },
      { kind: 'apply_self', status: 'thorns', amount: 3 },
    ],
  },
  f_rage_burst: {
    id: 'f_rage_burst',
    name: '분노 폭발',
    type: 'attack', rarity: 'uncommon', cost: 1, target: 'all_enemies',
    description: 'HP -4. 모든 적에게 10 데미지.',
    effects: [
      { kind: 'lose_hp', amount: 4 },
      { kind: 'damage_all', amount: 10 },
    ],
  },
  f_shadow_kick: {
    id: 'f_shadow_kick',
    name: '필살 연각',
    type: 'attack', rarity: 'rare', cost: 2, target: 'enemy',
    description: '15 데미지 2회. 소멸.',
    effects: [{ kind: 'damage', amount: 15, times: 2 }],
    exhaust: true,
  },
  f_ten_count: {
    id: 'f_ten_count',
    name: '연타 카운트',
    type: 'attack', rarity: 'rare', cost: 2, target: 'enemy',
    description: '데미지 = 4 × 이번 턴 사용한 카드 수. 소멸.',
    effects: [{ kind: 'damage_per_card_this_turn', amount: 4 }],
    exhaust: true,
  },
  f_steel_flesh: {
    id: 'f_steel_flesh',
    name: '강철 육신',
    type: 'power',
    rarity: 'rare',
    cost: 2,
    target: 'self',
    description: '금속화 +4. 가시 +2. 선천.',
    effects: [{ kind: 'apply_self', status: 'metallicize', amount: 4 }, { kind: 'apply_self', status: 'thorns', amount: 2 }],
    innate: true,
  },
  f_counter_stance: {
    id: 'f_counter_stance',
    name: '반격 자세',
    type: 'skill',
    rarity: 'rare',
    cost: 1,
    target: 'self',
    description: '방어도 +10. 가시 +4.',
    effects: [
      { kind: 'block', amount: 10 },
      { kind: 'apply_self', status: 'thorns', amount: 4 },
    ],
  },

  // ── 11주차 (격투가) ──────────────────────────────────────
  // 정권 지르기: 턴의 첫 카드로 내면 힘이 쌓인다 — 집중타와 첫 자리를 두고 고른다.
  // 처음 '7 데미지 / 힘 +1'(뒤에 8)은 격투가 승률을 A0 -1.3~-2.7%p·A5 -0.5~-2.1%p 끌어내렸다(2000판, 시드 7700000~7900000).
  // 봇이 싼 고급 카드를 먼저 집어 이 카드가 다른 고급 카드 자리를 차지하는데, 조건이 거의 안 맞아 그냥 약한 공격이었다. 9 / 힘 +2로.
  f_straight_punch: {
    id: 'f_straight_punch',
    name: '정권 지르기',
    type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy',
    description: '9 데미지. 이번 턴 첫 카드면 힘 +2.',
    effects: [
      { kind: 'damage', amount: 9 },
      { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'apply_self', status: 'strength', amount: 2 }] },
    ],
  },
  // 백렬권: 일심과 같은 세 번째 카드에서 타수가 두 배 — 힘이 쌓일수록 커진다.
  // 4 데미지(강화 5)로 시작했다가 5(강화 6)로 — 조건 없이 낼 때도 이중 사격만큼은 하게.
  f_hundred_fists: {
    id: 'f_hundred_fists',
    name: '백렬권',
    type: 'attack', rarity: 'rare', cost: 1, target: 'enemy',
    description: '5 데미지 2회. 이번 턴 3번째 이후 카드면 +2회 추가.',
    effects: [
      { kind: 'damage', amount: 5, times: 2 },
      { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 5, times: 2 }] },
    ],
  },
};

const FIGHTER_UPGRADE_MAP: Record<string, Partial<CardDef>> = {
  f_quick_kick:    { name: '속공각+',                   description: '10 데미지.',                            effects: [{ kind: 'damage', amount: 10 }] },
  f_nen_guard:     { name: '강철 방어+',                  description: '방어도 +11.',                           effects: [{ kind: 'block', amount: 11 }] },
  f_upper_kick: { name: '승천각+', description: '11 데미지. 취약 +3. 직전이 공격이면 +5 데미지.', effects: [{ kind: 'damage', amount: 11 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 3 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 5 }] }] },
  f_low_kick: { name: '하단 차기+', description: '5 데미지 2회. 약화 +2.', effects: [{ kind: 'damage', amount: 5, times: 2 }, { kind: 'apply_enemy', status: 'weak', amount: 2 }] },
  f_aerial_stomp: { name: '낙하 강타+', description: '모든 적에게 8 데미지. 가시 +3.', effects: [{ kind: 'damage_all', amount: 8 }, { kind: 'apply_self', status: 'thorns', amount: 3 }] },
  f_dragon_kick: { name: '연속 타격+', description: '모든 적에게 7 데미지. 직전이 공격이면 모든 적에게 취약 +2.', effects: [{ kind: 'damage_all', amount: 7 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_all', status: 'vulnerable', amount: 2 }] }] },
  f_heavy_punch:   { name: '서릿발+',                description: '14 데미지. 빙결 +1.',                  effects: [{ kind: 'damage', amount: 14 }, { kind: 'apply_enemy', status: 'freeze', amount: 1 }] },
  f_combo:         { name: '강렬한 주먹+',                description: '9 데미지. 1장 드로우. 직전이 방어카드면 방어도 +7.',
                     effects: [{ kind: 'damage', amount: 9 }, { kind: 'draw', amount: 1 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'skill' }, then: [{ kind: 'block', amount: 7 }] }] },
  f_nen_bullet: { name: '삼연격+', description: '4 데미지 3회. 직전이 공격이면 +2회 추가.', effects: [{ kind: 'damage', amount: 4, times: 3 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 4, times: 2 }] }] },
  f_iron_body:     { name: '견고한 권격+',                description: '7 데미지. 방어도 +7.',                  effects: [{ kind: 'damage', amount: 7 }, { kind: 'block', amount: 7 }] },
  f_ki_focus: { name: '낮은 자세+', description: '방어도 +7. 직전이 공격이면 힘 +1.', effects: [{ kind: 'block', amount: 7 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_self', status: 'strength', amount: 1 }] }] },
  f_dodge: { name: '잔상+', description: '방어도 +7. 1장 드로우. 직전이 공격이면 방어도 +5.', effects: [{ kind: 'block', amount: 7 }, { kind: 'draw', amount: 1 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'block', amount: 5 }] }] },
  f_focus:         { name: '집중 방어+',                     description: '방어도 +8. 가시 +3. 무작위 카드 1장 소멸.',      effects: [{ kind: 'block', amount: 8 }, { kind: 'apply_self', status: 'thorns', amount: 3 }, { kind: 'exhaust_random_hand' }] },
  f_needle_throw: { name: '독 바르기+', description: '7 데미지. 중독 +4. 직전이 공격이면 중독 +4.', effects: [{ kind: 'damage', amount: 7 }, { kind: 'apply_enemy', status: 'poison', amount: 4 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_enemy', status: 'poison', amount: 4 }] }] },
  f_lion_roar:     { name: '파멸의 일격+',                   description: '15 데미지. 약화 +2. 직전이 공격이면 취약 +2.',          effects: [{ kind: 'damage', amount: 15 }, { kind: 'apply_enemy', status: 'weak', amount: 2 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_enemy', status: 'vulnerable', amount: 2 }] }] },
  f_snap_shot: { name: '목 풀기+', description: 'HP -3. 에너지 +2. 1장 드로우.', effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'energy', amount: 2 }, { kind: 'draw', amount: 1 }] },
  f_slide_grab:    { name: '철벽 태세+',            description: '방어도 +9. 직전이 공격이면 방어도 +6.',                           effects: [{ kind: 'block', amount: 9 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'block', amount: 6 }] }] },
  f_hadouken: { name: '투기 각성+', description: '힘 +2. 가시 +2.', effects: [{ kind: 'apply_self', status: 'strength', amount: 2 }, { kind: 'apply_self', status: 'thorns', amount: 2 }] },
  f_mount:         { name: '활력 순환+',                   description: '재생 +5. 직전이 공격이면 재생 +2. 소멸.',                              effects: [{ kind: 'apply_self', status: 'regen', amount: 5 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_self', status: 'regen', amount: 2 }] }] },
  f_double_open: { name: '내공 방벽+', description: '턴 종료 시 방어도 +3. 가시 +3.', effects: [{ kind: 'apply_self', status: 'metallicize', amount: 3 }, { kind: 'apply_self', status: 'thorns', amount: 3 }] },
  f_saro_hwanyeol: { name: '점화 연타+',                description: '8 데미지. 직전이 공격이면 +4 데미지. 사용할 때마다 영구 데미지 +3.', effects: [{ kind: 'damage', amount: 8 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 4 }] }], scaling: { kind: 'on_play', amount: 3 } },
  f_red_dragon:    { name: '붉은 불꽃+',                  description: '카드 소멸 시 방어도 +5.',                effects: [{ kind: 'apply_self', status: 'on_exhaust_block', amount: 5 }] },
  f_golden_thunder: { name: '천둥의 수호자+', description: '22 데미지. 취약 +3. 이번 턴 3번째 이상 카드면 22 데미지 더.', effects: [{ kind: 'damage', amount: 22 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 3 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 22 }] }] },
  f_flame_kick: { name: '작열 회전각+', description: '모든 적에게 16 데미지. 직전이 공격이면 한 번 더.', effects: [{ kind: 'damage_all', amount: 16 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage_all', amount: 16 }] }] },
  f_sky_fall: { name: '무한 투지+', description: '턴 시작 시 힘 +2. 가시 +3. 선천.', effects: [{ kind: 'apply_self', status: 'ritual', amount: 2 }, { kind: 'apply_self', status: 'thorns', amount: 3 }] },
  f_my_rhythm: { name: '나의 전투 리듬!!+', description: 'HP -3. 8 데미지 3회.', effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'damage', amount: 8, times: 3 }] },
  // 콤보 시너지
  f_focused_strike: { name: '집중타+',   description: '8 데미지. 이번 턴 첫 카드면 +8 데미지.',
                       effects: [{ kind: 'damage', amount: 8 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'damage', amount: 8 }] }] },
  f_combo_punch:    { name: '콤보 펀치+', description: '9 데미지. 가시 +2. 직전이 공격이면 +8 데미지.',
                       effects: [{ kind: 'damage', amount: 9 }, { kind: 'apply_self', status: 'thorns', amount: 2 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 8 }] }] },
  f_dragon_fury: { name: '용의 분노+', description: '데미지 = 3 × 이번 전투 누적 공격 수. 직전이 공격이면 힘 +1.', effects: [{ kind: 'damage_per_attack', amount: 3 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'apply_self', status: 'strength', amount: 1 }] }] },
  // 풀 확장
  f_jab:            { name: '잽+',         description: '7 데미지.',                              effects: [{ kind: 'damage', amount: 7 }] },
  f_combination:    { name: '콤비네이션+',  description: '7 데미지 2회. 직전이 공격이면 +7 데미지.',
                       effects: [{ kind: 'damage', amount: 7, times: 2 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 7 }] }] },
  f_counter:        { name: '카운터+',      description: '11 데미지. 가시 +5.',                    effects: [{ kind: 'damage', amount: 11 }, { kind: 'apply_self', status: 'thorns', amount: 5 }] },
  f_rage_burst:     { name: '분노 폭발+',   description: 'HP -3. 모든 적에게 14 데미지.',          effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'damage_all', amount: 14 }] },
  f_shadow_kick:    { name: '필살 연각+',      description: '19 데미지 2회. 소멸.',                   effects: [{ kind: 'damage', amount: 19, times: 2 }] },
  f_ten_count:      { name: '연타 카운트+',   description: '데미지 = 5 × 이번 턴 사용한 카드 수. 소멸.', effects: [{ kind: 'damage_per_card_this_turn', amount: 5 }] },
  f_steel_flesh: { name: '강철 육신+', description: '금속화 +6. 가시 +2. 선천.', effects: [{ kind: 'apply_self', status: 'metallicize', amount: 6 }, { kind: 'apply_self', status: 'thorns', amount: 2 }] },
  f_counter_stance: { name: '반격 자세+', description: '방어도 +13. 가시 +6.', effects: [{ kind: 'block', amount: 13 }, { kind: 'apply_self', status: 'thorns', amount: 6 }] },
  // 11주차
  f_straight_punch: { name: '정권 지르기+', description: '12 데미지. 이번 턴 첫 카드면 힘 +2.',
                       effects: [{ kind: 'damage', amount: 12 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'apply_self', status: 'strength', amount: 2 }] }] },
  f_hundred_fists:  { name: '백렬권+', description: '6 데미지 2회. 이번 턴 3번째 이후 카드면 +2회 추가.',
                       effects: [{ kind: 'damage', amount: 6, times: 2 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 6, times: 2 }] }] },
};

export function fighterGetEffectiveDef(card: CardInstance): CardDef {
  const base = FIGHTER_CARD_DEFS[card.defId];
  if (!card.upgraded) return base;
  const up = FIGHTER_UPGRADE_MAP[card.defId];
  return up ? { ...base, ...up } : base;
}

export function canUpgradeFighter(card: CardInstance): boolean {
  return (card.upgraded ?? 0) < 2 && card.defId in FIGHTER_UPGRADE_MAP;
}

const FIGHTER_CARD_LIST = Object.values(FIGHTER_CARD_DEFS);
export const FIGHTER_COMMON_CARDS   = FIGHTER_CARD_LIST.filter((c) => c.rarity === 'common');
export const FIGHTER_UNCOMMON_CARDS = FIGHTER_CARD_LIST.filter((c) => c.rarity === 'uncommon');
export const FIGHTER_RARE_CARDS     = FIGHTER_CARD_LIST.filter((c) => c.rarity === 'rare');
