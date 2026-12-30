export type EventEffect =
  | { kind: 'heal'; amount: number }
  | { kind: 'lose_hp'; amount: number }
  | { kind: 'gold'; amount: number }
  | { kind: 'lose_gold'; amount: number }
  /** 가진 골드를 모두 잃는다. */
  | { kind: 'lose_all_gold' }
  | { kind: 'add_curse'; count: number }
  | { kind: 'add_blessing'; count: number }
  | { kind: 'upgrade_random'; count: number }
  | { kind: 'add_random_relic' }
  /** 가진 유물과 시너지를 완성하는 유물. 그런 게 없으면 무작위 유물. */
  | { kind: 'add_synergy_relic' }
  | { kind: 'add_card'; rarity: 'common' | 'uncommon' | 'rare' }
  | { kind: 'add_potion' }
  | { kind: 'max_hp'; amount: number }
  /** 덱의 저주 카드(상처·부패·기생·의심)를 없앤다. 없으면 아무 일도 없다. */
  | { kind: 'remove_curse'; count: number }
  /** 덱에 두 장 이상 있는 기본 카드(타격·수비 같은 시작 카드)를 없앤다. */
  | { kind: 'remove_starter'; count: number }
  /** 가진 물약을 내준다 (앞에서부터). */
  | { kind: 'lose_potion'; count: number }
  /** 그 종류 카드만 골라 무작위 강화. */
  | { kind: 'upgrade_type'; type: import('../types').CardType; count: number }
  /** 이어지는 이야기를 건다 — 몇 층 뒤(또는 다음 챕터)의 이벤트 칸에서 그 이야기의 뒷이벤트가 나온다 (2026-12-18) */
  | { kind: 'start_thread'; thread: string }
  /** 덱의 카드 한 장에 인장을 새긴다 (content/seals.ts) — 고른 카드(기본 카드 아닌 것)부터 (2026-12-23) */
  | { kind: 'seal_random'; seal: import('./seals').SealId }
  | { kind: 'hire'; companion: import('./companions').CompanionId }
  /** 두 장 이상 있는 기본 카드를 같은 직업의 다른 커먼 카드로 바꾼다 (2026-12-23) */
  | { kind: 'transform_starter'; count: number };

/**
 * 선택지가 열리는 조건. min_gold는 늘 보이고 모자라면 흐리게, 나머지는 "내 런에 반응하는" 선택지라
 * 조건이 안 맞으면 아예 안 보인다 (2026-12-18 — 같은 이벤트도 런마다 다르게 풀리게).
 */
export type EventCondition =
  | { kind: 'min_gold'; amount: number }
  /** 이 유물 중 하나라도 가졌다 */
  | { kind: 'relic'; ids: string[] }
  /** 덱에 이 종류 카드가 min장 이상 */
  | { kind: 'cards'; type: import('../types').CardType; min: number }
  /** 덱에 저주 카드가 있다 */
  | { kind: 'curse' }
  /** 강화한 카드가 min장 이상 */
  | { kind: 'upgraded'; min: number }
  /** 물약이 하나 이상 */
  | { kind: 'potion' };

/** 조건이 안 맞으면 숨기는(덱·유물에 반응하는) 선택지인가 */
export function isRevealCondition(c: EventCondition | undefined): boolean {
  return !!c && c.kind !== 'min_gold';
}

export interface EventChoice {
  label: string;
  result: string;
  effects: EventEffect[];
  condition?: EventCondition;
}

export type EventMood = 'mystic' | 'dark' | 'warm' | 'gold' | 'nature' | 'danger';

export interface EventDef {
  id: string;
  title: string;
  description: string;
  emoji: string;
  mood?: EventMood;
  forClass?: import('../types').CharacterClass;
  minKeys?: number;
  /** 이어지는 이야기의 뒷이벤트 — 평소 뽑기에는 안 나오고, 이 이야기를 건 런에만 나온다 (rules.ts eventFor) */
  thread?: string;
  /** 계절 이벤트 (season.ts) — 평소 뽑기에는 안 나오고, 그 기간에 런마다 첫 이벤트 칸에 한 번 나온다 */
  season?: import('../season').SeasonId;
  /** 2챕터 갈림길의 그 지역에서만 (run/regions.ts) */
  region?: import('../run/regions').RegionId;
  /** 그 챕터에서만 */
  chapter?: number;
  choices: EventChoice[];
}

