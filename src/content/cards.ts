import type { CardDef } from '../types';
import { t, tName } from '../i18n';
import { tDesc } from '../i18n-desc';
import { applyPlusPlus } from './plusplus';
import { applySeal } from './seals';
import { applyMastery } from './mastery';
import { GUNNER_CARD_DEFS, gunnerGetEffectiveDef, canUpgradeGunner } from './gunner-cards';
import { FIGHTER_CARD_DEFS, fighterGetEffectiveDef, canUpgradeFighter } from './fighter-cards';
import { MAGICIAN_CARD_DEFS, magicianGetEffectiveDef, canUpgradeMagician } from './magician-cards';
import { PRIEST_CARD_DEFS, priestGetEffectiveDef, canUpgradePriest } from './priest-cards';
import { THIEF_CARD_DEFS, thiefGetEffectiveDef, canUpgradeThief } from './thief-cards';
import { SUMMONER_CARD_DEFS, summonerGetEffectiveDef, canUpgradeSummoner } from './summoner-cards';
import { ENGINEER_CARD_DEFS, engineerGetEffectiveDef, canUpgradeEngineer } from './engineer-cards';
import { GAMBLER_CARD_DEFS, gamblerGetEffectiveDef, canUpgradeGambler } from './gambler-cards';
import { BLOOD_MAGE_CARD_DEFS, bloodMageGetEffectiveDef, canUpgradeBloodMage } from './blood-mage-cards';
import { KNIGHT_CARD_DEFS, knightGetEffectiveDef, canUpgradeKnight } from './knight-cards';
import { BARD_CARD_DEFS, bardGetEffectiveDef, canUpgradeBard } from './bard-cards';
export { GUNNER_COMMON_CARDS, GUNNER_UNCOMMON_CARDS, GUNNER_RARE_CARDS } from './gunner-cards';
export { FIGHTER_COMMON_CARDS, FIGHTER_UNCOMMON_CARDS, FIGHTER_RARE_CARDS } from './fighter-cards';
export { MAGICIAN_COMMON_CARDS, MAGICIAN_UNCOMMON_CARDS, MAGICIAN_RARE_CARDS } from './magician-cards';
export { PRIEST_COMMON_CARDS, PRIEST_UNCOMMON_CARDS, PRIEST_RARE_CARDS } from './priest-cards';
export { THIEF_COMMON_CARDS, THIEF_UNCOMMON_CARDS, THIEF_RARE_CARDS } from './thief-cards';
export { SUMMONER_COMMON_CARDS, SUMMONER_UNCOMMON_CARDS, SUMMONER_RARE_CARDS } from './summoner-cards';
export { ENGINEER_COMMON_CARDS, ENGINEER_UNCOMMON_CARDS, ENGINEER_RARE_CARDS } from './engineer-cards';
export { GAMBLER_COMMON_CARDS, GAMBLER_UNCOMMON_CARDS, GAMBLER_RARE_CARDS } from './gambler-cards';
export { BLOOD_MAGE_COMMON_CARDS, BLOOD_MAGE_UNCOMMON_CARDS, BLOOD_MAGE_RARE_CARDS } from './blood-mage-cards';
export { KNIGHT_COMMON_CARDS, KNIGHT_UNCOMMON_CARDS, KNIGHT_RARE_CARDS } from './knight-cards';
export { BARD_COMMON_CARDS, BARD_UNCOMMON_CARDS, BARD_RARE_CARDS } from './bard-cards';

