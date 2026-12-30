import { tName } from '../i18n';
import { tDesc } from '../i18n-desc';
import { isRelicReleased } from '../release';
import { ALT_TUNING as ALT } from './alt-starts';
import type { RelicDef } from '../types';

export const RELIC_DEFS: Record<string, RelicDef> = {
  burning_blood: {
    id: 'burning_blood',
    name: '전사의 붕대',
    description: '매 턴 시작 시 HP 2 회복.',
    rarity: 'starter',
  },
  vajra: {
    id: 'vajra',
    name: '무쇠 팔찌',
    description: '전투 시작 시 힘 +1.',
    rarity: 'common',
  },
  anchor: {
    id: 'anchor',
    name: '방벽 말뚝',
    description: '전투 시작 시 방어도 +10.',
    rarity: 'common',
  },
  bag_of_marbles: {
    id: 'bag_of_marbles',
    name: '모래 주머니',
    description: '매 턴 시작 시 모든 적에게 취약 +1.',
    // 총잡이 시작 유물이자 보상 유물. 커먼인데 다른 직업이 주우면 커먼 중 혼자 +16%p였다 (2026-12-11) — 레어로.
    // 보상에서 아예 빼 보니(시작 유물로만) 취약을 걸 수단이 적은 성직자가 A5 -7.5%p로 무너졌다.
    rarity: 'rare',
  },
  pen_nib: {
    id: 'pen_nib',
    name: '열 번째 매듭',
    description: '매 10번째 공격은 데미지 2배.',
    rarity: 'uncommon',
  },
  blood_vial: {
    id: 'blood_vial',
    name: '작은 생명수',
    description: '전투 종료 시 추가로 4 회복.',
    rarity: 'common',
  },
  oddly_smooth_stone: {
    id: 'oddly_smooth_stone',
    name: '강가 조약돌',
    description: '전투 시작 시 민첩 +2.',
    rarity: 'common',
  },
  meat_on_the_bone: {
    id: 'meat_on_the_bone',
    name: '말린 육포',
    description: '전투 종료 시 HP가 50% 이하면 18 회복.',
    rarity: 'uncommon',
  },
  fighting_spirit: {
    id: 'fighting_spirit',
    name: '투혼',
    description: '전투 시작 시 힘 +1. 5턴째부터 매 턴 힘 +1.',
    rarity: 'starter',
  },
  mage_orb: {
    id: 'mage_orb',
    name: '마탑의 결정',
    description: '매 턴 시작 시 무작위 적에게 데미지(4, 4턴째부터 +1), HP +2 회복.',
    rarity: 'starter',
  },
  holy_chalice: {
    id: 'holy_chalice',
    name: '성배',
    description: '전투 시작 시 재생 +3. 재생이 소모되지 않는다.',
    rarity: 'starter',
  },

  // ── 시그니처 (캐릭터별 두 번째 시작 유물) ──
  gwihon_charm: {
    id: 'gwihon_charm',
    name: '검혼',
    description: '5번째 공격마다 +6 데미지.',
    rarity: 'starter',
  },
  gunner_magazine: {
    id: 'gunner_magazine',
    name: '탄창',
    description: '공격 카드 3회 사용마다 힘 +1, 카드 1장 드로우. 매 턴 시작 시 HP 2 회복.',
    rarity: 'starter',
  },
  one_mind_belt: {
    id: 'one_mind_belt',
    name: '일심',
    description: '한 턴에 카드 3장 이상 사용 시 힘 +1 (턴당 1회).',
    rarity: 'starter',
  },
  elemental_resonance: {
    id: 'elemental_resonance',
    name: '원소 공명',
    description: '방어 카드 사용 시 카드 1장 드로우, 방어도 +3 (턴당 1회).',
    rarity: 'starter',
  },
  holy_seal: {
    id: 'holy_seal',
    name: '신성한 인장',
    description: '회복/재생이 발동할 때 방어도 +2.',
    rarity: 'starter',
  },
  venom_fang: {
    id: 'venom_fang',
    name: '독니',
    description: '매 턴 첫 공격이 적에게 중독 +5. 매 턴 시작 시 HP 2 회복.',
    rarity: 'starter',
  },
  spirit_contract: {
    id: 'spirit_contract',
    name: '정령 계약서',
    description: 'power 카드 사용 시 방어도 +3. 매 턴 시작 시 HP 2 회복.',
    rarity: 'starter',
  },
  drone_core: {
    id: 'drone_core',
    name: '드론 코어',
    description: 'power 카드 사용 시 랜덤 적에게 4 데미지, 방어도 +4.',
    rarity: 'starter',
  },
  energy_battery: {
    id: 'energy_battery',
    name: '에너지 배터리',
    description: '매 턴 시작 시 HP 2 회복.',
    rarity: 'starter',
  },
  lucky_coin: {
    id: 'lucky_coin',
    name: '행운의 동전',
    description: '매 턴 시작 시 HP 2 회복.',
    rarity: 'starter',
  },
  gamblers_instinct: {
    id: 'gamblers_instinct',
    name: '갬블러의 직감',
    description: '전투 시작 시 1장 드로우, 힘 +1.',
    rarity: 'starter',
  },
  blood_chalice: {
    id: 'blood_chalice',
    name: '피의 성배',
    description: '매 턴 시작 시 HP 1 회복.',
    rarity: 'starter',
  },
  hemomancy_core: {
    id: 'hemomancy_core',
    name: '혈술의 핵',
    description: 'HP를 잃는 카드 사용 시 방어도 +3 (턴당 1회).',
    rarity: 'starter',
  },
  knight_crest: {
    id: 'knight_crest',
    name: '기사의 문장',
    description: '매 턴 시작 시 HP 2 회복.',
    rarity: 'starter',
  },
  tower_shield: {
    id: 'tower_shield',
    name: '탑 방패',
    description: '전투 시작 시 견고 +50 (턴이 넘어가도 방어도의 50%가 남는다).',
    rarity: 'starter',
  },
  // 음유시인 (2026-12-10). 수치는 combat/effects.ts OLD_LUTE_DAMAGE·fireChord
  old_lute: {
    id: 'old_lute',
    name: '낡은 류트',
    description: '화음을 완성할 때마다 HP 4 회복, 모든 적에게 4 데미지.',
    rarity: 'starter',
  },
  tuning_fork: {
    id: 'tuning_fork',
    name: '조율 소리굽쇠',
    description: '화음을 완성하면 에너지 +1 (턴마다 한 번).',
    rarity: 'starter',
  },
  // ── 두 번째 시작 유물 열둘 (2026-12-30, content/alt-starts.ts) — 숫자는 ALT_TUNING ──
  riposte_hilt: {
    id: 'riposte_hilt',
    name: '응수의 칼자루',
    get description() { return `직전이 방어 카드면 공격 데미지 +${ALT.riposte}.`; },
    rarity: 'starter',
  },
  snipers_scope: {
    id: 'snipers_scope',
    name: '저격 조준경',
    get description() { return `매 턴 첫 공격 카드 데미지 +${ALT.sniper}. 매 턴 시작 시 HP 2 회복.`; },
    rarity: 'starter',
  },
  bramble_band: {
    id: 'bramble_band',
    name: '가시나무 띠',
    get description() { return `방어 카드를 사용할 때마다 가시 +${ALT.bramble}.`; },
    rarity: 'starter',
  },
  undying_ember: {
    id: 'undying_ember',
    name: '꺼지지 않는 잉걸',
    get description() { return `매 턴 첫 공격이 맞힌 적에게 화상 +${ALT.ember}.`; },
    rarity: 'starter',
  },
  verdict_scripture: {
    id: 'verdict_scripture',
    name: '징벌의 성구',
    get description() { return `회복/재생이 발동할 때마다 무작위 적에게 ${ALT.verdict} 데미지.`; },
    rarity: 'starter',
  },
  shuriken_pouch: {
    id: 'shuriken_pouch',
    name: '표창 주머니',
    get description() { return `한 턴에 카드를 3장째 사용하면 무작위 적에게 ${ALT.shuriken} 데미지, 카드 1장 드로우. 매 턴 시작 시 HP 2 회복.`; },
    rarity: 'starter',
  },
  offering_altar: {
    id: 'offering_altar',
    name: '공물 제단',
    get description() { return `카드가 소멸할 때마다 방어도 +${ALT.altarBlock}, 무작위 적에게 ${ALT.altarDmg} 데미지.`; },
    rarity: 'starter',
  },
  manual_controller: {
    id: 'manual_controller',
    name: '수동 조종기',
    get description() { return '매 턴 첫 공격 카드를 사용하면 배치된 모든 드론 즉시 1회 발사.'; },
    rarity: 'starter',
  },
  roulette_ball: {
    id: 'roulette_ball',
    name: '룰렛 구슬',
    get description() { return `🎲 ${ALT.rouletteAt} 이상이 나온 턴에는 에너지 +1.`; },
    rarity: 'starter',
  },
  blood_bell: {
    id: 'blood_bell',
    name: '핏방울 종',
    get description() { return `HP를 잃는 카드를 사용할 때마다 모든 적에게 ${ALT.bell} 데미지.`; },
    rarity: 'starter',
  },
  cavalry_lance: {
    id: 'cavalry_lance',
    name: '기병창',
    get description() { return `방어도가 ${ALT.lanceAt} 이상이면 공격 데미지 +${ALT.lance}.`; },
    rarity: 'starter',
  },
  wind_chime: {
    id: 'wind_chime',
    name: '작은 풍경',
    get description() { return `선율을 이을 때마다 무작위 적에게 ${ALT.chime} 데미지.`; },
    rarity: 'starter',
  },

  // ── Common ──
  frozen_dart: {
    id: 'frozen_dart',
    name: '얼린 표창',
    description: '전투 시작 시 모든 적에게 약화 +1.',
    rarity: 'common',
  },
  thick_hide: {
    id: 'thick_hide',
    name: '단단한 가죽',
    description: '전투 시작 시 금속화 +2 (턴 종료 시 방어도 +2).',
    rarity: 'common',
  },
  holy_charm: {
    id: 'holy_charm',
    name: '신성한 부적',
    description: '전투 시작 시 카드 3장 추가로 드로우.',
    rarity: 'common',
  },

  lucky_die: {
    id: 'lucky_die',
    name: '행운의 주사위',
    description: '전투 시작 시 에너지 +1.',
    rarity: 'common',
  },
  spiked_armor: {
    id: 'spiked_armor',
    name: '가시 갑옷',
    description: '전투 시작 시 가시 +3.',
    rarity: 'common',
  },
  sturdy_boots: {
    id: 'sturdy_boots',
    name: '견고한 장화',
    description: '전투 시작 시 방어도 +5. HP가 절반 이하면 대신 방어도 +15.',
    rarity: 'common',
  },
  kinetic_belt: {
    id: 'kinetic_belt',
    name: '운동 벨트',
    description: '전투 시작 시 민첩 +1, 카드 1장 드로우.',
    rarity: 'common',
  },

  // ── Uncommon ──
  rich_seal: {
    id: 'rich_seal',
    name: '부유한 상인의 인장',
    description: '전투 승리 시 골드 +15.',
    rarity: 'uncommon',
  },
  herb_pouch: {
    id: 'herb_pouch',
    name: '약초 주머니',
    description: '전투 종료 시 추가로 3 회복. 엘리트·보스를 이기면 최대 HP +1.',
    rarity: 'uncommon',
  },
  fury_banner: {
    id: 'fury_banner',
    name: '격노의 깃발',
    description: '전투 시작 시 힘 +1. HP가 절반 이하면 대신 힘 +3.',
    rarity: 'uncommon',
  },
  soul_lantern: {
    id: 'soul_lantern',
    name: '영혼의 등불',
    description: '매 턴 시작 시 HP 2 회복.',
    rarity: 'uncommon',
  },
  phoenix_feather: {
    id: 'phoenix_feather',
    name: '불사조 깃털',
    description: '전투 시작 시 재생 +5.',
    rarity: 'uncommon',
  },
  golden_chip: {
    id: 'golden_chip',
    name: '황금 칩',
    description: '전투 시작 시 방어도 +12, 민첩 +1.',
    rarity: 'uncommon',
  },
  storm_banner: {
    id: 'storm_banner',
    name: '폭풍의 깃발',
    description: '짝수 턴 시작 시 방어도 +3.',
    rarity: 'uncommon',
  },

  // ── Rare ──
  hourglass: {
    id: 'hourglass',
    name: '시간의 모래시계',
    description: '매 턴 시작 시 카드 1장 추가로 드로우.',
    rarity: 'rare',
  },
  demon_seal: {
    id: 'demon_seal',
    name: '악마의 인장',
    description: '짝수 턴 시작 시 힘 +1.',
    rarity: 'rare',
  },
  eternal_hourglass: {
    id: 'eternal_hourglass',
    name: '영원한 모래시계',
    description: '짝수 턴 시작 시 카드 1장 추가로 드로우, 에너지 +1.',
    rarity: 'rare',
  },
  storm_core: {
    id: 'storm_core',
    name: '폭풍의 핵',
    description: '매 턴 시작 시 무작위 적에게 6 데미지.',
    rarity: 'rare',
  },
  champion_belt: {
    id: 'champion_belt',
    name: '투기장 허리띠',
    description: '전투 시작 시 힘 +1, 민첩 +1.',
    rarity: 'rare',
  },

  // ── Elite relics (shared) ──
  war_drum: {
    id: 'war_drum',
    name: '전쟁의 북',
    description: '전투 시작 시 모든 적에게 약화 +1, 취약 +1.',
    rarity: 'elite',
  },
  trophy_necklace: {
    id: 'trophy_necklace',
    name: '전리품 목걸이',
    description: '전투 승리 시 HP 8 회복, 골드 +12.',
    rarity: 'elite',
  },

  // ── Elite relics (class-specific) ──
  master_scabbard: {
    id: 'master_scabbard',
    name: '명검의 칼집',
    description: '전투 시작 시 힘 +2, 카드 1장 드로우.',
    rarity: 'elite',
    forClass: 'swordmaster',
  },
  incendiary_round: {
    id: 'incendiary_round',
    name: '소이탄',
    description: '매 턴 시작 시 모든 적에게 화상 +2.',
    rarity: 'elite',
    forClass: 'gunner',
  },
  iron_gauntlet: {
    id: 'iron_gauntlet',
    name: '철권 장갑',
    description: '전투 시작 시 가시 +4, 방어도 +8.',
    rarity: 'elite',
    forClass: 'fighter',
  },
  arcane_focus: {
    id: 'arcane_focus',
    name: '비전 집중',
    description: '전투 시작 시 모든 적에게 취약 +2, 카드 1장 드로우.',
    rarity: 'elite',
    forClass: 'magician',
  },
  blessed_water: {
    id: 'blessed_water',
    name: '축복의 성수',
    description: '전투 시작 시 재생 +3, 금속화 +2.',
    rarity: 'elite',
    forClass: 'priest',
  },
  lethal_poison: {
    id: 'lethal_poison',
    name: '치명적 독',
    description: '전투 시작 시 모든 적에게 중독 +8.',
    rarity: 'elite',
    forClass: 'thief',
  },
  soul_crystal: {
    id: 'soul_crystal',
    name: '영혼 수정',
    description: '전투 시작 시 에너지 +1, 방어도 +10.',
    rarity: 'elite',
    forClass: 'summoner',
  },
  prototype_chip: {
    id: 'prototype_chip',
    name: '시제품 칩',
    description: '전투 시작 시 경량 드론 배치 (6 데미지).',
    rarity: 'elite',
    forClass: 'engineer',
  },
  loaded_die: {
    id: 'loaded_die',
    name: '세공된 다이스',
    description: '전투 시작 시 힘 +2, 방어도 +4.',
    rarity: 'elite',
    forClass: 'gambler',
  },

  // ── Boss relics ──
  energy_core: {
    id: 'energy_core',
    name: '에너지 코어',
    description: '최대 에너지 +1. 최대 HP -6.',
    rarity: 'boss',
  },
  iron_will: {
    id: 'iron_will',
    name: '강철 의지',
    description: '전투 시작 시 힘 +1. 엘리트·보스 전투면 대신 힘 +3.',
    rarity: 'boss',
  },
  dragon_scale: {
    id: 'dragon_scale',
    name: '용의 비늘',
    description: '전투 시작 시 방어도 +20, 금속화 +3.',
    rarity: 'boss',
  },
  warriors_heart: {
    id: 'warriors_heart',
    name: '전사의 심장',
    description: '최대 HP +20.',
    rarity: 'boss',
  },
  doom_ring: {
    id: 'doom_ring',
    name: '파멸의 반지',
    description: '최대 에너지 +1. 덱에 상처 2장 추가.',
    rarity: 'boss',
  },
  adrenaline_surge: {
    id: 'adrenaline_surge',
    name: '아드레날린',
    description: '전투 시작 시 에너지 +2, 카드 2장 드로우.',
    rarity: 'boss',
  },
  thorn_mail: {
    id: 'thorn_mail',
    name: '보복의 갑주',
    description: '전투 시작 시 가시 +3, 금속화 +3.',
    rarity: 'rare',
  },
  frost_core: {
    id: 'frost_core',
    name: '서리의 핵',
    description: '짝수 턴 시작 시 무작위 적에게 약화 +1.',
    rarity: 'rare',
  },
  alchemist_kit: {
    id: 'alchemist_kit',
    name: '연금술사 가방',
    description: '전투 승리 시 50% 확률로 물약 1개.',
    rarity: 'rare',
  },
  battle_horn: {
    id: 'battle_horn',
    name: '전투 나팔',
    description: '공격 카드 5회마다 힘 +1.',
    rarity: 'rare',
  },
  titan_heart: {
    id: 'titan_heart',
    name: '거인의 심장',
    description: '전투 시작 시 힘 +1. 최대 HP +6.',
    rarity: 'boss',
  },
  eternal_flame: {
    id: 'eternal_flame',
    name: '영원한 불꽃',
    description: '매 턴 시작 시 HP 2 회복. 덱에 상처 1장 추가.',
    rarity: 'boss',
  },
  void_crown: {
    id: 'void_crown',
    name: '공허의 왕관',
    description: '매 턴 시작 시 카드 1장 추가로 드로우. 전투 시작 시 에너지 +1.',
    rarity: 'boss',
  },
  berserk_mask: {
    id: 'berserk_mask',
    name: '광전사의 가면',
    description: '전투 시작 시 힘 +3. 최대 HP -8.',
    rarity: 'boss',
  },
  spiked_shield: {
    id: 'spiked_shield',
    name: '못 박힌 방패',
    description: '전투 시작 시 방어도 +6, 가시 +2.',
    rarity: 'uncommon',
  },
  ember_stone: {
    id: 'ember_stone',
    name: '불씨 돌',
    description: '전투 시작 시 모든 적에게 화상 +4.',
    rarity: 'uncommon',
  },
  // ── 2026-11-30 추가: 공용 유물 8개 ──
  // "전투 시작 시 +X"가 대부분이라, 다른 시점(턴 시작·카드 사용·물약·전투 종료·
  // 피격·상점)에 걸리는 것으로 만들었다.
  //
  // 유물은 등급과 상관없이 공용 풀에서 고르게 뽑힌다. 그래서 풀 평균보다 약한
  // 유물을 넣으면 강한 유물(격노의 깃발 +25%p, 악마의 인장 +20%p)이 덜 나와 게임이
  // 어려워진다. 처음 넣었을 때 A0 평균이 53.2 → 50.6%였다 (유물만, 2000판).
  // 유물 값 = 그 유물을 모든 런에 처음부터 쥐여 준 A0 승률 − 안 쥐여 준 승률
  // (600판×10직업, 시드 9000000). 기존 풀 평균 +7.9%p (일반 5.7, 고급 8.7, 희귀 10.0).
  //   유물          처음 값  →  올린 뒤
  //   불씨 부적      +3.9   →  +11.1  (화상 1 → 2)
  //   단단한 장갑    +5.3   →  +11.5  (방어도 1 → 2)
  //   단골 증표      +4.0   →   +8.0  (할인 20 → 30%)
  //   물약 벨트      +3.5   →   +9.3  (방어도 5 → 10, 드로우 1 → 2)
  //   사냥꾼의 표식  +5.0   →  +11.0  (취약 2 → 3)
  //   박자기 +10.0, 거울 파편 +10.9, 전쟁 연대기 +15.1 — 처음부터 평균 이상.
  // 강한 셋만 넣으면 풀 영향이 없었고(53.57 → 53.55%), 약한 다섯이 낙폭 전부였다.
  ember_charm: {
    id: 'ember_charm',
    name: '불씨 부적',
    description: '매 턴 시작 시 무작위 적에게 화상 +2.',
    rarity: 'common',
  },
  steady_gloves: {
    id: 'steady_gloves',
    name: '단단한 장갑',
    description: '방어 카드를 사용할 때마다 방어도 +2.',
    rarity: 'common',
  },
  regulars_token: {
    id: 'regulars_token',
    name: '단골 증표',
    description: '상점 가격 30% 할인.',
    rarity: 'common',
  },
  metronome: {
    id: 'metronome',
    name: '박자기',
    description: '한 턴에 카드를 5장째 사용하면 에너지 +1.',
    rarity: 'uncommon',
  },
  potion_belt: {
    id: 'potion_belt',
    name: '물약 벨트',
    description: '물약을 사용할 때마다 방어도 +10, 카드 2장 드로우.',
    rarity: 'uncommon',
  },
  hunters_mark: {
    id: 'hunters_mark',
    name: '사냥꾼의 표식',
    description: '엘리트·보스 전투 시작 시 모든 적에게 취약 +3.',
    rarity: 'uncommon',
  },
  war_chronicle: {
    id: 'war_chronicle',
    name: '전쟁 연대기',
    description: '전투에서 이길 때마다 최대 HP +1.',
    rarity: 'rare',
  },
  mirror_shard: {
    id: 'mirror_shard',
    name: '거울 파편',
    description: '전투마다 처음 받는 공격 데미지를 0으로.',
    rarity: 'rare',
  },
  // ── 6주차 (2026-12-08, 정령술사와 같이): 출시 일정은 src/release.ts RELEASES의 relics. 없던 발동 자리를 고른다 —
  // 첫 공격·세 턴마다·휴식·처치·턴의 세 번째 공격·중독 걸기·죽음·남은 에너지.
  // 전후 (sim:level 2000판, 시드 8600000, 열한 직업 평균 A0/A5/A10):
  //   전                                   52.4 / 32.4 / 9.2%
  //   전투 시작 에너지 고침만(새 유물 뺀 단계) 56.3 / 35.8 / 10.4%  ← 행운의 주사위·아드레날린이 처음으로 일한다
  //   + 새 유물 8·시너지 5                  54.3 / 33.8 / 9.7%   ← 풀이 커져 에너지 유물을 덜 만난다
  //   평균이 2%p쯤 올랐지만 그대로 두기로 했다(2026-12-08) — 쓰여 있는 대로 일하게 된 몫이라 되깎지 않는다.
  whetstone: {
    id: 'whetstone',
    name: '숫돌',
    description: '전투의 첫 공격 카드 데미지 +8.',
    rarity: 'common',
  },
  pocket_watch: {
    id: 'pocket_watch',
    name: '회중시계',
    description: '3의 배수 턴 시작 시 카드 2장 드로우.',
    rarity: 'common',
  },
  field_rations: {
    id: 'field_rations',
    name: '비상식량',
    description: '휴식할 때 HP 20 추가 회복.',
    rarity: 'common',
  },
  vampire_fang: {
    id: 'vampire_fang',
    name: '흡혈 송곳니',
    description: '카드로 적을 쓰러뜨릴 때마다 HP 6 회복.',
    rarity: 'uncommon',
  },
  chain_link: {
    id: 'chain_link',
    name: '사슬 고리',
    description: '한 턴에 공격 카드를 3장째 사용하면 방어도 +6.',
    rarity: 'uncommon',
  },
  toxic_vial: {
    id: 'toxic_vial',
    name: '독 약병',
    description: '카드로 적에게 중독을 걸 때마다 중독 +2 추가.',
    rarity: 'uncommon',
  },
  phoenix_ash: {
    id: 'phoenix_ash',
    name: '불사조의 재',
    description: '전투마다 한 번, HP가 0이 되면 HP 10으로 일어선다.',
    rarity: 'rare',
  },
  temperance_charm: {
    id: 'temperance_charm',
    name: '절제의 부적',
    description: '턴 종료 시 남은 에너지 1당 방어도 +8.',
    rarity: 'rare',
  },
};