export const EVENT_DEFS: EventDef[] = [
  {
    id: 'old_altar',
    title: '낡은 제단',
    emoji: '🗿',
    mood: 'mystic',
    description: '버려진 제단이 눈앞에 있다. 무언가를 바치면 힘을 얻을 수 있을 것 같다.',
    choices: [
      { label: '제물을 바친다 (HP -8)', result: '제단이 빛을 발하며 최대 HP가 증가했다.', effects: [{ kind: 'lose_hp', amount: 8 }, { kind: 'max_hp', amount: 10 }] },
      { label: '그냥 지나친다', result: '조용히 자리를 떴다.', effects: [] },
      { label: '저주를 제물로 바친다', result: '제단이 저주를 삼키고 따뜻한 기운을 돌려주었다.', condition: { kind: 'curse' }, effects: [{ kind: 'remove_curse', count: 1 }, { kind: 'max_hp', amount: 4 }] },
    ],
  },
  {
    id: 'golden_idol',
    title: '황금 우상',
    emoji: '🏆',
    mood: 'gold',
    description: '황금빛 우상이 놓여 있다. 강한 기운이 느껴지지만, 저주가 깃들어 있는 것 같다.',
    choices: [
      { label: '집어든다', result: '유물을 손에 넣었지만, 저주가 덱에 스며들었다.', effects: [{ kind: 'add_random_relic' }, { kind: 'add_curse', count: 1 }] },
      { label: '받침의 글귀만 베껴 간다', result: '우상은 두고 글귀만 옮겨 적었다. 어딘가의 문을 여는 말 같다.', effects: [{ kind: 'start_thread', thread: 'idol' }] },
      { label: '그냥 지나친다', result: '조용히 자리를 떴다.', effects: [] },
      { label: '동전을 받침에 끼워 바꿔치기한다', result: '우상이 동전 무게에 속았다. 저주 없이 유물만 챙겼다.', condition: { kind: 'relic', ids: ['lucky_coin', 'golden_chip', 'rich_seal'] }, effects: [{ kind: 'lose_gold', amount: 15 }, { kind: 'add_random_relic' }] },
    ],
  },
  {
    id: 'secret_lab',
    title: '비밀 실험실',
    emoji: '⚗️',
    mood: 'mystic',
    description: '방치된 실험실이 있다. 실험 장비가 카드를 강화하는 데 사용될 수 있을 것 같다.',
    choices: [
      { label: '실험에 참여한다 (HP -10)', result: '고통스럽지만 카드 2장이 강화되었다.', effects: [{ kind: 'lose_hp', amount: 10 }, { kind: 'upgrade_random', count: 2 }] },
      { label: '장비만 사용한다', result: '카드 1장이 강화되었다.', effects: [{ kind: 'upgrade_random', count: 1 }] },
      { label: '연금술 도구로 안전하게 실험한다', result: '익숙한 도구 덕에 다치지 않고 카드 두 장을 강화했다.', condition: { kind: 'relic', ids: ['alchemist_kit', 'herb_pouch', 'toxic_vial'] }, effects: [{ kind: 'upgrade_random', count: 2 }] },
    ],
  },
  {
    id: 'cursed_cavern',
    title: '저주받은 토굴',
    emoji: '🕳️',
    mood: 'dark',
    description: '금화가 가득한 토굴이 있다. 하지만 어딘가 불길한 기운이 감돈다.',
    choices: [
      { label: '금화를 가져간다', result: '금화를 챙겼지만 저주가 깃들었다.', effects: [{ kind: 'gold', amount: 75 }, { kind: 'add_curse', count: 2 }] },
      { label: '무시한다', result: '현명하게 지나쳤다.', effects: [] },
      { label: '성수로 불길한 기운을 씻는다', result: '성수가 저주를 씻어 냈다. 금화만 깨끗이 챙겼다.', condition: { kind: 'relic', ids: ['blessed_water', 'holy_charm', 'holy_seal'] }, effects: [{ kind: 'gold', amount: 60 }] },
    ],
  },
  {
    id: 'wounded_mercenary',
    title: '부상당한 용병',
    emoji: '🩸',
    mood: 'warm',
    description: '길가에 쓰러진 용병이 있다. 치료해주면 보답을 하겠다고 한다.',
    choices: [
      { label: '치료해준다', result: '용병이 감사의 표시로 물약을 건네주었다.', effects: [{ kind: 'heal', amount: 12 }, { kind: 'add_potion' }] },
      { label: '카드를 요구한다', result: '용병이 마지못해 카드를 건네주었다.', effects: [{ kind: 'add_card', rarity: 'common' }] },
      { label: '일어설 때까지 곁을 지킨다 (HP -6)', result: '밤새 그를 지켰다. 용병은 "이 빚은 꼭 갚겠소" 하고 길을 떠났다.', effects: [{ kind: 'lose_hp', amount: 6 }, { kind: 'start_thread', thread: 'mercenary' }] },
      { label: '물약을 건넨다 (물약 -1)', result: '기운을 차린 용병이 아껴 둔 비급과 금화를 내밀었다.', condition: { kind: 'potion' }, effects: [{ kind: 'lose_potion', count: 1 }, { kind: 'add_card', rarity: 'uncommon' }, { kind: 'gold', amount: 30 }] },
    ],
  },
  {
    id: 'healing_spring',
    title: '회복의 샘',
    emoji: '💧',
    mood: 'nature',
    description: '맑은 샘물이 솟아나고 있다. 마시면 체력이 회복될 것 같다.',
    choices: [
      { label: '실컷 마신다', result: '샘물을 실컷 마시고 HP를 회복했다.', effects: [{ kind: 'heal', amount: 30 }] },
      { label: '조금만 마시고 물약병에 담는다', result: 'HP를 회복하고 물약을 챙겼다.', effects: [{ kind: 'heal', amount: 15 }, { kind: 'add_potion' }] },
      { label: '성배에 샘물을 담아 축복한다', result: '축복받은 샘물이 상처를 메우고 몸을 단단하게 했다.', condition: { kind: 'relic', ids: ['holy_chalice', 'blessed_water'] }, effects: [{ kind: 'heal', amount: 20 }, { kind: 'max_hp', amount: 4 }] },
    ],
  },
  {
    id: 'ancient_tome',
    title: '고대 서적',
    emoji: '📜',
    mood: 'mystic',
    description: '먼지가 쌓인 고대 서적이 있다. 강력한 지식이 담겨 있을 것 같다.',
    choices: [
      { label: '읽는다 (HP -6)', result: '지식을 얻었다. 카드가 덱에 추가되었다.', effects: [{ kind: 'lose_hp', amount: 6 }, { kind: 'add_card', rarity: 'uncommon' }] },
      { label: '불태운다', result: '서적을 태워 몸을 녹였다. HP가 회복되었다.', effects: [{ kind: 'heal', amount: 10 }] },
      { label: '주문 지식으로 봉인을 푼다', result: '익힌 주문 덕에 책이 순순히 열렸다. 깊은 지식이 머리에 새겨졌다.', condition: { kind: 'cards', type: 'power', min: 3 }, effects: [{ kind: 'add_card', rarity: 'rare' }] },
    ],
  },
  {
    id: 'old_coin',
    title: '낡은 동전',
    emoji: '🪙',
    mood: 'gold',
    description: '정체불명의 낡은 동전이 있다. 사용하면 큰돈이 생긴다는 소문이 있다.',
    choices: [
      { label: '동전을 사용한다', result: '금화가 쏟아졌다! 하지만 저주가 따라왔다.', effects: [{ kind: 'gold', amount: 100 }, { kind: 'add_curse', count: 1 }] },
      { label: '버린다', result: '동전을 버렸다.', effects: [] },
    ],
  },
  {
    id: 'merchant_deal',
    title: '상인의 제안',
    emoji: '💼',
    mood: 'gold',
    description: '수상한 상인이 희귀 물건을 팔겠다고 제안한다. (75골드)',
    choices: [
      { label: '75골드에 구매한다', result: '희귀한 물건을 손에 넣었다.', condition: { kind: 'min_gold', amount: 75 }, effects: [{ kind: 'lose_gold', amount: 75 }, { kind: 'add_random_relic' }] },
      { label: '거절한다', result: '상인이 투덜거리며 떠났다.', effects: [] },
      { label: '외상으로 받는다 (나중에 갚기)', result: '상인이 장부에 이름을 적었다. "꼭 찾아가겠습니다, 손님."', effects: [{ kind: 'add_random_relic' }, { kind: 'start_thread', thread: 'debt' }] },
    ],
  },
  {
    id: 'mysterious_chest',
    title: '수수께끼 상자',
    emoji: '🎁',
    mood: 'gold',
    description: '잠겨 있는 상자가 있다. 안에 무엇이 들어있는지 알 수 없다.',
    choices: [
      { label: '열어본다 (HP -5)', result: '상자 안에서 희귀한 카드가 나왔다!', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'add_card', rarity: 'rare' }] },
      { label: '그냥 지나친다', result: '안전하게 지나쳤다.', effects: [] },
      { label: '주사위로 자물쇠 번호를 맞힌다', result: '주사위가 맞는 숫자를 굴렸다. 상자가 다치지 않고 열렸다.', condition: { kind: 'relic', ids: ['lucky_die', 'loaded_die'] }, effects: [{ kind: 'add_card', rarity: 'rare' }, { kind: 'gold', amount: 20 }] },
    ],
  },
  {
    id: 'abandoned_camp',
    title: '버려진 야영지',
    emoji: '⛺',
    mood: 'warm',
    description: '꺼진 모닥불 옆에 누군가의 짐이 흩어져 있다. 주변에 인기척은 없다.',
    choices: [
      { label: '텐트를 뒤진다 (HP -5)', result: '함정에 살짝 걸렸지만 골드 주머니를 발견했다.', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'gold', amount: 60 }] },
      { label: '모닥불을 다시 피우고 휴식한다', result: '잠시 몸을 녹이고 회복했다.', effects: [{ kind: 'heal', amount: 22 }] },
      { label: '그냥 지나친다', result: '뭔가 있었을지도 모른다는 생각이 든다.', effects: [] },
    ],
  },
  {
    id: 'black_market',
    title: '검은 시장',
    emoji: '🌑',
    mood: 'dark',
    description: '어두운 골목에서 후드를 깊게 눌러쓴 상인이 손짓한다. 영혼을 사겠다고 한다.',
    choices: [
      { label: '영혼을 판다 (최대 HP -8)', result: '거래를 마쳤다. 손에 묵직한 금화가 쥐어졌다.', effects: [{ kind: 'max_hp', amount: -8 }, { kind: 'gold', amount: 90 }] },
      { label: '거래는 하되 작게 (최대 HP -3)', result: '작은 거래라며 상인이 비웃었다.', effects: [{ kind: 'max_hp', amount: -3 }, { kind: 'gold', amount: 35 }] },
      { label: '거절한다', result: '뒤도 돌아보지 않고 자리를 떴다.', effects: [] },
      { label: '저주를 팔아넘긴다', result: '상인이 저주를 사 갔다. 별걸 다 산다.', condition: { kind: 'curse' }, effects: [{ kind: 'remove_curse', count: 1 }, { kind: 'gold', amount: 30 }] },
    ],
  },
  {
    id: 'sacred_well',
    title: '신성한 우물',
    emoji: '⛲',
    mood: 'nature',
    description: '맑은 물이 가득 찬 우물이 있다. 무언가를 던지면 보답이 있을 것 같다.',
    choices: [
      { label: '금화를 던진다 (50골드)', result: '우물에서 빛이 솟아오르며 유물이 떠올랐다.', condition: { kind: 'min_gold', amount: 50 }, effects: [{ kind: 'lose_gold', amount: 50 }, { kind: 'add_random_relic' }] },
      { label: 'HP를 바친다 (HP -12)', result: '피의 대가로 두 장의 카드가 강화되었다.', effects: [{ kind: 'lose_hp', amount: 12 }, { kind: 'upgrade_random', count: 2 }] },
      { label: '그냥 떠난다', result: '아무 일 없었다.', effects: [] },
    ],
  },
  {
    id: 'mystic_fountain',
    title: '신비한 분수',
    emoji: '🌊',
    mood: 'mystic',
    description: '두 갈래로 갈라진 분수가 있다. 한쪽은 붉게, 다른 쪽은 푸르게 빛난다.',
    choices: [
      { label: '붉은 분수를 마신다 (HP -5)', result: '몸이 더 단단해진 느낌이다.', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'max_hp', amount: 12 }] },
      { label: '푸른 분수를 마신다 (HP -3)', result: '머릿속이 맑아지고 새로운 카드를 떠올렸다.', effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'add_card', rarity: 'uncommon' }] },
      { label: '둘 다 마신다 (HP -10)', result: '두 힘이 몸 안에서 조화를 이루었다.', effects: [{ kind: 'lose_hp', amount: 10 }, { kind: 'max_hp', amount: 8 }, { kind: 'add_potion' }] },
    ],
  },
  {
    id: 'lost_child',
    title: '길 잃은 어린아이',
    emoji: '🧒',
    mood: 'warm',
    description: '울고 있는 아이가 길에 앉아 있다. 부모를 잃은 모양이다.',
    choices: [
      { label: '마을까지 데려다준다 (HP -5)', result: '부모가 감사의 표시로 보답했다.', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'gold', amount: 55 }, { kind: 'add_card', rarity: 'common' }] },
      { label: '간식을 나눠준다 (10골드)', result: '아이가 신비한 약병을 건네줬다.', condition: { kind: 'min_gold', amount: 10 }, effects: [{ kind: 'lose_gold', amount: 10 }, { kind: 'heal', amount: 8 }, { kind: 'add_potion' }] },
      { label: '모른척한다', result: '뒷맛이 씁쓸하다.', effects: [] },
    ],
  },
  {
    id: 'forge_master',
    title: '대장장이의 화로',
    emoji: '🔨',
    mood: 'warm',
    description: '거대한 화로 옆에서 대장장이가 망치를 두드리고 있다. 카드를 단련시켜준다고 한다.',
    choices: [
      { label: '강하게 단련 (HP -7)', result: '화로의 열기에 살이 데였지만 두 장이 단련되었다.', effects: [{ kind: 'lose_hp', amount: 7 }, { kind: 'upgrade_random', count: 2 }] },
      { label: '돈으로 의뢰 (40골드)', result: '대장장이가 카드 한 장을 단단히 다듬어줬다.', condition: { kind: 'min_gold', amount: 40 }, effects: [{ kind: 'lose_gold', amount: 40 }, { kind: 'upgrade_random', count: 1 }] },
      { label: '구경만 한다', result: '대장장이가 미소 지으며 손을 흔들었다.', effects: [] },
      { label: '숫돌을 꺼내 함께 단련한다', result: '대장장이가 좋은 숫돌이라며 공격 카드 셋을 벼려 주었다.', condition: { kind: 'relic', ids: ['whetstone', 'master_scabbard', 'iron_gauntlet'] }, effects: [{ kind: 'upgrade_type', type: 'attack', count: 3 }] },
    ],
  },
  {
    id: 'masked_oracle',
    title: '가면의 예언자',
    emoji: '🎭',
    mood: 'mystic',
    description: '가면을 쓴 예언자가 운명을 봐주겠다고 한다. 대가가 필요하다.',
    choices: [
      { label: '점을 본다 (30골드)', result: '예언자가 카드 한 장을 보여줬다.', condition: { kind: 'min_gold', amount: 30 }, effects: [{ kind: 'lose_gold', amount: 30 }, { kind: 'add_card', rarity: 'uncommon' }] },
      { label: '피로 점을 본다 (HP -10)', result: '피의 대가로 강한 운명을 받았다.', effects: [{ kind: 'lose_hp', amount: 10 }, { kind: 'add_card', rarity: 'rare' }] },
      { label: '거절한다', result: '예언자가 가면 너머로 웃었다.', effects: [] },
      { label: '시계를 보여 주며 앞날을 묻는다', result: '예언자가 시계 바늘을 읽더니, 갖고 있는 것과 짝이 맞는 물건을 일러 주었다.', condition: { kind: 'relic', ids: ['pocket_watch', 'hourglass', 'eternal_hourglass'] }, effects: [{ kind: 'add_synergy_relic' }] },
    ],
  },
  {
    id: 'goblin_traveler',
    title: '떠돌이 고블린',
    emoji: '👺',
    mood: 'gold',
    description: '괴상한 짐꾸러미를 진 고블린이 거래를 제안한다. 골드와 물약을 바꿔주거나, 카드와 골드를 바꿔주겠다고 한다.',
    choices: [
      { label: '골드로 물약 구매 (35골드)', result: '고블린이 물약 두 개를 건네줬다.', condition: { kind: 'min_gold', amount: 35 }, effects: [{ kind: 'lose_gold', amount: 35 }, { kind: 'add_potion' }, { kind: 'add_potion' }] },
      { label: '저주를 받고 골드 획득', result: '고블린은 박장대소했다. 손에 묵직한 금화 주머니가 쥐어졌다.', effects: [{ kind: 'add_curse', count: 1 }, { kind: 'gold', amount: 80 }] },
      { label: '쫓아낸다', result: '고블린이 욕설을 퍼부으며 사라졌다.', effects: [] },
    ],
  },
  {
    id: 'forgotten_shrine',
    title: '잊혀진 사당',
    emoji: '⛩️',
    mood: 'nature',
    description: '이끼 낀 작은 사당이 있다. 옅은 신성한 기운이 흐른다.',
    choices: [
      { label: '기도한다', result: '몸이 따뜻해지며 회복되고 새 카드 영감을 얻었다.', effects: [{ kind: 'heal', amount: 15 }, { kind: 'add_card', rarity: 'common' }] },
      { label: '봉헌한다 (25골드)', result: '사당의 빛이 강해지며 두 장이 강화되었다.', condition: { kind: 'min_gold', amount: 25 }, effects: [{ kind: 'lose_gold', amount: 25 }, { kind: 'upgrade_random', count: 2 }] },
      { label: '사당을 부순다', result: '사당이 무너지자 안에서 유물이 굴러나왔다. 어딘가 불길하다.', effects: [{ kind: 'add_random_relic' }, { kind: 'add_curse', count: 2 }] },
      { label: '사당에 저주를 내려놓는다', result: '사당의 빛이 저주를 거두어 갔다.', condition: { kind: 'curse' }, effects: [{ kind: 'remove_curse', count: 2 }] },
    ],
  },
  {
    id: 'mirror_pool',
    title: '거울 연못',
    emoji: '🪞',
    mood: 'mystic',
    description: '거울처럼 잔잔한 수면에 또 다른 자신이 비친다. 거울 속의 자신이 손을 내민다.',
    choices: [
      { label: '거울에 손을 댄다', result: '거울 속의 자신과 힘을 나눴다. 최대 HP가 늘었다.', effects: [{ kind: 'max_hp', amount: 8 }, { kind: 'heal', amount: 8 }] },
      { label: '거울을 깬다 (HP -6)', result: '깨진 거울 조각에서 유물이 드러났다.', effects: [{ kind: 'lose_hp', amount: 6 }, { kind: 'add_random_relic' }] },
      { label: '뒤돌아 떠난다', result: '거울 속의 자신이 손을 내린다.', effects: [] },
      { label: '거울 파편을 수면에 맞춘다', result: '파편이 연못에 꼭 맞았다. 거울 속 자신이 짝 맞는 물건을 건넸다.', condition: { kind: 'relic', ids: ['mirror_shard'] }, effects: [{ kind: 'add_synergy_relic' }] },
    ],
  },
  {
    id: 'cursed_blade',
    title: '저주받은 검',
    emoji: '🗡️',
    mood: 'danger',
    description: '땅에 박힌 검이 검은 빛을 흘리고 있다. 강력한 힘이 느껴진다.',
    choices: [
      { label: '뽑아든다', result: '검의 힘을 얻었지만 어두운 흔적이 덱에 새겨졌다.', effects: [{ kind: 'add_card', rarity: 'rare' }, { kind: 'add_curse', count: 1 }] },
      { label: '천으로 감싸 가져간다 (HP -3)', result: '저주를 막으며 검의 힘만 흡수했다.', effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'add_card', rarity: 'uncommon' }] },
      { label: '그대로 둔다', result: '현명한 판단이었다.', effects: [] },
      { label: '검술로 저주를 베어 낸다', result: '익숙한 손놀림으로 저주만 잘라 내고 검을 손에 넣었다.', condition: { kind: 'cards', type: 'attack', min: 9 }, effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'add_card', rarity: 'rare' }] },
    ],
  },
  {
    id: 'holy_spring',
    title: '축복받은 샘',
    emoji: '⛲',
    mood: 'warm',
    description: '빛나는 샘이 신성한 기운을 뿜어내고 있다. 그 안에 무언가 빛나는 것이 보인다.',
    choices: [
      { label: '기도를 올린다 (HP -5)', result: '샘의 축복이 덱에 깃들었다.', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'add_blessing', count: 2 }] },
      { label: '물을 마신다', result: '몸에 활력이 돈다.', effects: [{ kind: 'heal', amount: 15 }] },
      { label: '그냥 지나친다', result: '조용히 자리를 떴다.', effects: [] },
      { label: '샘물에 저주를 씻는다', result: '빛나는 물이 덱의 어둠을 씻어 갔다.', condition: { kind: 'curse' }, effects: [{ kind: 'remove_curse', count: 1 }, { kind: 'add_blessing', count: 1 }] },
    ],
  },
  {
    id: 'cursed_tome',
    title: '저주받은 서고',
    emoji: '📕',
    mood: 'dark',
    description: '먼지 쌓인 서고에서 두 권의 책이 눈에 띈다. 하나는 빛나고, 하나는 어둠을 품고 있다.',
    choices: [
      { label: '빛나는 책을 펼친다', result: '축복의 힘이 깃들었지만, 어둠도 함께 스며들었다.', effects: [{ kind: 'add_blessing', count: 1 }, { kind: 'add_curse', count: 1 }] },
      { label: '어두운 책을 펼친다', result: '강력한 힘을 얻었지만 대가가 따른다.', effects: [{ kind: 'add_card', rarity: 'rare' }, { kind: 'add_curse', count: 2 }] },
      { label: '둘 다 내려놓는다', result: '현명한 선택이다.', effects: [{ kind: 'upgrade_random', count: 1 }] },
    ],
  },
  {
    id: 'gambler_den',
    title: '도박꾼의 소굴',
    emoji: '🎲',
    mood: 'gold',
    description: '어둠 속에서 주사위 소리가 울린다. 수상한 남자가 판돈을 걸자고 한다.',
    choices: [
      { label: '50골드를 건다', result: '운이 좋았다! 큰 이익을 남겼다.', condition: { kind: 'min_gold', amount: 50 }, effects: [{ kind: 'lose_gold', amount: 50 }, { kind: 'gold', amount: 120 }] },
      { label: '소지금 전부를 건다 (HP -10)', result: '모 아니면 도. 유물 하나를 얻었지만 대가가 컸다.', effects: [{ kind: 'lose_all_gold' }, { kind: 'lose_hp', amount: 10 }, { kind: 'add_random_relic' }] },
      { label: '지나친다', result: '도박에는 관심 없다.', effects: [] },
      { label: '내 주사위로 하자고 한다', result: '속임수 주사위가 연달아 같은 눈을 냈다. 남자가 이를 갈며 돈을 내놓았다.', condition: { kind: 'relic', ids: ['lucky_die', 'loaded_die', 'golden_chip', 'lucky_coin'] }, effects: [{ kind: 'gold', amount: 70 }] },
    ],
  },
  {
    id: 'dimensional_rift',
    title: '차원의 틈',
    emoji: '🌀',
    mood: 'mystic',
    description: '공간에 균열이 생겨 보랏빛 빛이 새어 나온다. 손을 넣으면 무엇이든 나올 것 같다.',
    choices: [
      { label: '손을 넣는다', result: '차원 너머에서 강력한 카드가 왔다!', effects: [{ kind: 'add_card', rarity: 'rare' }, { kind: 'lose_hp', amount: 8 }] },
      { label: '몸을 던진다 (HP -15)', result: '차원을 넘어갔다 돌아왔다. 몸은 아프지만 많은 것을 얻었다.', effects: [{ kind: 'lose_hp', amount: 15 }, { kind: 'add_random_relic' }, { kind: 'upgrade_random', count: 2 }] },
      { label: '물러선다', result: '균열이 서서히 닫혔다.', effects: [] },
    ],
  },
  {
    id: 'wandering_bard',
    title: '떠돌이 음유시인',
    emoji: '🎵',
    mood: 'warm',
    description: '모닥불 옆에서 음유시인이 노래를 부르고 있다. 노래를 들으면 마음이 편안해질 것 같다.',
    choices: [
      { label: '노래를 듣는다', result: '아름다운 선율에 마음이 치유되었다.', effects: [{ kind: 'heal', amount: 20 }] },
      { label: '내 이야기를 노래로 지어 달라 (20골드)', result: '시인이 눈을 빛내며 받아 적었다. "다음 마을이면 모두가 이 노래를 부를 겁니다."', condition: { kind: 'min_gold', amount: 20 }, effects: [{ kind: 'lose_gold', amount: 20 }, { kind: 'start_thread', thread: 'ballad' }] },
      { label: '함께 노래한다 (15골드)', result: '시인이 감사하며 특별한 포션을 건넨다.', condition: { kind: 'min_gold', amount: 15 }, effects: [{ kind: 'lose_gold', amount: 15 }, { kind: 'add_potion' }, { kind: 'add_potion' }] },
      { label: '그냥 지나친다', result: '노래 소리가 점점 멀어진다.', effects: [] },
      { label: '악기를 꺼내 합주한다', result: '두 가락이 어우러지자 지친 몸에 힘이 돌았다.', condition: { kind: 'relic', ids: ['old_lute', 'tuning_fork', 'metronome'] }, effects: [{ kind: 'heal', amount: 12 }, { kind: 'max_hp', amount: 4 }] },
    ],
  },
  {
    id: 'ancient_guardian',
    title: '고대의 수호자',
    emoji: '🗽',
    mood: 'mystic',
    description: '돌로 된 거대한 수호자상이 길을 막고 있다. 통과하려면 시련을 받아야 한다.',
    choices: [
      { label: '힘의 시련 (HP -12)', result: '시련을 통과했다. 수호자가 유물을 건넨다.', effects: [{ kind: 'lose_hp', amount: 12 }, { kind: 'add_random_relic' }] },
      { label: '지혜의 시련 (30골드)', result: '지식의 대가를 치르자 카드 두 장이 강화되었다.', condition: { kind: 'min_gold', amount: 30 }, effects: [{ kind: 'lose_gold', amount: 30 }, { kind: 'upgrade_random', count: 2 }, { kind: 'add_card', rarity: 'uncommon' }] },
      { label: '돌아간다', result: '다른 길을 찾는다.', effects: [] },
      { label: '방패를 세우고 시련을 버틴다', result: '공격을 모두 막아 내자 수호자가 길을 열고 유물을 건넸다.', condition: { kind: 'cards', type: 'skill', min: 10 }, effects: [{ kind: 'lose_hp', amount: 6 }, { kind: 'add_random_relic' }] },
    ],
  },
  {
    id: 'blood_pact',
    title: '피의 계약',
    emoji: '📜',
    mood: 'danger',
    description: '피로 쓰인 계약서가 바닥에 떨어져 있다. 서명하면 큰 힘을 얻을 수 있지만...',
    choices: [
      { label: '서명한다 (최대HP -8)', result: '계약이 성립되었다. 강력한 힘이 밀려온다.', effects: [{ kind: 'max_hp', amount: -8 }, { kind: 'add_card', rarity: 'rare' }, { kind: 'add_random_relic' }] },
      { label: '찢어버린다', result: '계약서가 불꽃에 사라졌다. 마음이 편안해졌다.', effects: [{ kind: 'heal', amount: 10 }] },
      { label: '피로 계약 조항을 고쳐 쓴다', result: '피 냄새에 익숙한 손이 계약의 독소 조항을 지웠다.', condition: { kind: 'relic', ids: ['blood_vial', 'blood_chalice', 'vampire_fang'] }, effects: [{ kind: 'max_hp', amount: -3 }, { kind: 'add_card', rarity: 'rare' }] },
    ],
  },
  {
    id: 'fairy_garden',
    title: '요정의 정원',
    emoji: '🧚',
    mood: 'nature',
    description: '꽃이 만발한 숨겨진 정원. 작은 요정들이 반짝이며 날아다닌다.',
    choices: [
      { label: '요정과 놀아준다', result: '요정들이 선물을 남기고 떠났다.', effects: [{ kind: 'add_potion' }, { kind: 'heal', amount: 10 }] },
      { label: '꽃을 꺾는다', result: '꽃에서 축복의 힘이 피어올랐다.', effects: [{ kind: 'add_blessing', count: 2 }] },
      { label: '정원의 열매를 먹는다', result: '달콤한 열매가 몸에 활력을 불어넣었다.', effects: [{ kind: 'max_hp', amount: 6 }, { kind: 'heal', amount: 6 }] },
    ],
  },
  {
    id: 'treasure_mimic',
    title: '의심스러운 보물상자',
    emoji: '📦',
    mood: 'danger',
    description: '반짝이는 보물상자가 놓여 있다. 하지만 뭔가 이상하다... 상자가 미세하게 떨리고 있다.',
    choices: [
      { label: '조심히 연다', result: '미믹이었다! 싸우다 다쳤지만 보물은 가져왔다.', effects: [{ kind: 'lose_hp', amount: 10 }, { kind: 'gold', amount: 80 }, { kind: 'add_potion' }] },
      { label: '발로 걷어찬다 (HP -5)', result: '미믹이 도망갔다. 뱉어낸 카드를 주웠다.', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'add_card', rarity: 'uncommon' }] },
      { label: '무시한다', result: '상자가 뒤에서 이빨을 드러냈다. 지나치길 잘했다.', effects: [] },
      { label: '먼저 두들겨 패서 기절시킨다', result: '미믹이 입을 벌리기도 전에 쓰러졌다. 뱃속 보물을 다 챙겼다.', condition: { kind: 'cards', type: 'attack', min: 9 }, effects: [{ kind: 'lose_hp', amount: 3 }, { kind: 'gold', amount: 70 }, { kind: 'add_potion' }] },
    ],
  },
  {
    id: 'soul_merchant',
    title: '영혼 상인',
    emoji: '👻',
    mood: 'dark',
    description: '반투명한 유령이 가게를 열고 있다. "영혼의 일부와 교환하겠네..."',
    choices: [
      { label: '영혼 조각을 판다 (최대HP -5)', result: '유령이 만족하며 유물을 건넨다.', effects: [{ kind: 'max_hp', amount: -5 }, { kind: 'add_random_relic' }] },
      { label: '골드로 사겠다 (40골드)', result: '유령이 실망하지만 거래를 수락했다.', condition: { kind: 'min_gold', amount: 40 }, effects: [{ kind: 'lose_gold', amount: 40 }, { kind: 'add_card', rarity: 'rare' }] },
      { label: '거절한다', result: '유령이 안개처럼 사라졌다.', effects: [] },
    ],
  },

  // ── 정령술사 전용 이벤트 ──────────────────────────────────────
  {
    id: 'spirit_trial',
    title: '정령의 시련',
    emoji: '🌀',
    mood: 'mystic',
    forClass: 'summoner',
    description: '어둠 속에서 고대 정령이 나타나 영혼의 힘을 시험한다. 시련을 통과하면 보답하겠다고 한다.',
    choices: [
      { label: '영혼을 바친다 (최대HP -6)', result: '정령이 영혼의 힘을 인정하며 강력한 카드를 남겼다.', effects: [{ kind: 'max_hp', amount: -6 }, { kind: 'add_card', rarity: 'rare' }] },
      { label: '정령과 대화한다', result: '정령이 오래된 지혜를 전했다. 카드 2장이 강화되었다.', effects: [{ kind: 'upgrade_random', count: 2 }] },
      { label: '도망친다 (HP -8)', result: '정령의 분노를 겨우 피했다.', effects: [{ kind: 'lose_hp', amount: 8 }] },
    ],
  },
  {
    id: 'soul_well',
    title: '영혼의 우물',
    emoji: '🕳️',
    mood: 'dark',
    forClass: 'summoner',
    description: '영혼이 소용돌이치는 우물이 있다. 속삭이는 목소리가 힘을 나눠주겠다고 한다.',
    choices: [
      { label: '영혼을 흡수한다 (HP -10)', result: '강력한 영혼의 힘이 몸에 깃들었다.', effects: [{ kind: 'lose_hp', amount: 10 }, { kind: 'add_card', rarity: 'rare' }, { kind: 'max_hp', amount: 5 }] },
      { label: '금화를 던진다 (50골드)', result: '영혼들이 감사하며 유물을 건넸다.', condition: { kind: 'min_gold', amount: 50 }, effects: [{ kind: 'lose_gold', amount: 50 }, { kind: 'add_random_relic' }] },
      { label: '무시한다', result: '우물의 속삭임이 점점 희미해졌다.', effects: [] },
    ],
  },
  {
    id: 'ruined_circle',
    title: '소환진의 잔해',
    emoji: '⭕',
    mood: 'mystic',
    forClass: 'summoner',
    description: '바닥에 희미한 소환진이 새겨져 있다. 아직 마력이 남아 있는 것 같다.',
    choices: [
      { label: '소환진을 활성화한다 (HP -7)', result: '소환진에서 정령이 나타나 두 장의 카드를 남기고 사라졌다.', effects: [{ kind: 'lose_hp', amount: 7 }, { kind: 'add_card', rarity: 'uncommon' }, { kind: 'add_card', rarity: 'uncommon' }] },
      { label: '마력만 흡수한다', result: '소환진의 잔여 마력으로 카드가 강화되었다.', effects: [{ kind: 'upgrade_random', count: 1 }] },
      { label: '소환진을 파괴한다 (HP -5)', result: '소환진이 폭발하며 금화가 쏟아졌다.', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'gold', amount: 70 }] },
    ],
  },
  {
    id: 'contract_demon',
    title: '계약의 악마',
    emoji: '😈',
    mood: 'danger',
    forClass: 'summoner',
    description: '붉은 눈의 악마가 나타나 속삭인다. "영혼의 조각을 주면 큰 힘을 주마..."',
    choices: [
      { label: '계약한다 (최대HP -10)', result: '악마와 계약했다. 강력한 힘과 유물을 얻었지만, 저주가 따라왔다.', effects: [{ kind: 'max_hp', amount: -10 }, { kind: 'add_random_relic' }, { kind: 'add_card', rarity: 'rare' }, { kind: 'add_curse', count: 1 }] },
      { label: '작은 거래만 한다 (HP -8)', result: '악마가 비웃지만 거래를 수락했다.', effects: [{ kind: 'lose_hp', amount: 8 }, { kind: 'add_card', rarity: 'uncommon' }, { kind: 'add_potion' }] },
      { label: '거절한다', result: '악마가 씩 웃으며 어둠 속으로 사라졌다.', effects: [] },
    ],
  },

  // ── 검사 전용 이벤트 ──────────────────────────────────────
  {
    id: 'ancient_dojo',
    title: '고대 도장',
    emoji: '⚔️',
    mood: 'mystic',
    forClass: 'swordmaster',
    description: '폐허 속에 옛 검술 도장이 남아 있다. 벽에 걸린 검결서가 눈에 띈다.',
    choices: [
      { label: '검결서를 익힌다 (HP -6)', result: '고대 검술의 정수를 체득했다!', effects: [{ kind: 'lose_hp', amount: 6 }, { kind: 'upgrade_random', count: 2 }] },
      { label: '수련한다', result: '잠시 수련하니 몸이 가벼워졌다.', effects: [{ kind: 'max_hp', amount: 5 }, { kind: 'heal', amount: 10 }] },
      { label: '그냥 지나친다', result: '조용히 자리를 떴다.', effects: [] },
      { label: '기본기를 버리고 검결을 익힌다', result: '손에 익은 기본기 하나를 내려놓고 새 기술을 받아들였다.', condition: { kind: 'upgraded', min: 3 }, effects: [{ kind: 'remove_starter', count: 1 }, { kind: 'add_card', rarity: 'uncommon' }] },
    ],
  },

  // ── 거너 전용 이벤트 ──────────────────────────────────────
  {
    id: 'arms_dealer',
    title: '무기 상인',
    emoji: '🔫',
    mood: 'gold',
    forClass: 'gunner',
    description: '은밀한 무기 상인이 최신 화기를 보여준다. "특별 가격이야, 친구."',
    choices: [
      { label: '최신 무기를 산다 (50골드)', result: '강력한 화기를 입수했다!', condition: { kind: 'min_gold', amount: 50 }, effects: [{ kind: 'lose_gold', amount: 50 }, { kind: 'add_card', rarity: 'rare' }] },
      { label: '탄약만 보충한다 (20골드)', result: '탄약과 함께 실전 노하우를 얻었다.', condition: { kind: 'min_gold', amount: 20 }, effects: [{ kind: 'lose_gold', amount: 20 }, { kind: 'upgrade_random', count: 1 }, { kind: 'add_card', rarity: 'common' }] },
      { label: '거절한다', result: '필요 없다고 손을 저었다.', effects: [] },
    ],
  },

  // ── 격투가 전용 이벤트 ──────────────────────────────────────
  {
    id: 'fighting_ring',
    title: '지하 투기장',
    emoji: '🥊',
    mood: 'danger',
    forClass: 'fighter',
    description: '지하 투기장에서 거친 환호가 울려 퍼진다. 챔피언에게 도전할 수 있다.',
    choices: [
      { label: '챔피언에 도전한다 (HP -12)', result: '피투성이 승리! 챔피언의 비급과 상금을 손에 넣었다.', effects: [{ kind: 'lose_hp', amount: 12 }, { kind: 'gold', amount: 60 }, { kind: 'add_card', rarity: 'uncommon' }] },
      { label: '하급 시합에 참가한다 (HP -5)', result: '가벼운 시합으로 몸을 풀었다.', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'gold', amount: 30 }] },
      { label: '구경만 한다', result: '다른 격투가의 기술을 눈여겨봤다.', effects: [{ kind: 'upgrade_random', count: 1 }] },
      { label: '단련한 기술로 챔피언을 상대한다', result: '갈고닦은 기술이 먹혔다. 크게 다치지 않고 이겼다.', condition: { kind: 'upgraded', min: 5 }, effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'gold', amount: 60 }, { kind: 'add_card', rarity: 'uncommon' }] },
    ],
  },

  // ── 마법사 전용 이벤트 ──────────────────────────────────────
  {
    id: 'arcane_library',
    title: '마법 서재',
    emoji: '📖',
    mood: 'mystic',
    forClass: 'magician',
    description: '고대 마법사의 서재를 발견했다. 금빛으로 빛나는 마도서들이 가득하다.',
    choices: [
      { label: '금서를 읽는다 (HP -10)', result: '금단의 지식이 머릿속에 새겨졌다!', effects: [{ kind: 'lose_hp', amount: 10 }, { kind: 'add_card', rarity: 'rare' }] },
      { label: '기초서를 탐독한다', result: '마법의 기초를 다시 다졌다.', effects: [{ kind: 'upgrade_random', count: 2 }] },
      { label: '서재를 뒤진다', result: '책 사이에서 물약을 발견했다.', effects: [{ kind: 'add_potion' }, { kind: 'add_potion' }] },
      { label: '주문 구조를 읽어 낸다', result: '익힌 주문이 금서의 문장과 공명했다. 능력 카드가 한층 깊어졌다.', condition: { kind: 'cards', type: 'power', min: 3 }, effects: [{ kind: 'upgrade_type', type: 'power', count: 2 }, { kind: 'add_card', rarity: 'uncommon' }] },
    ],
  },

  // ── 성직자 전용 이벤트 ──────────────────────────────────────
  {
    id: 'ruined_shrine',
    title: '폐허의 성소',
    emoji: '⛪',
    mood: 'warm',
    forClass: 'priest',
    description: '무너진 성소에서 희미한 신성이 느껴진다. 기도를 올리면 응답이 올지도 모른다.',
    choices: [
      { label: '기도를 올린다', result: '신의 은총이 내렸다. 축복이 덱에 깃들었다.', effects: [{ kind: 'add_blessing', count: 1 }, { kind: 'heal', amount: 15 }] },
      { label: '성소를 복원한다 (30골드)', result: '성소가 빛을 되찾았다. 최대 HP가 증가했다.', condition: { kind: 'min_gold', amount: 30 }, effects: [{ kind: 'lose_gold', amount: 30 }, { kind: 'max_hp', amount: 8 }] },
      { label: '묵념만 한다', result: '잠시 고요 속에서 마음을 다잡았다.', effects: [{ kind: 'heal', amount: 20 }] },
    ],
  },

  // ── 도적 전용 이벤트 ──────────────────────────────────────
  {
    id: 'thief_fence',
    title: '암시장',
    emoji: '🗝️',
    mood: 'dark',
    forClass: 'thief',
    description: '은밀한 암시장을 발견했다. 수상한 물건들이 거래되고 있다.',
    choices: [
      { label: '귀중품을 훔친다 (HP -5)', result: '눈 깜짝할 사이에 유물을 손에 넣었다!', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'add_random_relic' }] },
      { label: '정보를 산다 (25골드)', result: '유용한 정보와 함께 카드 기술을 얻었다.', condition: { kind: 'min_gold', amount: 25 }, effects: [{ kind: 'lose_gold', amount: 25 }, { kind: 'add_card', rarity: 'uncommon' }, { kind: 'upgrade_random', count: 1 }] },
      { label: '몰래 빠져나온다', result: '위험한 곳은 빨리 벗어나는 게 상책이다.', effects: [{ kind: 'gold', amount: 15 }] },
    ],
  },

  // ── 공학자 전용 이벤트 ──────────────────────────────────────
  {
    id: 'abandoned_lab',
    title: '폐연구소',
    emoji: '🔬',
    mood: 'mystic',
    forClass: 'engineer',
    description: '버려진 연구소에 아직 작동하는 장비들이 있다. 부품을 회수할 수 있을 것 같다.',
    choices: [
      { label: '장비를 분해한다', result: '유용한 부품을 확보했다!', effects: [{ kind: 'add_card', rarity: 'uncommon' }, { kind: 'add_card', rarity: 'common' }] },
      { label: '프로토타입을 완성한다 (HP -8)', result: '위험했지만 시제품이 완성되었다!', effects: [{ kind: 'lose_hp', amount: 8 }, { kind: 'add_card', rarity: 'rare' }] },
      { label: '설계도만 가져간다', result: '설계도를 참고해 기존 장비를 개량했다.', effects: [{ kind: 'upgrade_random', count: 2 }] },
      { label: '가진 부품으로 시제품을 고친다', result: '맞는 부품이 있었다. 시제품이 덜컹거리며 깨어났다.', condition: { kind: 'relic', ids: ['prototype_chip', 'drone_core', 'energy_battery'] }, effects: [{ kind: 'add_random_relic' }] },
    ],
  },

  // ── 갬블러 전용 이벤트 ──────────────────────────────────────
  {
    id: 'back_alley_poker',
    title: '뒷골목 포커',
    emoji: '🃏',
    mood: 'gold',
    forClass: 'gambler',
    description: '어두운 뒷골목에서 노련한 도박꾼들이 포커판을 벌이고 있다. "한 판 어떤가?"',
    choices: [
      { label: '30골드로 참가한다', result: '역전의 한 수! 판돈과 카드 기술을 챙겼다.', condition: { kind: 'min_gold', amount: 30 }, effects: [{ kind: 'lose_gold', amount: 30 }, { kind: 'gold', amount: 80 }, { kind: 'add_card', rarity: 'uncommon' }] },
      { label: 'HP를 걸고 참가한다 (HP -8)', result: '목숨을 건 도박의 보상은 달콤했다.', effects: [{ kind: 'lose_hp', amount: 8 }, { kind: 'add_card', rarity: 'rare' }] },
      { label: '구경만 한다', result: '다른 도박꾼의 기술을 관찰했다. 카드 1장이 강화되었다.', effects: [{ kind: 'upgrade_random', count: 1 }] },
    ],
  },
  {
    id: 'lucky_fountain',
    title: '행운의 분수',
    emoji: '⛲',
    mood: 'mystic',
    forClass: 'gambler',
    description: '동전이 가득한 분수를 발견했다. 동전을 던지면 소원이 이루어진다는 전설이 있다.',
    choices: [
      { label: '동전을 던진다 (20골드)', result: '분수가 빛나며 행운이 깃들었다!', condition: { kind: 'min_gold', amount: 20 }, effects: [{ kind: 'lose_gold', amount: 20 }, { kind: 'add_random_relic' }] },
      { label: '동전을 줍는다', result: '분수에서 금화를 건졌지만 저주가 따라왔다.', effects: [{ kind: 'gold', amount: 60 }, { kind: 'add_curse', count: 1 }] },
      { label: '그냥 쉰다', result: '분수 옆에서 잠시 쉬니 기분이 좋아졌다.', effects: [{ kind: 'heal', amount: 15 }] },
    ],
  },
  // ── 진엔딩 루트 이벤트 (열쇠 보유 시) ──
  {
    // 예전엔 위의 '차원의 틈'과 id가 같아서 그림을 같이 썼다 (2026-12-01).
    id: 'dimensional_breach',
    title: '차원의 균열',
    emoji: '🌀',
    mood: 'mystic',
    minKeys: 1,
    description: '열쇠가 반응하며 허공에 균열이 열렸다. 균열 너머에서 강대한 힘의 기운이 느껴진다.',
    choices: [
      { label: '균열에 손을 뻗는다 (HP -12)', result: '차원의 에너지가 몸에 스며들었다. 더 강해진 느낌이다.', effects: [{ kind: 'lose_hp', amount: 12 }, { kind: 'upgrade_random', count: 2 }, { kind: 'max_hp', amount: 5 }] },
      { label: '균열에 금화를 던진다 (30골드)', result: '금화가 빛나며 희귀한 유물로 변했다!', condition: { kind: 'min_gold', amount: 30 }, effects: [{ kind: 'lose_gold', amount: 30 }, { kind: 'add_random_relic' }] },
      { label: '관찰만 한다', result: '균열의 패턴을 관찰해 비전 지식을 얻었다.', effects: [{ kind: 'add_card', rarity: 'rare' }] },
    ],
  },
  // ── 2026-11-30 추가: 새 유물·물약·시너지로 이어지는 이벤트 ──
  {
    id: 'wandering_apothecary',
    title: '떠돌이 약제사',
    emoji: '🧪',
    mood: 'warm',
    description: '약초 냄새를 풍기는 약제사가 수레를 세웠다. 병마다 다른 빛깔의 물약이 출렁인다.',
    choices: [
      { label: '물약을 산다 (40골드)', result: '약제사가 병 두 개를 골라 건넸다.', condition: { kind: 'min_gold', amount: 40 }, effects: [{ kind: 'lose_gold', amount: 40 }, { kind: 'add_potion' }, { kind: 'add_potion' }] },
      { label: '시음해 본다 (HP -4)', result: '속이 뒤집혔지만, 약제사가 미안하다며 한 병을 쥐여 주었다.', effects: [{ kind: 'lose_hp', amount: 4 }, { kind: 'add_potion' }] },
      { label: '지나친다', result: '약제사는 다음 손님을 기다렸다.', effects: [] },
      { label: '물약을 맡기고 바꿔 달라고 한다 (물약 -1)', result: '약제사가 물약을 섞어 두 병으로 늘려 주었다.', condition: { kind: 'potion' }, effects: [{ kind: 'lose_potion', count: 1 }, { kind: 'add_potion' }, { kind: 'add_potion' }] },
    ],
  },
  {
    id: 'relic_appraiser',
    title: '유물 감정사',
    emoji: '🔍',
    mood: 'gold',
    description: '돋보기를 낀 감정사가 당신의 유물을 훑어본다. "이 녀석과 짝이 맞는 물건이 있지요."',
    choices: [
      { label: '짝을 찾아 달라고 한다 (60골드)', result: '감정사가 창고에서 꼭 맞는 짝을 꺼내 왔다.', condition: { kind: 'min_gold', amount: 60 }, effects: [{ kind: 'lose_gold', amount: 60 }, { kind: 'add_synergy_relic' }] },
      { label: '감정만 받는다', result: '"좋은 물건들이군요." 감정사는 고개를 끄덕였다.', effects: [] },
    ],
  },
  {
    id: 'hunters_camp',
    title: '사냥꾼 야영지',
    emoji: '🏕️',
    mood: 'nature',
    description: '모닥불 곁에 사냥꾼들이 모여 있다. 오늘 밤 큰 짐승을 잡으러 간다고 한다.',
    choices: [
      { label: '사냥에 따라나선다 (HP -10)', result: '짐승을 쓰러뜨렸다. 사냥꾼들이 전리품을 나눠 주었다.', effects: [{ kind: 'lose_hp', amount: 10 }, { kind: 'add_random_relic' }, { kind: 'gold', amount: 20 }] },
      { label: '구운 고기를 얻어먹는다', result: '배를 든든히 채우고 기운을 되찾았다.', effects: [{ kind: 'heal', amount: 15 }] },
      { label: '지나친다', result: '사냥꾼들에게 행운을 빌어 주고 떠났다.', effects: [] },
      { label: '표식을 내보이고 선두에 선다', result: '사냥꾼들이 표식을 알아보고 길을 터 주었다. 짐승을 쉽게 잡았다.', condition: { kind: 'relic', ids: ['hunters_mark', 'trophy_necklace', 'vampire_fang'] }, effects: [{ kind: 'lose_hp', amount: 4 }, { kind: 'add_random_relic' }, { kind: 'gold', amount: 20 }] },
    ],
  },
  {
    id: 'war_archive',
    title: '전쟁 기록 보관소',
    emoji: '📜',
    mood: 'mystic',
    description: '먼지 쌓인 서가에 옛 전쟁의 기록이 빼곡하다. 이름 모를 영웅들의 싸움이 적혀 있다.',
    choices: [
      { label: '옛 전투를 연구한다', result: '영웅들의 전술에서 배울 것이 많았다.', effects: [{ kind: 'upgrade_random', count: 2 }] },
      { label: '찢어진 지도 한 장을 챙긴다', result: '어느 장군이 숨긴 군자금의 위치가 표시된 지도다. 이 근처다.', effects: [{ kind: 'start_thread', thread: 'treasure_map' }] },
      { label: '기록을 몰래 팔아넘긴다', result: '값은 꽤 받았지만, 영웅들의 원망이 따라붙는다.', effects: [{ kind: 'gold', amount: 70 }, { kind: 'add_curse', count: 1 }] },
      { label: '떠난다', result: '기록을 제자리에 두고 나왔다.', effects: [] },
      { label: '연대기와 기록을 맞춰 본다', result: '빠진 장이 채워졌다. 옛 영웅의 전술이 손에 익었다.', condition: { kind: 'relic', ids: ['war_chronicle', 'war_drum', 'battle_horn', 'fury_banner'] }, effects: [{ kind: 'upgrade_random', count: 2 }, { kind: 'add_card', rarity: 'uncommon' }] },
    ],
  },
  {
    id: 'wandering_drummer',
    title: '떠돌이 악사',
    emoji: '🥁',
    mood: 'warm',
    description: '북을 멘 악사가 신나는 박자를 두드린다. 발이 저절로 움직인다.',
    choices: [
      { label: '박자에 맞춰 춤춘다', result: '한참을 춤추고 나니 몸이 가벼워졌다.', effects: [{ kind: 'max_hp', amount: 4 }] },
      { label: '팁을 준다 (25골드)', result: '악사가 답례로 비장의 악보를 건넸다.', condition: { kind: 'min_gold', amount: 25 }, effects: [{ kind: 'lose_gold', amount: 25 }, { kind: 'add_card', rarity: 'uncommon' }] },
      { label: '지나친다', result: '박자가 멀어져 갔다.', effects: [] },
      { label: '내 박자로 북을 맞춰 친다', result: '두 북소리가 하나가 되었다. 악사가 신나서 비법을 알려 주었다.', condition: { kind: 'relic', ids: ['war_drum', 'metronome', 'tuning_fork'] }, effects: [{ kind: 'max_hp', amount: 4 }, { kind: 'upgrade_random', count: 1 }] },
    ],
  },
  {
    id: 'key_resonance',
    title: '열쇠의 공명',
    emoji: '🔑',
    mood: 'mystic',
    minKeys: 2,
    description: '두 열쇠가 공명하며 진동한다. 열쇠들이 이끄는 방향으로 숨겨진 방이 나타났다.',
    choices: [
      { label: '방 안으로 들어간다 (HP -8)', result: '방 안에서 고대의 축복을 받았다. 몸과 영혼이 강해졌다.', effects: [{ kind: 'lose_hp', amount: 8 }, { kind: 'max_hp', amount: 8 }, { kind: 'upgrade_random', count: 1 }, { kind: 'add_potion' }] },
      { label: '공명의 힘을 흡수한다', result: '공명의 에너지가 덱을 정화했다.', effects: [{ kind: 'add_blessing', count: 1 }, { kind: 'heal', amount: 10 }] },
      { label: '지나친다', result: '조용히 지나쳤다.', effects: [] },
    ],
  },
  {
    id: 'gate_of_dimensions',
    title: '차원의 문 앞에서',
    emoji: '🚪',
    mood: 'dark',
    minKeys: 3,
    description: '세 열쇠가 일제히 빛나며, 저 멀리 거대한 문의 윤곽이 드러난다. 문 앞에 고대의 시련이 기다리고 있다.',
    choices: [
      { label: '시련에 도전한다 (HP -15)', result: '시련을 이겨냈다! 차원의 힘이 깃든 유물과 축복을 얻었다.', effects: [{ kind: 'lose_hp', amount: 15 }, { kind: 'add_random_relic' }, { kind: 'upgrade_random', count: 2 }] },
      { label: '문 앞에서 명상한다', result: '차원의 기운이 상처를 치유하고 정신을 맑게 했다.', effects: [{ kind: 'heal', amount: 20 }, { kind: 'max_hp', amount: 5 }] },
      { label: '그냥 지나친다', result: '아직 때가 아닌 것 같다.', effects: [] },
    ],
  },

  // ── 7주차 새 이벤트 (2026-12-08, release.ts RELEASES의 events) ──
  // 10주차 새 적(박쥐 떼·점액 군주·혈월 사냥꾼)과 6주차 유물(회중시계·독약병)의 무대를 미리 깐다.
  // 측정(sim:level 2000판 A0, 시드 8800000, SIM_STAGE 5→6): 평균 53.5→53.3%. 직업별로 ±1~3%p씩 오르내려
  // 잡음 안(이벤트가 바뀌면 같은 시드라도 런 경로가 갈린다). 기존 이벤트와 같은 크기로 맞췄으니 숫자는 그대로 둔다.
  // 갬블러가 56.2→53.4%로 가장 크게 내려 다른 시드(9100000, 4000판)로 다시 쟀더니 55.6→56.8% — 잡음이었다.
  {
    id: 'bat_cave',
    title: '박쥐 동굴',
    emoji: '🦇',
    mood: 'dark',
    description: '천장에 박쥐가 빽빽하게 매달려 있다. 발밑에는 누군가 떨어뜨린 금화가 반짝인다.',
    choices: [
      { label: '살금살금 줍는다 (HP -6)', result: '박쥐 떼가 깨어나 할퀴었지만, 금화는 챙겼다.', effects: [{ kind: 'lose_hp', amount: 6 }, { kind: 'gold', amount: 55 }] },
      { label: '횃불로 쫓아낸다', result: '박쥐가 흩어진 틈에 보이는 것만 주워 나왔다.', effects: [{ kind: 'gold', amount: 25 }] },
      { label: '돌아간다', result: '조용히 발길을 돌렸다.', effects: [] },
    ],
  },
  {
    id: 'blood_moon_altar',
    title: '혈월의 제단',
    emoji: '🌕',
    mood: 'danger',
    description: '핏빛 달이 돌 제단을 비춘다. 제단 위 사냥꾼의 문양이 피를 원하는 것처럼 번들거린다.',
    choices: [
      { label: '피를 바친다 (HP -12)', result: '달빛이 짙어지며 강력한 기술이 머릿속에 새겨졌다.', effects: [{ kind: 'lose_hp', amount: 12 }, { kind: 'add_card', rarity: 'rare' }] },
      { label: '달빛 아래 쉰다', result: '붉은 달빛이 상처를 천천히 메웠다.', effects: [{ kind: 'heal', amount: 15 }] },
      { label: '떠난다', result: '사냥꾼의 문양을 등지고 걸었다.', effects: [] },
    ],
  },
  {
    id: 'slime_pool',
    title: '점액 웅덩이',
    emoji: '🧪',
    mood: 'nature',
    description: '끈적한 초록 웅덩이 바닥에 무언가 빛나는 것이 가라앉아 있다. 웅덩이가 살짝 꿈틀거린다.',
    choices: [
      { label: '손을 넣는다 (HP -10)', result: '살갗이 따끔했지만 유물을 건져 올렸다.', effects: [{ kind: 'lose_hp', amount: 10 }, { kind: 'add_random_relic' }] },
      { label: '막대로 휘젓는다', result: '금화 몇 닢이 떠올랐다. 점액이 막대를 삼켜 버렸다.', effects: [{ kind: 'gold', amount: 30 }] },
      { label: '지나친다', result: '웅덩이가 아쉬운 듯 꿈틀거렸다.', effects: [] },
      { label: '독에 익은 손으로 건진다', result: '점액이 독기에 움찔하며 물러났다. 다치지 않고 유물을 건졌다.', condition: { kind: 'relic', ids: ['toxic_vial', 'venom_fang', 'lethal_poison'] }, effects: [{ kind: 'add_random_relic' }] },
    ],
  },
  {
    id: 'clockmaker',
    title: '떠돌이 시계공',
    emoji: '🕰️',
    mood: 'gold',
    description: '태엽과 톱니를 잔뜩 짊어진 시계공이 길가에 앉아 있다. 무엇이든 정확하게 맞춰 준다고 한다.',
    choices: [
      { label: '장비를 맞춰 달라고 한다 (40골드)', result: '시계공이 카드 두 장을 째깍째깍 손봐 주었다.', condition: { kind: 'min_gold', amount: 40 }, effects: [{ kind: 'lose_gold', amount: 40 }, { kind: 'upgrade_random', count: 2 }] },
      { label: '고장 난 시계를 대신 고쳐 준다', result: '시계공이 고맙다며 수고비를 쥐여 주었다.', effects: [{ kind: 'gold', amount: 35 }] },
      { label: '지나친다', result: '째깍 소리가 멀어졌다.', effects: [] },
      { label: '시계를 맡겨 맞춘다', result: '시계공이 째깍째깍 시계를 맞추며 카드 셋을 함께 손봐 주었다.', condition: { kind: 'relic', ids: ['pocket_watch', 'hourglass', 'eternal_hourglass'] }, effects: [{ kind: 'upgrade_random', count: 3 }] },
    ],
  },
  {
    id: 'herbalist_hut',
    title: '약초꾼의 오두막',
    emoji: '🌿',
    mood: 'nature',
    description: '말린 풀이 처마마다 매달린 오두막이다. 약초꾼이 독초와 약초를 나눠 달이고 있다.',
    choices: [
      { label: '약초 탕을 얻어 마신다', result: '쓴맛이 지나가고 몸이 한결 가벼워졌다.', effects: [{ kind: 'heal', amount: 20 }] },
      { label: '씨앗을 얻어 길가에 심는다', result: '약초꾼이 웃으며 말했다. "다시 지나갈 즈음이면 열매가 맺혀 있을 거요."', effects: [{ kind: 'start_thread', thread: 'seed' }] },
      { label: '독초 실험을 돕는다 (HP -5)', result: '손이 저렸지만, 약초꾼이 비법과 약병을 나눠 주었다.', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'add_card', rarity: 'uncommon' }, { kind: 'add_potion' }] },
      { label: '떠난다', result: '풀 냄새를 뒤로하고 나왔다.', effects: [] },
      { label: '약초 주머니를 채워 간다', result: '약초꾼이 주머니를 보고 반가워하며 귀한 풀을 나눠 주었다.', condition: { kind: 'relic', ids: ['herb_pouch', 'alchemist_kit', 'potion_belt'] }, effects: [{ kind: 'heal', amount: 10 }, { kind: 'add_potion' }, { kind: 'add_potion' }] },
    ],
  },
  {
    id: 'old_veteran',
    title: '퇴역 병사',
    emoji: '🎖️',
    mood: 'warm',
    description: '한쪽 다리를 저는 늙은 병사가 모닥불 앞에 앉아 있다. 젊은 모험가를 보자 눈이 반짝인다.',
    choices: [
      { label: '대련을 청한다 (HP -10)', result: '흠씬 두들겨 맞았지만 몸이 기억하는 것이 생겼다.', effects: [{ kind: 'lose_hp', amount: 10 }, { kind: 'upgrade_random', count: 2 }] },
      { label: '옛이야기를 듣는다', result: '이야기를 듣는 사이 굳은 몸이 풀렸다.', effects: [{ kind: 'max_hp', amount: 4 }] },
      { label: '술 한 잔을 산다 (20골드)', result: '병사가 답례로 아껴 둔 물약을 내밀었다.', condition: { kind: 'min_gold', amount: 20 }, effects: [{ kind: 'lose_gold', amount: 20 }, { kind: 'add_potion' }, { kind: 'heal', amount: 10 }] },
      { label: '익힌 기술을 보여 준다', result: '병사가 감탄하더니 자기 필살기를 가르쳐 주었다.', condition: { kind: 'upgraded', min: 5 }, effects: [{ kind: 'add_card', rarity: 'rare' }] },
    ],
  },
  // 방패기사 전용 (2026-12-08). 직업이 열려야 나오니 release.ts에는 적지 않는다.
  {
    id: 'fallen_order',
    title: '쓰러진 기사단',
    emoji: '🛡️',
    mood: 'dark',
    forClass: 'knight',
    description: '부서진 방패와 녹슨 투구가 흩어진 옛 전장이다. 기사단의 깃발이 아직 꽂혀 있다.',
    choices: [
      { label: '문장 방패를 거둔다', result: '선배 기사의 방패술이 손에 익었다.', effects: [{ kind: 'add_card', rarity: 'uncommon' }, { kind: 'upgrade_random', count: 1 }] },
      { label: '깃발 아래 맹세한다 (HP -8)', result: '맹세가 몸에 새겨져 더 단단해졌다.', effects: [{ kind: 'lose_hp', amount: 8 }, { kind: 'max_hp', amount: 10 }] },
      { label: '묵념하고 떠난다', result: '쓰러진 이들을 기리며 숨을 골랐다.', effects: [{ kind: 'heal', amount: 12 }] },
    ],
  },
  // ── 이어지는 이야기의 뒷이벤트 (2026-12-18) ── 앞 이벤트에서 start_thread를 고른 런에만, 몇 층 뒤 이벤트 칸에 나온다.
  {
    id: 'debt_collector',
    thread: 'debt',
    title: '빚쟁이의 방문',
    emoji: '📒',
    mood: 'gold',
    description: '장부를 든 상인이 길을 막아섰다. "외상값 받으러 왔습니다. 이자는 조금 붙었고요."',
    choices: [
      { label: '이자까지 갚는다 (100골드)', result: '상인이 장부에 줄을 긋더니 덤이라며 물약을 쥐여 주었다.', condition: { kind: 'min_gold', amount: 100 }, effects: [{ kind: 'lose_gold', amount: 100 }, { kind: 'add_potion' }] },
      { label: '가진 금화를 다 내놓는다', result: '"모자라지만 봐 드리죠." 주머니가 텅 비었다.', effects: [{ kind: 'lose_all_gold' }] },
      { label: '몸으로 때운다 (HP -12)', result: '상인의 경호원들에게 실컷 두들겨 맞았다. 그 원한이 덱에 남았다.', effects: [{ kind: 'lose_hp', amount: 12 }, { kind: 'add_curse', count: 1 }] },
    ],
  },
  {
    id: 'mercenary_return',
    thread: 'mercenary',
    title: '돌아온 용병',
    emoji: '⚔️',
    mood: 'warm',
    description: '낯익은 얼굴이 손을 흔든다. 그때 쓰러져 있던 용병이 이제는 동료들을 이끌고 있다. "빚을 갚으러 왔소."',
    choices: [
      { label: '전리품을 나눠 받는다', result: '용병단이 이번 원정에서 얻은 것을 한몫 떼어 주었다.', effects: [{ kind: 'add_card', rarity: 'uncommon' }, { kind: 'gold', amount: 50 }] },
      { label: '검술을 배운다', result: '용병이 밤새 몸소 가르쳐 주었다. 손에 익은 기술 두 가지가 날카로워졌다.', effects: [{ kind: 'upgrade_random', count: 2 }, { kind: 'heal', amount: 10 }] },
    ],
  },
  {
    id: 'idol_shrine',
    thread: 'idol',
    title: '우상의 신전',
    emoji: '🏛️',
    mood: 'gold',
    description: '베껴 둔 글귀와 똑같은 문양이 새겨진 돌문이 있다. 글귀를 읊자 문이 천천히 열렸다.',
    choices: [
      { label: '안쪽 제단을 살핀다', result: '우상의 원래 주인이 남긴 보물이다. 이번에는 저주가 없다.', effects: [{ kind: 'add_random_relic' }] },
      { label: '벽의 금박을 긁어 간다', result: '금박이 손톱 밑까지 반짝인다.', effects: [{ kind: 'gold', amount: 70 }] },
    ],
  },
  {
    id: 'grown_tree',
    thread: 'seed',
    title: '자라난 나무',
    emoji: '🌳',
    mood: 'nature',
    description: '그때 심은 씨앗이 어느새 나무가 되었다. 가지마다 빛나는 열매가 달려 있다.',
    choices: [
      { label: '열매를 먹는다', result: '단물이 몸 구석구석에 퍼졌다.', effects: [{ kind: 'max_hp', amount: 7 }, { kind: 'heal', amount: 8 }] },
      { label: '수액을 병에 받는다', result: '향긋한 수액이 두 병 가득 찼다.', effects: [{ kind: 'add_potion' }, { kind: 'add_potion' }] },
    ],
  },
  {
    id: 'buried_cache',
    thread: 'treasure_map',
    title: '지도가 가리킨 곳',
    emoji: '🗺️',
    mood: 'gold',
    description: '지도의 X 표시와 똑같이 생긴 바위가 보인다. 그 아래 흙이 부드럽다.',
    choices: [
      { label: '파낸다 (HP -6)', result: '함정을 피해 가며 녹슨 상자를 꺼냈다. 장군의 유품이다.', effects: [{ kind: 'lose_hp', amount: 6 }, { kind: 'add_random_relic' }] },
      { label: '지도를 지나가던 도굴꾼에게 판다', result: '도굴꾼이 두말없이 금화를 세어 주었다.', effects: [{ kind: 'gold', amount: 75 }] },
    ],
  },
  {
    id: 'ballad_fame',
    thread: 'ballad',
    title: '퍼진 노래',
    emoji: '🎶',
    mood: 'warm',
    description: '마을 어귀에서 아이들이 노래를 부른다. 가사 속 영웅의 이름이 어딘가 익숙하다.',
    choices: [
      { label: '팬들의 선물을 받는다', result: '사람들이 몰려와 먹을 것과 금화를 쥐여 주었다.', effects: [{ kind: 'gold', amount: 45 }, { kind: 'add_potion' }] },
      { label: '소문을 듣고 온 도전자와 겨룬다 (HP -8)', result: '도전자는 졌지만 아끼던 비급을 내밀었다. "노래 그대로군."', effects: [{ kind: 'lose_hp', amount: 8 }, { kind: 'add_card', rarity: 'rare' }] },
    ],
  },
  // 겨울 축제 (2026-12-22, season.ts) — 기간에만, 런마다 첫 이벤트 칸에 한 번. 숫자는 tools/level-sim.ts 머리 주석 "겨울 축제".
  {
    id: 'winter_gift',
    season: 'winter',
    title: '눈 속의 선물 상자',
    emoji: '🎁',
    mood: 'warm',
    description: '눈 덮인 갈림길에 리본 묶인 상자 세 개가 놓여 있다. 쪽지에 삐뚤빼뚤한 글씨로 "하나만 가져가세요"라고 적혀 있다.',
    choices: [
      { label: '빨간 상자를 연다', result: '반짝이는 금화 한 줌이 들어 있었다.', effects: [{ kind: 'gold', amount: 20 }] },
      { label: '초록 상자를 연다', result: '따뜻한 차가 들어 있었다. 얼었던 몸이 녹는다.', effects: [{ kind: 'heal', amount: 8 }] },
      { label: '금빛 상자를 연다 (골드 130을 두고 간다)', result: '상자 바닥에서 낯선 유물이 빛났다.', condition: { kind: 'min_gold', amount: 130 }, effects: [{ kind: 'lose_gold', amount: 130 }, { kind: 'add_random_relic' }] },
    ],
  },
  // 인장·카드 바꾸기 (2026-12-23) — 숫자는 tools/level-sim.ts 머리 주석 "인장·챕터 기류·상점 변종".
  {
    id: 'wandering_engraver',
    title: '떠돌이 각인사',
    emoji: '🪨',
    mood: 'mystic',
    description: '모닥불 곁에서 노인이 작은 끌로 돌 조각을 다듬고 있다. "카드 한 장 빌려주게. 평생 가는 인장을 새겨 주지."',
    choices: [
      { label: '수호 인장을 부탁한다 (골드 40)', result: '노인이 카드 모서리에 방패 무늬를 새겼다. 손에 쥐니 묵직하다.', condition: { kind: 'min_gold', amount: 40 }, effects: [{ kind: 'lose_gold', amount: 40 }, { kind: 'seal_random', seal: 'guard' }] },
      { label: '화염 인장을 부탁한다 (HP -6)', result: '노인이 피 한 방울을 받아 불꽃 무늬를 그렸다. 카드가 따뜻해졌다.', effects: [{ kind: 'lose_hp', amount: 6 }, { kind: 'seal_random', seal: 'flame' }] },
      { label: '통찰 인장을 부탁한다 (골드 75)', result: '노인이 눈을 감고 한참을 새겼다. 카드를 볼 때마다 다음 수가 떠오른다.', condition: { kind: 'min_gold', amount: 75 }, effects: [{ kind: 'lose_gold', amount: 75 }, { kind: 'seal_random', seal: 'insight' }] },
      { label: '정중히 사양한다', result: '노인은 고개를 끄덕이고 다시 돌을 깎았다.', effects: [] },
    ],
  },
  {
    id: 'mirror_pond',
    title: '일렁이는 연못',
    emoji: '🪞',
    mood: 'mystic',
    description: '물결 하나 없는 연못에 내 덱이 비친다. 그런데 물속의 카드는 조금씩 다른 모습이다.',
    choices: [
      { label: '손을 담근다', result: '물이 손가락을 감쌌다가 놓았다. 낡은 카드 두 장이 물속의 모습으로 바뀌어 있었다.', effects: [{ kind: 'transform_starter', count: 2 }] },
      { label: '물을 마신다', result: '차갑고 맑은 물이 피로를 씻어 냈다.', effects: [{ kind: 'heal', amount: 10 }] },
    ],
  },
  // 동행 용병 (2026-12-24, content/companions.ts) — 몇 전투 동안 같이 싸울 동료 하나를 고른다
  {
    id: 'mercenary_camp',
    title: '용병 야영지',
    emoji: '⛺',
    mood: 'warm',
    description: '모닥불 둘레에 창과 방패를 든 사람들이 앉아 있다. 대장이 일어선다. "길이 험하지? 몇 번 싸울 동안만 같이 가 주지. 물론 공짜는 아니고."',
    choices: [
      { label: '창병을 고용한다 (골드 45)', result: '창을 멘 청년이 말없이 뒤를 따른다.', condition: { kind: 'min_gold', amount: 45 }, effects: [{ kind: 'lose_gold', amount: 45 }, { kind: 'hire', companion: 'spearman' }] },
      { label: '방패병을 고용한다 (골드 45)', result: '덩치 큰 방패병이 내 앞에 섰다. 든든하다.', condition: { kind: 'min_gold', amount: 45 }, effects: [{ kind: 'lose_gold', amount: 45 }, { kind: 'hire', companion: 'shieldbearer' }] },
      { label: '궁수를 고용한다 (골드 45)', result: '궁수가 활시위를 한 번 튕겨 보고는 고개를 끄덕였다.', condition: { kind: 'min_gold', amount: 45 }, effects: [{ kind: 'lose_gold', amount: 45 }, { kind: 'hire', companion: 'archer' }] },
      { label: '약초꾼을 고용한다 (HP -5)', result: '약초꾼이 상처를 보더니 혀를 찼다. "피로 값을 치르겠다고? 별난 사람이군."', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'hire', companion: 'herbalist' }] },
      { label: '혼자 간다', result: '대장이 어깨를 으쓱하고 다시 불가에 앉았다.', effects: [] },
    ],
  },
  // 2챕터 갈림길의 지역 이벤트 (2026-12-30, run/regions.ts) — 그 지역에서만 나온다 (rules.ts localEventFor)
  {
    id: 'cooling_forge',
    region: 'foundry',
    title: '식어 가는 화로',
    emoji: '⚒️',
    mood: 'danger',
    description: '아무도 없는 대장간에서 화로가 마지막 숨을 쉰다. 모루 위에는 벼리다 만 칼날이 아직 벌겋다.',
    choices: [
      { label: '맨손으로 칼날을 마저 벼린다 (HP -7)', result: '손바닥이 익었지만 공격 카드 두 장이 새로 벼려졌다.', effects: [{ kind: 'lose_hp', amount: 7 }, { kind: 'upgrade_type', type: 'attack', count: 2 }] },
      { label: '낡은 카드를 화로에 던진다', result: '불길이 한 번 솟더니 낡은 카드 한 장이 재가 되었다.', effects: [{ kind: 'remove_starter', count: 1 }] },
      { label: '남은 쇳조각을 주워 판다', result: '묵직한 자루를 챙겼다.', effects: [{ kind: 'gold', amount: 40 }] },
    ],
  },
  {
    id: 'chained_miners',
    region: 'foundry',
    title: '사슬에 묶인 광부들',
    emoji: '⛓️',
    mood: 'dark',
    description: '갱도 기둥에 광부 둘이 묶여 있다. "감독관이 돌아오기 전에… 제발." 열쇠는 보이지 않는다.',
    choices: [
      { label: '사슬을 끊는다 (HP -9)', result: '사슬이 끊어졌다. 광부들이 숨겨 둔 보물을 내밀었다. "이건 당신 거요."', effects: [{ kind: 'lose_hp', amount: 9 }, { kind: 'add_random_relic' }] },
      { label: '감독관에게 몸값을 치른다 (골드 50)', result: '감독관이 혀를 차며 사슬을 풀었다. 광부가 도시락과 약병을 나눠 주었다.', condition: { kind: 'min_gold', amount: 50 }, effects: [{ kind: 'lose_gold', amount: 50 }, { kind: 'heal', amount: 12 }, { kind: 'add_potion' }] },
      { label: '못 본 척 지나친다', result: '등 뒤에서 사슬 소리가 오래 따라왔다.', effects: [] },
    ],
  },
  {
    id: 'forbidden_shelf',
    region: 'archive',
    title: '금서 서가',
    emoji: '📕',
    mood: 'dark',
    description: '사슬을 친 책장에서 책 한 권이 눈을 뜨고 이쪽을 본다. 책장 아래에는 "읽지 말 것"이라고 적혀 있다.',
    choices: [
      { label: '눈 뜬 책을 읽는다', result: '금지된 지식이 머리에 새겨졌다. 지워지지 않는 글자도 함께.', effects: [{ kind: 'add_card', rarity: 'rare' }, { kind: 'add_curse', count: 1 }] },
      { label: '옆에 꽂힌 평범한 책을 읽는다', result: '방패 쓰는 법이 꼼꼼히 적혀 있었다. 스킬 카드 한 장이 강해졌다.', effects: [{ kind: 'upgrade_type', type: 'skill', count: 1 }] },
      { label: '책에 저주를 옮겨 적는다', result: '책이 저주를 맛있게 삼키고 눈을 감았다.', condition: { kind: 'curse' }, effects: [{ kind: 'remove_curse', count: 1 }, { kind: 'max_hp', amount: 5 }] },
    ],
  },
  {
    id: 'blank_page',
    region: 'archive',
    title: '빈 책',
    emoji: '🪶',
    mood: 'mystic',
    description: '독서대 위에 빈 책이 펼쳐져 있다. 깃펜이 저절로 떠올라 내 이름을 쓰고는 다음 문장을 기다린다.',
    choices: [
      { label: '"나는 다치지 않았다"고 쓴다', result: '글자가 마르자 상처가 옅어졌다.', effects: [{ kind: 'heal', amount: 14 }] },
      { label: '"나는 더 잘 싸운다"고 쓴다', result: '낡은 카드 두 장이 새로 쓰였다.', effects: [{ kind: 'transform_starter', count: 2 }] },
      { label: '피로 인장을 그린다 (HP -5)', result: '그림이 책장에서 떨어져 나와 카드에 붙었다.', effects: [{ kind: 'lose_hp', amount: 5 }, { kind: 'seal_random', seal: 'guard' }] },
    ],
  },
  // 4챕터에만 나오는 이벤트 (2026-12-30)
  {
    id: 'starlight_well',
    chapter: 4,
    title: '별빛 우물',
    emoji: '🌟',
    mood: 'mystic',
    description: '허공에 뜬 섬 한가운데 우물이 있다. 물 대신 별빛이 차 있고, 들여다보면 지나온 길이 비친다.',
    choices: [
      { label: '별빛을 마신다', result: '차가운 빛이 상처를 메웠다.', effects: [{ kind: 'heal', amount: 20 }] },
      { label: '가진 물약을 별빛으로 채운다', result: '물약이 하나 더 늘었다. 병 속에서 별이 돈다.', effects: [{ kind: 'heal', amount: 6 }, { kind: 'add_potion' }] },
      { label: '골드 80을 던져 넣는다', result: '동전이 별이 되어 떠올랐다. 몸속 깊은 곳이 단단해진다.', condition: { kind: 'min_gold', amount: 80 }, effects: [{ kind: 'lose_gold', amount: 80 }, { kind: 'max_hp', amount: 14 }] },
    ],
  },
  {
    id: 'echo_of_self',
    chapter: 4,
    title: '또 다른 나',
    emoji: '👥',
    mood: 'dark',
    description: '갈라진 틈 건너편에 내가 서 있다. 이 문까지 오지 못한 나다. 그가 말없이 칼을 뽑는다.',
    choices: [
      { label: '칼을 맞댄다 (HP -10)', result: '같은 검로가 열 번 부딪쳤다. 그가 웃으며 흩어지고, 카드 세 장이 강해졌다.', effects: [{ kind: 'lose_hp', amount: 10 }, { kind: 'upgrade_random', count: 3 }] },
      { label: '칼을 내리고 이야기를 듣는다', result: '그가 어디서 쓰러졌는지 들려주었다. 같은 실수는 하지 않을 것이다.', effects: [{ kind: 'remove_starter', count: 1 }, { kind: 'upgrade_random', count: 1 }] },
    ],
  },
  {
    id: 'last_campfire',
    chapter: 4,
    title: '마지막 모닥불',
    emoji: '🔥',
    mood: 'warm',
    description: '끊어진 다리 끝에 누군가 피워 둔 모닥불이 아직 탄다. 둘레에는 주인 없는 검이 몇 자루 꽂혀 있다.',
    choices: [
      { label: '불가에 앉아 쉰다', result: '먼저 간 이들의 온기가 남아 있었다.', effects: [{ kind: 'heal', amount: 16 }] },
      { label: '꽂힌 검에 이름을 새겨 준다', result: '이름을 새길 때마다 어깨가 가벼워졌다. 축복이 깃들었다.', effects: [{ kind: 'add_blessing', count: 1 }] },
      { label: '남은 짐을 뒤진다', result: '오래된 유물 하나와 떨쳐지지 않는 죄책감을 얻었다.', effects: [{ kind: 'add_random_relic' }, { kind: 'add_curse', count: 1 }] },
    ],
  },
];