export const CARD_DEFS: Record<string, CardDef> = {
  // ── Curse ──
  wound: {
    id: 'wound',
    name: '상처',
    type: 'skill',
    rarity: 'starter',
    cost: -1,
    target: 'none',
    description: '사용 불가. (저주)',
    effects: [],
  },
  decay: {
    id: 'decay',
    name: '부식',
    type: 'skill',
    rarity: 'starter',
    cost: -1,
    target: 'none',
    description: '사용 불가. 턴 종료 시 손에 있으면 HP -2. (저주)',
    effects: [],
  },
  parasite: {
    id: 'parasite',
    name: '기생충',
    type: 'skill',
    rarity: 'starter',
    cost: -1,
    target: 'none',
    description: '사용 불가. 소멸 불가. (저주)',
    effects: [],
  },
  doubt: {
    id: 'doubt',
    name: '의심',
    type: 'skill',
    rarity: 'starter',
    cost: -1,
    target: 'none',
    description: '사용 불가. 턴 종료 시 손에 있으면 약화 +1. (저주)',
    effects: [],
  },

  // ── Blessing ──
  divine_strike: {
    id: 'divine_strike',
    name: '신성한 일격',
    type: 'attack',
    rarity: 'rare',
    cost: 0,
    target: 'enemy',
    description: '20 데미지. 소멸. (축복)',
    effects: [{ kind: 'damage', amount: 20 }],
    exhaust: true,
  },
  divine_shield: {
    id: 'divine_shield',
    name: '신성한 보호막',
    type: 'skill',
    rarity: 'rare',
    cost: 0,
    target: 'self',
    description: '방어도 +20. 소멸. (축복)',
    effects: [{ kind: 'block', amount: 20 }],
    exhaust: true,
  },
  miracle: {
    id: 'miracle',
    name: '기적',
    type: 'skill',
    rarity: 'rare',
    cost: 0,
    target: 'self',
    description: '에너지 +2. 소멸. (축복)',
    effects: [{ kind: 'energy', amount: 2 }],
    exhaust: true,
    retain: true,
  },

  // ── Starter ──
  strike: {
    id: 'strike',
    name: '검격',
    type: 'attack',
    rarity: 'starter',
    cost: 1,
    target: 'enemy',
    description: '6 데미지.',
    effects: [{ kind: 'damage', amount: 6 }],
  },
  defend: {
    id: 'defend',
    name: '가드',
    type: 'skill',
    rarity: 'starter',
    cost: 1,
    target: 'self',
    description: '방어도 +6.',
    effects: [{ kind: 'block', amount: 6 }],
  },

  // ── Common attacks ──
  bash: {
    id: 'bash',
    name: '찌르기',
    type: 'attack',
    rarity: 'common',
    cost: 2,
    target: 'enemy',
    description: '8 데미지. 취약 +2.',
    effects: [
      { kind: 'damage', amount: 8 },
      { kind: 'apply_enemy', status: 'vulnerable', amount: 2 },
    ],
  },
  cleave: {
    id: 'cleave',
    name: '회전 참격',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'all_enemies',
    description: '모든 적에게 8 데미지.',
    effects: [{ kind: 'damage_all', amount: 8 }],
  },
  twin_strike: {
    id: 'twin_strike',
    name: '올려치기',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '5 데미지를 두 번.',
    effects: [{ kind: 'damage', amount: 5, times: 2 }],
  },
  pommel_strike: {
    id: 'pommel_strike',
    name: '질풍참',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '9 데미지. 1장 드로우.',
    effects: [
      { kind: 'damage', amount: 9 },
      { kind: 'draw', amount: 1 },
    ],
  },
  thunderclap: {
    id: 'thunderclap',
    name: '화염참',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'all_enemies',
    description: '모든 적에게 4 데미지. 화상 +2.',
    effects: [
      { kind: 'damage_all', amount: 4 },
      { kind: 'apply_all', status: 'burn', amount: 2 },
    ],
  },
  heavy_blade: {
    id: 'heavy_blade',
    name: '강타',
    type: 'attack',
    rarity: 'common',
    cost: 2,
    target: 'enemy',
    description: '18 데미지.',
    effects: [{ kind: 'damage', amount: 18 }],
  },

  // ── Common skills ──
  iron_wave: {
    id: 'iron_wave',
    name: '십자 베기',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '5 데미지. 방어도 +5. 직전이 공격이면 1장 드로우.',
    effects: [
      { kind: 'damage', amount: 5 },
      { kind: 'block', amount: 5 },
      { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'draw', amount: 1 }] },
    ],
  },
  shrug_it_off: {
    id: 'shrug_it_off',
    name: '월광 방어',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'self',
    description: '방어도 +8. 1장 드로우.',
    effects: [
      { kind: 'block', amount: 8 },
      { kind: 'draw', amount: 1 },
    ],
  },
  flex: {
    id: 'flex',
    name: '전의 고양',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 힘 +2. 0코 — 언커먼 파워 "힘 +2"보다 좋았다)
    type: 'skill', rarity: 'common', cost: 0, target: 'self', exhaust: true,
    description: '1장 드로우. 이번 턴 첫 카드면 힘 +2. 소멸.',
    effects: [{ kind: 'draw', amount: 1 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'apply_self', status: 'strength', amount: 2 }] }],
  },
  true_grit: {
    id: 'true_grit',
    name: '갈라치기',
    type: 'skill',
    rarity: 'common',
    cost: 1,
    target: 'self',
    description: '방어도 +7. 무작위 카드 1장 소멸.',
    effects: [
      { kind: 'block', amount: 7 },
      { kind: 'exhaust_random_hand' },
    ],
  },
  warcry: {
    id: 'warcry',
    name: '전술적 드로우',
    type: 'skill',
    rarity: 'common',
    cost: 0,
    target: 'self',
    description: '1장 드로우. 무작위 카드 1장 소멸.',
    effects: [
      { kind: 'draw', amount: 1 },
      { kind: 'exhaust_random_hand' },
    ],
    exhaust: true,
  },

  // ── Uncommon ──
  dropkick: {
    id: 'dropkick',
    name: '돌진',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    target: 'enemy',
    description: '5 데미지. 직전이 방어카드면 에너지 +1.',
    effects: [
      { kind: 'damage', amount: 5 },
      { kind: 'conditional', condition: { kind: 'after_type', type: 'skill' }, then: [{ kind: 'energy', amount: 1 }] },
    ],
  },
  uppercut: {
    id: 'uppercut',
    name: '쇄파격',
    type: 'attack',
    rarity: 'uncommon',
    cost: 2,
    target: 'enemy',
    description: '13 데미지. 취약 +1. 약화 +1.',
    effects: [
      { kind: 'damage', amount: 13 },
      { kind: 'apply_enemy', status: 'vulnerable', amount: 1 },
      { kind: 'apply_enemy', status: 'weak', amount: 1 },
    ],
  },
  bloodletting: {
    id: 'bloodletting',
    name: '기세',
    type: 'skill',
    rarity: 'uncommon',
    cost: 0,
    target: 'self',
    description: 'HP -3. 에너지 +2.',
    effects: [
      { kind: 'lose_hp', amount: 3 },
      { kind: 'energy', amount: 2 },
    ],
  },
  ghostly_armor: {
    id: 'ghostly_armor',
    name: '검무',
    type: 'skill',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '방어도 +10.',
    effects: [{ kind: 'block', amount: 10 }],
    ethereal: true,
  },
  inflame: {
    id: 'inflame',
    name: '검의 정수',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '힘 +2.',
    effects: [{ kind: 'apply_self', status: 'strength', amount: 2 }],
  },
  rage: {
    id: 'rage',
    name: '재생의 숨결',
    type: 'skill',
    rarity: 'uncommon',
    cost: 0,
    target: 'self',
    description: '재생 +3. 소멸.',
    exhaust: true,
    effects: [{ kind: 'apply_self', status: 'regen', amount: 3 }],
  },
  metallicize_card: {
    id: 'metallicize_card',
    name: '철벽의 검',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '턴 종료 시 방어도 +3.',
    effects: [{ kind: 'apply_self', status: 'metallicize', amount: 3 }],
  },
  mugeukdo: {
    id: 'mugeukdo',
    name: '탐식의 검',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    target: 'enemy',
    description: '10 데미지. 처치 시 영구 데미지 +3.',
    effects: [{ kind: 'damage', amount: 10 }],
    exhaust: true,
    scaling: { kind: 'on_kill', amount: 3 },
  },
  chain_release: {
    id: 'chain_release',
    name: '속박 해방',
    type: 'power',
    rarity: 'uncommon',
    cost: 1,
    target: 'self',
    description: '카드 소멸 시 힘 +1.',
    effects: [{ kind: 'apply_self', status: 'on_exhaust_str', amount: 1 }],
  },

  // ── Rare (1차 각성기) ──
  bludgeon: {
    id: 'bludgeon',
    name: '폭풍의 검',
    type: 'attack',
    rarity: 'rare',
    cost: 3,
    target: 'enemy',
    description: '32 데미지. 약화 +1. 유지.',
    effects: [{ kind: 'damage', amount: 32 }, { kind: 'apply_enemy', status: 'weak', amount: 1 }],
    retain: true,
  },
  demon_form: {
    id: 'demon_form',
    name: '전투의 눈',
    type: 'power',
    rarity: 'rare',
    cost: 2,
    target: 'self',
    description: '턴 시작 시 힘 +2. 선천.',
    effects: [{ kind: 'apply_self', status: 'ritual', amount: 2 }],
    innate: true,
  },
  feed: {
    id: 'feed',
    name: '과잉 학살',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'enemy',
    description: 'HP -5. 22 데미지.',
    effects: [
      { kind: 'lose_hp', amount: 5 },
      { kind: 'damage', amount: 22 },
    ],
  },
  immolate: {
    id: 'immolate',
    name: '지옥의 화염',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 모든 적에게 21 데미지. 2코)
    type: 'attack', rarity: 'rare', cost: 2, target: 'all_enemies', exhaust: true,
    description: '모든 적에게 30 데미지. 소멸.',
    effects: [{ kind: 'damage_all', amount: 30 }],
  },
  reaper: {
    id: 'reaper',
    name: '사신의 낫',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'all_enemies',
    description: '모든 적에게 12 데미지. 8 회복. 소멸.',
    effects: [{ kind: 'damage_all', amount: 12 }, { kind: 'heal', amount: 8 }],
    exhaust: true,
  },

  // ── 검사 콤보 시너지 ─────────────────────────────────────
  chain_slash: {
    id: 'chain_slash',
    name: '연계 베기',
    type: 'attack',
    rarity: 'common',
    cost: 1,
    target: 'enemy',
    description: '5 데미지. 이번 턴 2번째 이후 카드면 +7 데미지.',
    effects: [
      { kind: 'damage', amount: 5 },
      { kind: 'conditional', condition: { kind: 'nth_or_more', n: 2 }, then: [{ kind: 'damage', amount: 7 }] },
    ],
  },
  lingering_image: {
    id: 'lingering_image',
    name: '잔영참',
    type: 'attack',
    rarity: 'uncommon',
    cost: 1,
    target: 'enemy',
    description: '9 데미지. 직전이 공격이면 +6 데미지.',
    effects: [
      { kind: 'damage', amount: 9 },
      { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 6 }] },
    ],
  },
  thousand_cuts: {
    id: 'thousand_cuts',
    name: '천 번의 칼날',
    type: 'attack',
    rarity: 'rare',
    cost: 2,
    target: 'enemy',
    description: '데미지 = 3 × 이번 전투 누적 공격 수.',
    effects: [{ kind: 'damage_per_attack', amount: 3 }],
  },

  // ── 풀 확장 (검사) ────────────────────────────────────────
  twin_slash: {
    id: 'twin_slash',
    name: '이중 베기',
    type: 'attack', rarity: 'common', cost: 1, target: 'enemy',
    description: '5 데미지 2회.',
    effects: [{ kind: 'damage', amount: 5, times: 2 }],
  },
  sword_phantom: {
    id: 'sword_phantom',
    name: '검의 환영',
    type: 'attack', rarity: 'uncommon', cost: 1, target: 'enemy',
    description: '7 데미지. 직전이 방어카드면 +5 데미지.',
    effects: [
      { kind: 'damage', amount: 7 },
      { kind: 'conditional', condition: { kind: 'after_type', type: 'skill' }, then: [{ kind: 'damage', amount: 5 }] },
    ],
  },
  infinite_cut: {
    id: 'infinite_cut',
    name: '삼연참',
    // 같은 직업의 다른 카드와 숫자만 다르던 것을 다른 효과로 (2026-12-11, 전: 5 데미지 3회. 2코)
    type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy',
    description: '5 데미지 3회. 이번 턴 3번째 이상 카드면 2회 더.',
    effects: [{ kind: 'damage', amount: 5, times: 3 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 5, times: 2 }] }],
  },
  awakening: {
    id: 'awakening',
    name: '각성',
    type: 'skill', rarity: 'uncommon', cost: 1, target: 'self',
    description: '힘 +3. 소멸.',
    effects: [{ kind: 'apply_self', status: 'strength', amount: 3 }],
    exhaust: true,
  },
  demon_one_slash: {
    id: 'demon_one_slash',
    name: '멸검',
    type: 'attack', rarity: 'rare', cost: 2, target: 'enemy',
    description: '28 데미지. 처치 시 영구 데미지 +4. 소멸.',
    effects: [{ kind: 'damage', amount: 28 }],
    exhaust: true,
    scaling: { kind: 'on_kill', amount: 4 },
  },
  indomitable: {
    id: 'indomitable',
    name: '불굴',
    type: 'power',
    rarity: 'rare',
    cost: 2,
    target: 'self',
    description: '금속화 +5. 선천.',
    effects: [{ kind: 'apply_self', status: 'metallicize', amount: 5 }],
    innate: true,
  },
  second_wind: {
    id: 'second_wind',
    name: '재정비',
    type: 'skill',
    rarity: 'rare',
    cost: 1,
    target: 'self',
    description: '방어도 +12. 카드 1장 드로우.',
    effects: [
      { kind: 'block', amount: 12 },
      { kind: 'draw', amount: 1 },
    ],
  },

  // ── 11주차 (검사) ────────────────────────────────────────
  // 발도: 공격 다음에 내면 제 자리를 채우는 0코스트 공격 — 연계를 잇고 검혼·천 번의 칼날 횟수를 늘린다.
  quick_draw: {
    id: 'quick_draw',
    name: '발도',
    type: 'attack', rarity: 'uncommon', cost: 0, target: 'enemy',
    description: '4 데미지. 직전이 공격이면 1장 드로우.',
    effects: [
      { kind: 'damage', amount: 4 },
      { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'draw', amount: 1 }] },
    ],
  },
  // 마무리 일섬: 손에 들고 있다가 그 턴 세 번째 이후에 내는 마무리 — 유지라서 조건이 맞는 턴을 기다릴 수 있다.
  final_flash: {
    id: 'final_flash',
    name: '마무리 일섬',
    type: 'attack', rarity: 'rare', cost: 1, target: 'enemy',
    description: '6 데미지. 이번 턴 3번째 이후 카드면 +10 데미지. 유지.',
    effects: [
      { kind: 'damage', amount: 6 },
      { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 10 }] },
    ],
    retain: true,
  },
};