// ── 시너지 세트 ──
export interface SynergySet {
  id: string;
  name: string;
  relics: [string, string];
  description: string;
  timing: 'combat_start' | 'combat_end';
}

export const SYNERGY_SETS: SynergySet[] = [
  {
    id: 'eye_of_storm',
    name: '폭풍의 눈',
    relics: ['storm_banner', 'storm_core'],
    description: '매 턴 시작 시 모든 적에게 취약 +1.',
    timing: 'combat_start',
  },
  {
    id: 'time_beyond',
    name: '시간 초월',
    relics: ['hourglass', 'eternal_hourglass'],
    description: '전투 시작 시 에너지 +1.',
    timing: 'combat_start',
  },
  {
    id: 'undying',
    name: '불굴의 생명력',
    relics: ['burning_blood', 'meat_on_the_bone'],
    description: '전투 종료 시 HP 10 추가 회복.',
    timing: 'combat_end',
  },
  {
    id: 'exploit_weakness',
    name: '약점 간파',
    relics: ['bag_of_marbles', 'frozen_dart'],
    description: '전투 시작 시 모든 적에게 쇠약 +1.',
    timing: 'combat_start',
  },
  {
    id: 'warlord',
    name: '전쟁의 군주',
    relics: ['vajra', 'fury_banner'],
    description: '전투 시작 시 힘 +2 추가.',
    timing: 'combat_start',
  },
  {
    id: 'guardians_oath',
    name: '수호자의 맹세',
    relics: ['anchor', 'dragon_scale'],
    description: '전투 시작 시 금속화 +4.',
    timing: 'combat_start',
  },
  {
    id: 'spirit_bond',
    name: '정령의 유대',
    relics: ['soul_lantern', 'soul_crystal'],
    description: '전투 시작 시 카드 1장 드로우, 방어도 +4.',
    timing: 'combat_start',
  },
  {
    id: 'gamblers_fortune',
    name: '도박꾼의 행운',
    relics: ['lucky_die', 'golden_chip'],
    description: '전투 시작 시 주사위 최솟값 2.',
    timing: 'combat_start',
  },
  // ── 2026-11-30 추가: 새 유물과 기존 유물을 잇는다 ──
  // 이벤트 5개(유물 감정사 등)와 함께 넣고 쟀다. 처음 보는 시드(5000000), 2000판:
  // A0 평균 51.4 → 51.6% · 편차 6.3 → 5.5%p, A10 평균 9.8 → 9.8% · 편차 2.8 → 3.6%p.
  // 난이도는 그대로다. (같은 기준 코드가 시드 7000000에서는 A0 편차 3.5%p였다 —
  // 직업 편차 숫자 자체가 시드에 따라 3%p쯤 흔들린다.)
  {
    id: 'master_alchemist',
    name: '연금술의 대가',
    relics: ['potion_belt', 'alchemist_kit'],
    description: '전투 시작 시 물약 칸이 비어 있으면 무작위 물약 1개.',
    timing: 'combat_start',
  },
  {
    id: 'perfect_rhythm',
    name: '완벽한 박자',
    relics: ['metronome', 'pen_nib'],
    description: '전투 시작 시 카드 2장 드로우.',
    timing: 'combat_start',
  },
  {
    id: 'apex_hunter',
    name: '최상위 포식자',
    relics: ['hunters_mark', 'war_drum'],
    description: '전투 시작 시 모든 적에게 약화 +2.',
    timing: 'combat_start',
  },
  {
    id: 'wildfire',
    name: '들불',
    relics: ['ember_charm', 'ember_stone'],
    description: '전투 시작 시 모든 적에게 화상 +4.',
    timing: 'combat_start',
  },
  // ── 6주차 (2026-12-08): 새 유물마다 기존 유물 하나와 잇는다 ──
  {
    id: 'blood_feast',
    name: '피의 잔치',
    relics: ['vampire_fang', 'blood_vial'],
    description: '전투 종료 시 HP 6 추가 회복.',
    timing: 'combat_end',
  },
  {
    id: 'venom_study',
    name: '맹독 연구',
    relics: ['toxic_vial', 'frozen_dart'],
    description: '전투 시작 시 모든 적에게 중독 +4.',
    timing: 'combat_start',
  },
  {
    id: 'undying_pact',
    name: '불사의 계약',
    relics: ['phoenix_ash', 'phoenix_feather'],
    description: '전투 시작 시 재생 +3.',
    timing: 'combat_start',
  },
  {
    id: 'clockwork',
    name: '태엽 장치',
    relics: ['pocket_watch', 'metronome'],
    description: '전투 시작 시 에너지 +1.',
    timing: 'combat_start',
  },
  {
    id: 'steady_guard',
    name: '흔들림 없는 수비',
    relics: ['temperance_charm', 'anchor'],
    description: '전투 시작 시 금속화 +3.',
    timing: 'combat_start',
  },
];

