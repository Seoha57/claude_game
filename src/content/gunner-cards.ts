import type { CardDef, CardInstance } from '../types';

export const GUNNER_CARD_DEFS: Record<string, CardDef> = {
  // ── Starter ──
  g_rising_shot: {
    id: 'g_rising_shot',
    name: '속사',
    type: 'attack',
    rarity: 'starter',
    cost: 1,
    target: 'enemy',
    description: '6 데미지.',
    effects: [{ kind: 'damage', amount: 6 }],
  },
  g_reload: {
    id: 'g_reload',
    name: '긴급 회피',
    type: 'skill',
    rarity: 'starter',
    cost: 1,
    target: 'self',
    description: '방어도 +6.',
    effects: [{ kind: 'block', amount: 6 }],
  },

  // ── Common attacks ──
  g_headshot: {
    id: 'g_headshot',
    name: '산탄',
    type: 'attack',
    rarity: 'common',
    cost: 2,
    target: 'enemy',
    description: '6 데미지. 취약 +2. 이번 턴 첫 카드면 +2 데미지.',
    effects: [{ kind: 'damage', amount: 6 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 2 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'damage', amount: 2 }] }],
  },
  g_double_gunhawk: {
    id: 'g_double_gunhawk',
    name: '이중 사격',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '4 데미지를 두 번. 약화 +1.',
    effects: [{ kind: 'damage', amount: 4, times: 2 }, { kind: 'apply_enemy', status: 'weak', amount: 1 }],
  },
  g_western_fire: {
    id: 'g_western_fire',
    name: '난사',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'all_enemies',
    description: '모든 적에게 6 데미지. 이번 턴 첫 카드면 모든 적에게 약화 +1.',
    effects: [{ kind: 'damage_all', amount: 6 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'apply_all', status: 'weak', amount: 1 }] }],
  },
  g_frag: {
    id: 'g_frag',
    name: '섬광탄',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'all_enemies',
    description: '모든 적에게 4 데미지. 취약 +1.',
    effects: [
      { kind: 'damage_all', amount: 4 },
      { kind: 'apply_all', status: 'vulnerable', amount: 1 },
    ],
  },
  g_cannonball: {
    id: 'g_cannonball',
    name: '연사포',
    type: 'attack',
    rarity: 'common',
    cost: 2,
    target: 'enemy',
    description: '10 데미지. 취약 +1. 이번 턴 2번째 이후 카드면 +4 데미지.',
    effects: [{ kind: 'damage', amount: 10 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 1 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 2 }, then: [{ kind: 'damage', amount: 4 }] }],
  },
  g_burst_fire: {
    id: 'g_burst_fire',
    name: '응징',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '6 데미지. 1장 드로우. 이번 턴 3번째 이후 카드면 +3 데미지.',
    effects: [{ kind: 'damage', amount: 6 }, { kind: 'draw', amount: 1 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 3 }] }],
  },
  g_barrage: {
    id: 'g_barrage',
    name: '공중사격',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '4 데미지를 세 번.',
    effects: [{ kind: 'damage', amount: 4, times: 3 }],
  },

  // ── Common skills ──
  g_smoke: {
    id: 'g_smoke',
    name: '연막 사격',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'all_enemies',
    description: '모든 적에게 약화 +2.',
    effects: [{ kind: 'apply_all', status: 'weak', amount: 2 }],
  },
  g_booster: {
    id: 'g_booster',
    name: '전투 집중',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 힘 +2. 0코 — 언커먼 파워 "힘 +2"보다 좋았다)
    type: 'skill', rarity: 'common', cost: 0, target: 'self', exhaust: true,
    description: '모든 적에게 취약 +1. 1장 드로우. 소멸.',
    effects: [{ kind: 'apply_all', status: 'vulnerable', amount: 1 }, { kind: 'draw', amount: 1 }],
  },
  g_reposit: {
    id: 'g_reposit',
    name: '엄폐',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'self',
    description: '방어도 +6. 1장 드로우. 이번 턴 첫 카드면 방어도 +2.',
    effects: [{ kind: 'block', amount: 6 }, { kind: 'draw', amount: 1 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'block', amount: 2 }] }],
  },
  g_ammo: {
    id: 'g_ammo',
    name: '조준 사격',
    type: 'skill',
    rarity: 'common',
    cost: 0,
    target: 'self',
    description: '1장 드로우. 무작위 카드 1장 소멸. 이번 턴 첫 카드면 1장 드로우.',
    effects: [{ kind: 'draw', amount: 1 }, { kind: 'exhaust_random_hand' }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'draw', amount: 1 }] }],
    exhaust: true,
  },
  g_armor: {
    id: 'g_armor',
    name: '냉각탄',
    type: 'attack',
    rarity: 'common',
    cost: 2,
    target: 'enemy',
    description: '5 데미지. 빙결 +1. 소멸.',
    effects: [
      { kind: 'damage', amount: 5 },
      { kind: 'apply_enemy', status: 'freeze', amount: 1 },
    ],
    exhaust: true,
  },

  // ── Rare ──
  g_satellite: {
    id: 'g_satellite',
    name: '하늘의 빛줄기',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'all_enemies',
    description: '모든 적에게 18 데미지. 약화 +2. 이번 턴 첫 카드면 1장 드로우.',
    effects: [{ kind: 'damage_all', amount: 18 }, { kind: 'apply_all', status: 'weak', amount: 2 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'draw', amount: 1 }] }],
  },
  g_viper: {
    id: 'g_viper',
    name: '불꽃 연격',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    target: 'enemy',
    description: '5 데미지. 중독 +5.',
    effects: [
      { kind: 'damage', amount: 5 },
      { kind: 'apply_enemy', status: 'poison', amount: 5 },
    ],
  },
  g_optical: {
    id: 'g_optical',
    name: '중저격총',
    type: 'skill',
    rarity: 'uncommon',
    cost: 0,
    target: 'self',
    description: 'HP -3. 에너지 +1. 이번 턴 2번째 이후 카드면 에너지 +1.',
    effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'energy', amount: 1 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 2 }, then: [{ kind: 'energy', amount: 1 }] }],
  },
  g_napalm: {
    id: 'g_napalm',
    name: '화염방사기',
    type: 'attack',
    rarity: 'uncommon',
    cost: 2,
    target: 'all_enemies',
    description: '모든 적에게 8 데미지. 직전이 효과카드면 화상 +3.',
    effects: [
      { kind: 'damage_all', amount: 8 },
      { kind: 'conditional', condition: { kind: 'after_type', type: 'power' }, then: [{ kind: 'apply_all', status: 'burn', amount: 3 }] },
    ],
    exhaust: true,
  },
  g_g14: {
    id: 'g_g14',
    name: '파열 수류탄',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 8 데미지. 취약 +2. 1코)
    type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy',
    description: '8 데미지. 모든 적에게 취약 +2.',
    effects: [{ kind: 'damage', amount: 8 }, { kind: 'apply_all', status: 'vulnerable', amount: 2 }],
  },
  g_reinforce: {
    id: 'g_reinforce',
    name: '대전차포',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '힘 +1. 모든 적 약화 +1.',
    effects: [{ kind: 'apply_self', status: 'strength', amount: 1 }, { kind: 'apply_all', status: 'weak', amount: 1 }],
  },
  g_sparrow: {
    id: 'g_sparrow',
    name: '장갑 코팅',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '턴 종료 시 방어도 +2. 1장 드로우.',
    effects: [{ kind: 'apply_self', status: 'metallicize', amount: 2 }, { kind: 'draw', amount: 1 }],
  },
  g_gods_hail: {
    id: 'g_gods_hail',
    name: '강철의 비',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    target: 'enemy',
    description: '6 데미지. 사용할 때마다 영구 데미지 +2.',
    effects: [{ kind: 'damage', amount: 6 }],
    scaling: { kind: 'on_play', amount: 2 },
  },
  g_divergent: {
    id: 'g_divergent',
    name: '탄약 회수',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '카드 소멸 시 카드 1장 드로우.',
    effects: [{ kind: 'apply_self', status: 'on_exhaust_draw', amount: 1 }],
  },

  // ── Rare (1차 각성기) ──
  g_overheat: {
    id: 'g_overheat',
    name: '집중 제압',
    type: 'attack',
    rarity: 'rare',
    cost: 3,
    target: 'enemy',
    description: '32 데미지. 취약 +2. 유지.',
    effects: [
      { kind: 'damage', amount: 32 },
      { kind: 'apply_enemy', status: 'vulnerable', amount: 2 },
    ],
    retain: true,
  },
  g_mech_drop: {
    id: 'g_mech_drop',
    name: '시한폭탄',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 26 데미지. 2코)
    type: 'attack', rarity: 'rare', cost: 2, target: 'enemy',
    description: '20 데미지. 이번 턴 첫 카드면 +12 데미지.',
    effects: [{ kind: 'damage', amount: 20 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'damage', amount: 12 }] }],
  },
  g_arms_dealer: {
    id: 'g_arms_dealer',
    name: '결사 사격',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'enemy',
    description: 'HP -5. 16 데미지. 이번 턴 3번째 이후 카드면 +6 데미지.',
    effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'damage', amount: 16 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 6 }] }],
  },
  g_airstrike: {
    id: 'g_airstrike',
    name: '폭풍 사격',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 모든 적에게 18 데미지. 2코)
    type: 'attack', rarity: 'rare', cost: 2, target: 'all_enemies',
    description: '모든 적에게 6 데미지를 세 번.',
    effects: [{ kind: 'damage_all', amount: 6 }, { kind: 'damage_all', amount: 6 }, { kind: 'damage_all', amount: 6 }],
  },

  // ── 총잡이 콤보 시너지 ─────────────────────────────────────
  g_rapid_fire: {
    id: 'g_rapid_fire',
    name: '연사',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '3 데미지 2회. 이번 턴 3번째 이후 카드면 +6 데미지 추가.',
    effects: [
      { kind: 'damage', amount: 3, times: 2 },
      { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 6 }] },
    ],
  },
  g_carpet_bomb: {
    id: 'g_carpet_bomb',
    name: '융단폭격',
    type: 'attack',
    rarity: 'uncommon',
    cost: 2,
    target: 'all_enemies',
    description: '모든 적에게 7 데미지. 이번 턴 2번째 이후 카드면 +5 데미지.',
    effects: [
      { kind: 'damage_all', amount: 7 },
      { kind: 'conditional', condition: { kind: 'nth_or_more', n: 2 }, then: [{ kind: 'damage_all', amount: 5 }] },
    ],
  },
  g_overdrive: {
    id: 'g_overdrive',
    name: '오버드라이브',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'enemy',
    description: '데미지 = 2 × 이번 전투 누적 공격 수. 이번 턴 3번째 이후 카드면 +8 데미지.',
    effects: [{ kind: 'damage_per_attack', amount: 2 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 8 }] }],
  },

  // ── 풀 확장 (총잡이) ────────────────────────────────────────
  g_smoke_grenade: {
    id: 'g_smoke_grenade',
    name: '연막탄',
    type: 'skill', rarity: 'common', cost: 1, target: 'self',
    description: '방어도 +6. 모든 적 약화 +1.',
    effects: [
      { kind: 'block', amount: 6 },
      { kind: 'apply_all', status: 'weak', amount: 1 },
    ],
  },
  g_sniper: {
    id: 'g_sniper',
    name: '저격수',
    type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy',
    description: '18 데미지. 약화 +2.',
    effects: [
      { kind: 'damage', amount: 18 },
      { kind: 'apply_enemy', status: 'weak', amount: 2 },
    ],
  },
  g_grenade_launcher: {
    id: 'g_grenade_launcher',
    name: '유탄발사기',
    type: 'attack', rarity: 'uncommon', cost: 2, target: 'all_enemies',
    description: '모든 적에게 12 데미지. 약화 +1. 소멸.',
    effects: [
      { kind: 'damage_all', amount: 12 },
      { kind: 'apply_all', status: 'weak', amount: 1 },
    ],
    exhaust: true,
  },
  g_kevlar: {
    id: 'g_kevlar',
    name: '방탄조끼',
    type: 'skill', rarity: 'uncommon', cost: 1, target: 'self',
    description: '방어도 +7. 가시 +3. 이번 턴 첫 카드면 방어도 +4.',
    effects: [{ kind: 'block', amount: 7 }, { kind: 'apply_self', status: 'thorns', amount: 3 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'block', amount: 4 }] }],
  },
  g_helios: {
    id: 'g_helios',
    name: '최종 병기',
    type: 'attack', rarity: 'rare', cost: 3, target: 'enemy',
    description: '35 데미지. 모든 적 약화 +2. 소멸.',
    effects: [
      { kind: 'damage', amount: 35 },
      { kind: 'apply_all', status: 'weak', amount: 2 },
    ],
    exhaust: true,
  },
  g_weapon_calibration: {
    id: 'g_weapon_calibration',
    name: '무기 보정',
    type: 'power', rarity: 'rare', cost: 2, target: 'self',
    description: '턴 시작 시 힘 +1. 1장 드로우. 선천.',
    effects: [{ kind: 'apply_self', status: 'ritual', amount: 1 }, { kind: 'draw', amount: 1 }],
    innate: true,
  },
  g_quick_reload: {
    id: 'g_quick_reload',
    name: '속사 장전',
    type: 'skill',
    rarity: 'rare',
    cost: 1,
    target: 'self',
    description: '카드 2장 드로우. 에너지 +1. 소멸.',
    effects: [
      { kind: 'draw', amount: 2 },
      { kind: 'energy', amount: 1 },
    ],
    exhaust: true,
  },

  // ── 11주차 (총잡이) ──────────────────────────────────────
  // 엄호 사격: 공격을 이어 가며 몸도 가린다 — 공격 카드로 세어져 탄창이 도는 방어.
  // 처음엔 조건 없이 '모든 적에게 5 데미지. 방어도 +5.'였는데 총잡이 승률이 A0 +3.6~4.6%p·A5 +3.1~3.5%p(2000판, 시드 7700000·7800000),
  // 4/4로 줄여도 +3.6/+3.1이라 방어도를 '직전이 공격이면'으로 묶었다.
  g_covering_fire: {
    id: 'g_covering_fire',
    name: '엄호 사격',
    type: 'attack', rarity: 'uncommon', cost: 1, target: 'all_enemies',
    description: '모든 적에게 5 데미지. 직전이 공격이면 방어도 +6.',
    effects: [
      { kind: 'damage_all', amount: 5 },
      { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'block', amount: 6 }] },
    ],
  },
  // 과부하 사격: 1코스트 큰 한 방이지만 손패 한 장을 태운다 — 손이 비었을 때(마지막에) 내면 공짜, 저주를 태우면 이득.
  g_overload_shot: {
    id: 'g_overload_shot',
    name: '과부하 사격',
    type: 'attack', rarity: 'rare', cost: 1, target: 'enemy',
    description: '16 데미지. 무작위 카드 1장 소멸.',
    effects: [
      { kind: 'damage', amount: 16 },
      { kind: 'exhaust_random_hand' },
    ],
  },
};