// Merge all character cards into CARD_DEFS so getEffectiveDef works universally
Object.assign(CARD_DEFS, GUNNER_CARD_DEFS, FIGHTER_CARD_DEFS, MAGICIAN_CARD_DEFS, PRIEST_CARD_DEFS, THIEF_CARD_DEFS, SUMMONER_CARD_DEFS, ENGINEER_CARD_DEFS, GAMBLER_CARD_DEFS, BLOOD_MAGE_CARD_DEFS, KNIGHT_CARD_DEFS, BARD_CARD_DEFS);

export const CARD_LIST = Object.values(CARD_DEFS).filter(
  (c) => !c.id.startsWith('g_') && !c.id.startsWith('f_') && !c.id.startsWith('m_') && !c.id.startsWith('p_') && !c.id.startsWith('t_') && !c.id.startsWith('s_') && !c.id.startsWith('n_') && !c.id.startsWith('b_') && !c.id.startsWith('v_') && !c.id.startsWith('k_') && !c.id.startsWith('r_'),
);
export const COMMON_CARDS   = CARD_LIST.filter((c) => c.rarity === 'common');
export const UNCOMMON_CARDS = CARD_LIST.filter((c) => c.rarity === 'uncommon');
export const RARE_CARDS     = CARD_LIST.filter((c) => c.rarity === 'rare');