/** 지금 나와 있는 시너지 — 두 유물이 다 출시됐을 때만 (src/release.ts RELEASES의 relics) */
export function releasedSynergies(): SynergySet[] {
  return SYNERGY_SETS.filter((s) => s.relics.every((r) => isRelicReleased(r)));
}

/** 화면에 내보낼 시너지 — 이름·설명을 현재 언어로. */
export function localizeSynergy(s: SynergySet): SynergySet {
  return { ...s, name: tName(s.name), description: tDesc(s.description) };
}

/**
 * 이 유물이 들어가는 시너지와, 이미 가진 유물로 완성되는지.
 * 유물을 고르는 화면(보상·상점·보스 유물)이 "이걸 고르면 시너지"를 보여 주는 데 쓴다.
 */
export function synergyHintsFor(relicId: string, owned: string[]): { set: SynergySet; partner: string; complete: boolean }[] {
  return releasedSynergies().filter((s) => s.relics.includes(relicId)).map((s) => {
    const partner = s.relics[0] === relicId ? s.relics[1] : s.relics[0];
    return { set: localizeSynergy(s), partner, complete: owned.includes(partner) };
  });
}

/** 갖춘 시너지 목록. 이름이 화면·전투 기록에 그대로 나가므로 번역해서 준다. */
export function getActiveSynergies(relicIds: string[]): SynergySet[] {
  return SYNERGY_SETS.filter((s) => s.relics.every((r) => relicIds.includes(r))).map(localizeSynergy);
}