const GUNNER_UPGRADE_MAP: Record<string, Partial<CardDef>> = {
  g_rising_shot:    { name: '속사+',       description: '9 데미지.',                        effects: [{ kind: 'damage', amount: 9 }] },
  g_reload:         { name: '긴급 회피+',      description: '방어도 +9.',                       effects: [{ kind: 'block', amount: 9 }] },
  g_headshot:       { name: '산탄+',           description: '8 데미지. 취약 +3. 이번 턴 첫 카드면 +3 데미지.',              effects: [{ kind: 'damage', amount: 8 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 3 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'damage', amount: 3 }] }] },
  g_double_gunhawk: { name: '이중 사격+',    description: '6 데미지를 두 번. 약화 +2.',                effects: [{ kind: 'damage', amount: 6, times: 2 }, { kind: 'apply_enemy', status: 'weak', amount: 2 }] },
  g_western_fire:   { name: '난사+',        description: '모든 적에게 8 데미지. 이번 턴 첫 카드면 모든 적에게 약화 +2.',           effects: [{ kind: 'damage_all', amount: 8 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'apply_all', status: 'weak', amount: 2 }] }] },
  g_frag:           { name: '섬광탄+',      description: '모든 적에게 7 데미지. 취약 +1.',   effects: [{ kind: 'damage_all', amount: 7 }, { kind: 'apply_all', status: 'vulnerable', amount: 1 }] },
  g_cannonball:     { name: '연사포+',           description: '13 데미지. 취약 +1. 이번 턴 2번째 이후 카드면 +5 데미지.', effects: [{ kind: 'damage', amount: 13 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 1 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 2 }, then: [{ kind: 'damage', amount: 5 }] }] },
  g_burst_fire:     { name: '응징+',        description: '7 데미지. 2장 드로우. 이번 턴 3번째 이후 카드면 +3 데미지.',           effects: [{ kind: 'damage', amount: 7 }, { kind: 'draw', amount: 2 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 3 }] }] },
  g_barrage:        { name: '공중사격+',             description: '5 데미지를 세 번.',                effects: [{ kind: 'damage', amount: 5, times: 3 }] },
  g_smoke:          { name: '연막 사격+', description: '모든 적에게 약화 +3.',            effects: [{ kind: 'apply_all', status: 'weak', amount: 3 }] },
  g_booster: { name: '전투 집중+', description: '모든 적에게 취약 +2. 1장 드로우. 소멸.', effects: [{ kind: 'apply_all', status: 'vulnerable', amount: 2 }, { kind: 'draw', amount: 1 }] },
  g_reposit:        { name: '엄폐+',           description: '방어도 +8. 1장 드로우. 이번 턴 첫 카드면 방어도 +3.',          effects: [{ kind: 'block', amount: 8 }, { kind: 'draw', amount: 1 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'block', amount: 3 }] }] },
  g_ammo:           { name: '조준 사격+',        description: '2장 드로우. 무작위 카드 1장 소멸. 이번 턴 첫 카드면 1장 드로우.',effects: [{ kind: 'draw', amount: 2 }, { kind: 'exhaust_random_hand' }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'draw', amount: 1 }] }] },
  g_armor:          { name: '냉각탄+',           description: '7 데미지. 빙결 +2. 소멸.',              effects: [{ kind: 'damage', amount: 7 }, { kind: 'apply_enemy', status: 'freeze', amount: 2 }] },
  g_satellite:      { name: '하늘의 빛줄기+',           description: '모든 적에게 24 데미지. 약화 +3. 이번 턴 첫 카드면 1장 드로우.',      effects: [{ kind: 'damage_all', amount: 24 }, { kind: 'apply_all', status: 'weak', amount: 3 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'draw', amount: 1 }] }] },
  g_viper:          { name: '불꽃 연격+',                  description: '7 데미지. 중독 +7.',                   effects: [{ kind: 'damage', amount: 7 }, { kind: 'apply_enemy', status: 'poison', amount: 7 }] },
  g_optical:        { name: '중저격총+',       description: 'HP -2. 에너지 +2. 이번 턴 2번째 이후 카드면 에너지 +1.',                    effects: [{ kind: 'lose_hp', amount: 2 }, { kind: 'energy', amount: 2 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 2 }, then: [{ kind: 'energy', amount: 1 }] }] },
  g_napalm:         { name: '화염방사기+',                description: '모든 적에게 12 데미지. 직전이 효과카드면 화상 +4.',
                      effects: [{ kind: 'damage_all', amount: 12 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'power' }, then: [{ kind: 'apply_all', status: 'burn', amount: 4 }] }] },
  g_g14: { name: '파열 수류탄+', description: '11 데미지. 모든 적에게 취약 +3.', effects: [{ kind: 'damage', amount: 11 }, { kind: 'apply_all', status: 'vulnerable', amount: 3 }] },
  g_reinforce:      { name: '대전차포+',               description: '힘 +2. 모든 적 약화 +1.',                               effects: [{ kind: 'apply_self', status: 'strength', amount: 2 }, { kind: 'apply_all', status: 'weak', amount: 1 }] },
  g_sparrow:        { name: '장갑 코팅+',         description: '턴 종료 시 방어도 +3. 1장 드로우.',                effects: [{ kind: 'apply_self', status: 'metallicize', amount: 3 }, { kind: 'draw', amount: 1 }] },
  g_gods_hail:      { name: '강철의 비+',               description: '8 데미지. 사용할 때마다 영구 데미지 +3.', effects: [{ kind: 'damage', amount: 8 }], scaling: { kind: 'on_play', amount: 3 } },
  g_divergent:      { name: '탄약 회수+',            description: '카드 소멸 시 카드 2장 드로우.',         effects: [{ kind: 'apply_self', status: 'on_exhaust_draw', amount: 2 }] },
  g_overheat:       { name: '집중 제압+',       description: '42 데미지. 취약 +3. 유지.',            effects: [{ kind: 'damage', amount: 42 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 3 }] },
  g_mech_drop: { name: '시한폭탄+', description: '26 데미지. 이번 턴 첫 카드면 +14 데미지.', effects: [{ kind: 'damage', amount: 26 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'damage', amount: 14 }] }] },
  g_arms_dealer:    { name: '결사 사격+',       description: 'HP -3. 22 데미지. 이번 턴 3번째 이후 카드면 +8 데미지.',                    effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'damage', amount: 22 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 8 }] }] },
  g_airstrike: { name: '폭풍 사격+', description: '모든 적에게 8 데미지를 세 번.', effects: [{ kind: 'damage_all', amount: 8 }, { kind: 'damage_all', amount: 8 }, { kind: 'damage_all', amount: 8 }] },
  // 콤보 시너지
  g_rapid_fire:     { name: '연사+',   description: '4 데미지 2회. 이번 턴 3번째 이후 카드면 +8 데미지 추가.',
                      effects: [{ kind: 'damage', amount: 4, times: 2 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 8 }] }] },
  g_carpet_bomb:    { name: '융단폭격+', description: '모든 적에게 10 데미지. 이번 턴 2번째 이후 카드면 +7 데미지.',
                      effects: [{ kind: 'damage_all', amount: 10 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 2 }, then: [{ kind: 'damage_all', amount: 7 }] }] },
  g_overdrive:      { name: '오버드라이브+', description: '데미지 = 3 × 이번 전투 누적 공격 수. 이번 턴 3번째 이후 카드면 +10 데미지.',
                      effects: [{ kind: 'damage_per_attack', amount: 3 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 10 }] }] },
  // 풀 확장
  g_smoke_grenade:  { name: '연막탄+',        description: '방어도 +9. 모든 적 약화 +2.',          effects: [{ kind: 'block', amount: 9 }, { kind: 'apply_all', status: 'weak', amount: 2 }] },
  g_sniper:         { name: '저격수+',        description: '24 데미지. 약화 +2.',                 effects: [{ kind: 'damage', amount: 24 }, { kind: 'apply_enemy', status: 'weak', amount: 2 }] },
  g_grenade_launcher:{name: '유탄발사기+',    description: '모든 적에게 16 데미지. 약화 +2. 소멸.',effects: [{ kind: 'damage_all', amount: 16 }, { kind: 'apply_all', status: 'weak', amount: 2 }] },
  g_kevlar:         { name: '방탄조끼+',      description: '방어도 +10. 가시 +5. 이번 턴 첫 카드면 방어도 +5.',                effects: [{ kind: 'block', amount: 10 }, { kind: 'apply_self', status: 'thorns', amount: 5 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'block', amount: 5 }] }] },
  g_helios:         { name: '최종 병기+',      description: '45 데미지. 모든 적 약화 +3. 소멸.',   effects: [{ kind: 'damage', amount: 45 }, { kind: 'apply_all', status: 'weak', amount: 3 }] },
  g_weapon_calibration: { name: '무기 보정+', description: '턴 시작 시 힘 +2. 1장 드로우. 선천.',              effects: [{ kind: 'apply_self', status: 'ritual', amount: 2 }, { kind: 'draw', amount: 1 }] },
  g_quick_reload: { name: '속사 장전+', description: '카드 3장 드로우. 에너지 +1. 소멸.', effects: [{ kind: 'draw', amount: 3 }, { kind: 'energy', amount: 1 }] },
  // 11주차
  g_covering_fire:  { name: '엄호 사격+',    description: '모든 적에게 7 데미지. 직전이 공격이면 방어도 +8.',
                      effects: [{ kind: 'damage_all', amount: 7 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'block', amount: 8 }] }] },
  g_overload_shot:  { name: '과부하 사격+',  description: '22 데미지. 무작위 카드 1장 소멸.',    effects: [{ kind: 'damage', amount: 22 }, { kind: 'exhaust_random_hand' }] },
};

export function gunnerGetEffectiveDef(card: CardInstance): CardDef {
  const base = GUNNER_CARD_DEFS[card.defId];
  if (!card.upgraded) return base;
  const up = GUNNER_UPGRADE_MAP[card.defId];
  return up ? { ...base, ...up } : base;
}

export function canUpgradeGunner(card: CardInstance): boolean {
  return (card.upgraded ?? 0) < 2 && card.defId in GUNNER_UPGRADE_MAP;
}

const GUNNER_CARD_LIST = Object.values(GUNNER_CARD_DEFS);
export const GUNNER_COMMON_CARDS  = GUNNER_CARD_LIST.filter((c) => c.rarity === 'common');
export const GUNNER_UNCOMMON_CARDS = GUNNER_CARD_LIST.filter((c) => c.rarity === 'uncommon');
export const GUNNER_RARE_CARDS    = GUNNER_CARD_LIST.filter((c) => c.rarity === 'rare');