// Upgrade overrides — only fields that change
const UPGRADE_MAP: Record<string, Partial<CardDef>> = {
  strike:           { name: '검격+',          description: '9 데미지.',                          effects: [{ kind: 'damage', amount: 9 }] },
  defend:           { name: '가드+',          description: '방어도 +9.',                         effects: [{ kind: 'block', amount: 9 }] },
  bash:             { name: '찌르기+',      description: '10 데미지. 취약 +3.',                effects: [{ kind: 'damage', amount: 10 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 3 }] },
  cleave:           { name: '회전 참격+',  description: '모든 적에게 11 데미지.',              effects: [{ kind: 'damage_all', amount: 11 }] },
  twin_strike:      { name: '올려치기+',   description: '7 데미지를 두 번.',                   effects: [{ kind: 'damage', amount: 7, times: 2 }] },
  pommel_strike:    { name: '질풍참+', description: '10 데미지. 2장 드로우.',              effects: [{ kind: 'damage', amount: 10 }, { kind: 'draw', amount: 2 }] },
  thunderclap:      { name: '화염참+',        description: '모든 적에게 7 데미지. 화상 +3.',     effects: [{ kind: 'damage_all', amount: 7 }, { kind: 'apply_all', status: 'burn', amount: 3 }] },
  heavy_blade:      { name: '강타+',   description: '24 데미지.',                          effects: [{ kind: 'damage', amount: 24 }] },
  iron_wave:        { name: '십자 베기+',  description: '7 데미지. 방어도 +7. 직전이 공격이면 1장 드로우.', effects: [{ kind: 'damage', amount: 7 }, { kind: 'block', amount: 7 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'draw', amount: 1 }] }] },
  shrug_it_off:     { name: '월광 방어+',        description: '방어도 +11. 1장 드로우.',            effects: [{ kind: 'block', amount: 11 }, { kind: 'draw', amount: 1 }] },
  flex: { name: '전의 고양+', description: '1장 드로우. 이번 턴 첫 카드면 힘 +3. 소멸.', effects: [{ kind: 'draw', amount: 1 }, { kind: 'conditional', condition: { kind: 'first_this_turn' }, then: [{ kind: 'apply_self', status: 'strength', amount: 3 }] }] },
  true_grit:        { name: '갈라치기+',          description: '방어도 +9. 무작위 카드 1장 소멸.',   effects: [{ kind: 'block', amount: 9 }, { kind: 'exhaust_random_hand' }] },
  warcry:           { name: '전술적 드로우+',          description: '2장 드로우. 무작위 카드 1장 소멸.', effects: [{ kind: 'draw', amount: 2 }, { kind: 'exhaust_random_hand' }] },
  dropkick:         { name: '돌진+',     description: '8 데미지. 직전이 방어카드면 에너지 +1.', effects: [{ kind: 'damage', amount: 8 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'skill' }, then: [{ kind: 'energy', amount: 1 }] }] },
  uppercut:         { name: '쇄파격+',description: '15 데미지. 취약 +2. 약화 +2.',        effects: [{ kind: 'damage', amount: 15 }, { kind: 'apply_enemy', status: 'vulnerable', amount: 2 }, { kind: 'apply_enemy', status: 'weak', amount: 2 }] },
  bloodletting:     { name: '기세+',        description: 'HP -2. 에너지 +3.',                  effects: [{ kind: 'lose_hp', amount: 2 }, { kind: 'energy', amount: 3 }] },
  ghostly_armor:    { name: '검무+',     description: '방어도 +13.',                         effects: [{ kind: 'block', amount: 13 }] },
  inflame:          { name: '검의 정수+',          description: '힘 +3.',                              effects: [{ kind: 'apply_self', status: 'strength', amount: 3 }] },
  rage:             { name: '재생의 숨결+',          description: '재생 +5. 소멸.',                            effects: [{ kind: 'apply_self', status: 'regen', amount: 5 }] },
  metallicize_card: { name: '철벽의 검+',  description: '턴 종료 시 방어도 +4.',              effects: [{ kind: 'apply_self', status: 'metallicize', amount: 4 }] },
  mugeukdo:         { name: '탐식의 검+',         description: '13 데미지. 처치 시 영구 데미지 +5.',  effects: [{ kind: 'damage', amount: 13 }], scaling: { kind: 'on_kill', amount: 5 } },
  chain_release:    { name: '속박 해방+',      description: '카드 소멸 시 힘 +2.',                  effects: [{ kind: 'apply_self', status: 'on_exhaust_str', amount: 2 }] },
  bludgeon:         { name: '폭풍의 검+',           description: '42 데미지. 약화 +2. 유지.',       effects: [{ kind: 'damage', amount: 42 }, { kind: 'apply_enemy', status: 'weak', amount: 2 }] },
  demon_form:       { name: '전투의 눈+',                   description: '턴 시작 시 힘 +3. 선천.',         effects: [{ kind: 'apply_self', status: 'ritual', amount: 3 }] },
  feed:             { name: '과잉 학살+',             description: 'HP -3. 28 데미지.',                effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'damage', amount: 28 }] },
  immolate: { name: '지옥의 화염+', description: '모든 적에게 38 데미지. 소멸.', effects: [{ kind: 'damage_all', amount: 38 }] },
  reaper:           { name: '사신의 낫+',                      description: '모든 적에게 16 데미지. 12 회복.',  effects: [{ kind: 'damage_all', amount: 16 }, { kind: 'heal', amount: 12 }] },
  // 콤보 시너지
  chain_slash:      { name: '연계 베기+',     description: '7 데미지. 이번 턴 2번째 이후 카드면 +9 데미지.',
                      effects: [{ kind: 'damage', amount: 7 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 2 }, then: [{ kind: 'damage', amount: 9 }] }] },
  lingering_image:  { name: '잔영참+',          description: '12 데미지. 직전이 공격이면 +9 데미지.',
                      effects: [{ kind: 'damage', amount: 12 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'damage', amount: 9 }] }] },
  thousand_cuts:    { name: '천 번의 칼날+',        description: '데미지 = 4 × 이번 전투 누적 공격 수.',
                      effects: [{ kind: 'damage_per_attack', amount: 4 }] },
  // 풀 확장
  twin_slash:       { name: '이중 베기+',     description: '6 데미지 2회.',                       effects: [{ kind: 'damage', amount: 6, times: 2 }] },
  sword_phantom:    { name: '검의 환영+',     description: '9 데미지. 직전이 방어카드면 +7 데미지.',
                      effects: [{ kind: 'damage', amount: 9 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'skill' }, then: [{ kind: 'damage', amount: 7 }] }] },
  infinite_cut: { name: '삼연참+', description: '6 데미지 3회. 이번 턴 3번째 이상 카드면 2회 더.', effects: [{ kind: 'damage', amount: 6, times: 3 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 6, times: 2 }] }] },
  awakening:        { name: '각성+',          description: '힘 +5. 소멸.',                        effects: [{ kind: 'apply_self', status: 'strength', amount: 5 }] },
  demon_one_slash:  { name: '멸검+',      description: '36 데미지. 처치 시 영구 데미지 +5. 소멸.',
                      effects: [{ kind: 'damage', amount: 36 }], scaling: { kind: 'on_kill', amount: 5 } },
  indomitable:    { name: '불굴+',         description: '금속화 +7. 선천.',                effects: [{ kind: 'apply_self', status: 'metallicize', amount: 7 }] },
  second_wind:    { name: '재정비+',       description: '방어도 +16. 카드 1장 드로우.',    effects: [{ kind: 'block', amount: 16 }, { kind: 'draw', amount: 1 }] },
  // 11주차
  quick_draw:     { name: '발도+',         description: '7 데미지. 직전이 공격이면 1장 드로우.',
                    effects: [{ kind: 'damage', amount: 7 }, { kind: 'conditional', condition: { kind: 'after_type', type: 'attack' }, then: [{ kind: 'draw', amount: 1 }] }] },
  final_flash:    { name: '마무리 일섬+',   description: '8 데미지. 이번 턴 3번째 이후 카드면 +13 데미지. 유지.',
                    effects: [{ kind: 'damage', amount: 8 }, { kind: 'conditional', condition: { kind: 'nth_or_more', n: 3 }, then: [{ kind: 'damage', amount: 13 }] }] },
};