export const RELIC_LIST = Object.values(RELIC_DEFS);
export const PICKABLE_RELICS = RELIC_LIST.filter((r) => r.rarity !== 'starter' && r.rarity !== 'boss' && r.rarity !== 'elite');
/** 보상·상점·이벤트에서 나올 수 있는 유물 — 출시 일정으로 아직 안 나온 것은 뺀다. 새 유물은 정의 끝에 붙여서,
 *  안 나온 단계에서는 예전과 같은 배열(같은 순서)이 나와 같은 시드가 같은 유물을 준다. */
export function pickableRelics(): RelicDef[] {
  return PICKABLE_RELICS.filter((r) => isRelicReleased(r.id));
}
export const ELITE_RELICS = RELIC_LIST.filter((r) => r.rarity === 'elite');
export const BOSS_RELICS = RELIC_LIST.filter((r) => r.rarity === 'boss');

/** 화면에 내보낼 유물 정의 — 이름·설명을 현재 언어로. */
export function localizeRelic(def: RelicDef): RelicDef {
  return { ...def, name: tName(def.name), description: tDesc(def.description) };
}

/** id로 가져오면서 번역까지. UI는 RELIC_DEFS 대신 이걸 쓴다. (RELIC_DEFS[id]와 같은 계약) */
export function relicDef(id: string): RelicDef {
  return localizeRelic(RELIC_DEFS[id]);
}

export function relicName(id: string): string {
  return RELIC_DEFS[id] ? tName(RELIC_DEFS[id].name) : id;
}