import type { CardInstance } from '../types';

export function getEffectiveDef(card: CardInstance): CardDef {
  let def: CardDef;
  if (card.defId.startsWith('g_')) {
    def = gunnerGetEffectiveDef(card);
  } else if (card.defId.startsWith('f_')) {
    def = fighterGetEffectiveDef(card);
  } else if (card.defId.startsWith('m_')) {
    def = magicianGetEffectiveDef(card);
  } else if (card.defId.startsWith('p_')) {
    def = priestGetEffectiveDef(card);
  } else if (card.defId.startsWith('t_')) {
    def = thiefGetEffectiveDef(card);
  } else if (card.defId.startsWith('s_')) {
    def = summonerGetEffectiveDef(card);
  } else if (card.defId.startsWith('n_')) {
    def = engineerGetEffectiveDef(card);
  } else if (card.defId.startsWith('b_')) {
    def = gamblerGetEffectiveDef(card);
  } else if (card.defId.startsWith('v_')) {
    def = bloodMageGetEffectiveDef(card);
  } else if (card.defId.startsWith('k_')) {
    def = knightGetEffectiveDef(card);
  } else if (card.defId.startsWith('r_')) {
    def = bardGetEffectiveDef(card);
  } else {
    const base = CARD_DEFS[card.defId];
    if (!card.upgraded) {
      def = base;
    } else {
      const up = UPGRADE_MAP[card.defId];
      def = up ? { ...base, ...up } : base;
    }
  }
  if ((card.upgraded ?? 0) >= 2 && !card.defId.startsWith('b_') && !card.defId.startsWith('v_') && !card.defId.startsWith('k_') && !card.defId.startsWith('r_')) def = applyPlusPlus(def);
  // 언어 적용은 여기 한 곳에서. UI 56곳이 전부 이 함수를 거친다.
  def = { ...def, name: tName(def.name), description: tDesc(def.description) };
  return applyMastery(applySeal(applyScaling(card, def), card.seal), card);
}

/**
 * 강화 안 된 카드 하나의 정의를 화면 언어로. 보상·상점·도감처럼 아직 덱에 없는
 * 카드를 그릴 때 쓴다 — CARD_DEFS[id]를 바로 그리면 영어 모드에서도 한국어가 나온다.
 */
export function cardDef(defId: string): CardDef {
  return getEffectiveDef({ uid: '', defId });
}

// ── 이중 강화 (++) 일괄 적용 ─────────────────────────────────────
export { applyPlusPlus } from './plusplus';

// 영구 데미지는 scaling 카드가 쌓거나(쓸 때마다/처치 시) 무한 던전 단련 보상이 준다 (2026-12-01).
// 설명 끝에 "(현재 +N)"을 붙여 덱 보기에서도 얼마나 키웠는지 보인다.
function applyScaling(card: CardInstance, def: CardDef): CardDef {
  const bonus = card.bonusDamage ?? 0;
  if (bonus === 0) return def;
  return {
    ...def,
    effects: def.effects.map((e) => {
      if (e.kind === 'damage') return { ...e, amount: e.amount + bonus };
      if (e.kind === 'damage_all') return { ...e, amount: e.amount + bonus };
      return e;
    }),
    description: `${def.description} (${t('현재')} +${bonus})`,
  };
}

export function canUpgrade(card: CardInstance): boolean {
  if (card.defId.startsWith('g_')) return canUpgradeGunner(card);
  if (card.defId.startsWith('f_')) return canUpgradeFighter(card);
  if (card.defId.startsWith('m_')) return canUpgradeMagician(card);
  if (card.defId.startsWith('p_')) return canUpgradePriest(card);
  if (card.defId.startsWith('t_')) return canUpgradeThief(card);
  if (card.defId.startsWith('s_')) return canUpgradeSummoner(card);
  if (card.defId.startsWith('n_')) return canUpgradeEngineer(card);
  if (card.defId.startsWith('b_')) return canUpgradeGambler(card);
  if (card.defId.startsWith('v_')) return canUpgradeBloodMage(card);
  if (card.defId.startsWith('k_')) return canUpgradeKnight(card);
  if (card.defId.startsWith('r_')) return canUpgradeBard(card);
  return (card.upgraded ?? 0) < 2 && card.defId in UPGRADE_MAP;
}
