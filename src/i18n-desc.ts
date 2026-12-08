// 카드·유물 설명문 번역.
//
// 설명문 572개를 통째로 번역하는 대신, 마침표로 쪼갠 **조각** 161개만 옮긴다.
// 조각은 재사용률이 높아서 ({n} 데미지.만 151번) 앞으로 추가될 카드도 대부분
// 자동으로 덮인다. 모르는 조각은 한국어 원문을 그대로 두므로 깨지지 않는다.

import { getLang } from './i18n';

const FRAGMENTS: Record<string, string> = {
  // 2026-11-30 공용 유물
  '전투 시작 시 물약 칸이 비어 있으면 무작위 물약 {n}개.': 'At combat start, gain {n} random potion if you have a free slot.',
  '전투 시작 시 카드 {n}장 드로우.': 'At combat start, draw {n}.',
  '매 턴 시작 시 무작위 적에게 화상 +{n}.': 'At the start of each turn, apply {n} Burn to a random enemy.',
  '방어 카드를 사용할 때마다 방어도 +{n}.': 'Whenever you play a Skill, gain {n} Block.',
  '상점 가격 {n}% 할인.': 'Shop prices are {n}% lower.',
  '한 턴에 카드를 {n}장째 사용하면 에너지 +{n}.': 'When you play your {n}th card in a turn, gain {n} Energy.',
  '물약을 사용할 때마다 방어도 +{n}, 카드 {n}장 드로우.': 'Whenever you use a potion, gain {n} Block and draw {n}.',
  '엘리트·보스 전투 시작 시 모든 적에게 취약 +{n}.': 'At the start of Elite and Boss combats, apply {n} Vulnerable to ALL enemies.',
  '전투에서 이길 때마다 최대 HP +{n}.': 'Whenever you win a combat, gain {n} Max HP.',
  '전투마다 처음 받는 공격 데미지를 {n}으로.': 'Each combat, the first attack damage you take becomes {n}.',
  '{n} 데미지.': 'Deal {n} damage.',
  '소멸.': 'Exhaust.',
  '방어도 +{n}.': 'Gain {n} Block.',
  'HP -{n}.': 'Lose {n} HP.',
  '{n}장 드로우.': 'Draw {n}.',
  '모든 적에게 {n} 데미지.': 'Deal {n} damage to ALL enemies.',
  '약화 +{n}.': 'Apply {n} Weak.',
  '취약 +{n}.': 'Apply {n} Vulnerable.',
  '{n} × 🎲 데미지.': 'Deal {n} × 🎲 damage.',
  '재생 +{n}.': 'Gain {n} Regen.',
  '{n} 데미지 {n}회.': 'Deal {n} damage {n} times.',
  '선천.': 'Innate.',
  '힘 +{n}.': 'Gain {n} Strength.',
  '{n} 회복.': 'Heal {n} HP.',
  '민첩 +{n}.': 'Gain {n} Dexterity.',
  '가시 +{n}.': 'Gain {n} Thorns.',
  '{n} × 🎲 방어도.': 'Gain {n} × 🎲 Block.',
  '에너지 +{n}.': 'Gain {n} Energy.',
  '중독 +{n}.': 'Apply {n} Poison.',
  '카드 {n}장 드로우.': 'Draw {n} cards.',
  '{n} 흡혈 데미지.': 'Deal {n} damage and heal that much.',
  '화상 +{n}.': 'Apply {n} Burn.',
  '처치 시 영구 데미지 +{n}.': 'On kill, permanently +{n} damage.',
  '유지.': 'Retain.',
  '사용할 때마다 영구 데미지 +{n}.': 'Each use permanently +{n} damage.',
  '턴 종료 시 방어도 +{n}.': 'At end of turn, gain {n} Block.',
  '금속화 +{n}.': 'Gain {n} Metallicize.',
  '{n} × 🎲 데미지 {n}회.': 'Deal {n} × 🎲 damage {n} times.',
  '직전이 공격이면 +{n} 데미지.': 'If the last card was an Attack, +{n} damage.',
  '무작위 카드 {n}장 소멸.': 'Exhaust {n} random cards.',
  '빙결 +{n}.': 'Apply {n} Freeze.',
  '이번 턴 {n}번째 이후 카드면 +{n} 데미지.': 'If this is card {n}+ this turn, +{n} damage.',
  '직전이 방어카드면 +{n} 데미지.': 'If the last card was a Skill, +{n} damage.',
  '다음 턴 🎲 → {n}.': 'Next turn, 🎲 → {n}.',
  '전투 시작 시 힘 +{n}.': 'At combat start, gain {n} Strength.',
  '매 턴 시작 시 HP {n} 회복.': 'At the start of each turn, heal {n} HP.',
  '{n} 데미지를 두 번.': 'Deal {n} damage twice.',
  '사용 불가.': 'Unplayable.',
  '(저주)': '(Curse)',
  '{n} × 🎲 회복.': 'Heal {n} × 🎲 HP.',
  '모든 적 약화 +{n}.': 'Apply {n} Weak to ALL enemies.',
  '드론 배치: 매턴 랜덤 적에게 {n} 데미지.': 'Deploy drone: each turn, deal {n} damage to a random enemy.',
  '모든 적에게 약화 +{n}.': 'Apply {n} Weak to ALL enemies.',
  '{n} 데미지를 세 번.': 'Deal {n} damage three times.',
  '{n} × 🎲 재생.': 'Gain {n} × 🎲 Regen.',
  '턴 시작 시 힘 +{n}.': 'At the start of each turn, gain {n} Strength.',
  '전투 시작 시 방어도 +{n}.': 'At combat start, gain {n} Block.',
  '이번 턴 첫 카드면 +{n} 데미지.': 'If this is your first card this turn, +{n} damage.',
  '직전이 공격이면 {n}장 드로우.': 'If the last card was an Attack, draw {n}.',
  '최대 HP -{n}.': 'Max HP -{n}.',
  '모든 적에게 중독 +{n}.': 'Apply {n} Poison to ALL enemies.',
  '모든 적에게 {n} × 🎲 데미지.': 'Deal {n} × 🎲 damage to ALL enemies.',
  '데미지 = {n} × 이번 전투 누적 공격 수.': 'Damage = {n} × attacks played this combat.',
  '매 턴 시작 시 카드 {n}장 추가로 드로우.': 'At the start of each turn, draw {n} extra card.',
  '(축복)': '(Blessing)',
  '의식 +{n}.': 'Gain {n} Ritual.',
  '드론 배치: {n}턴마다 랜덤 적에게 빙결 +{n}.': 'Deploy drone: every {n} turns, apply {n} Freeze to a random enemy.',
  '{n} 흡혈 데미지를 두 번.': 'Deal {n} damage and heal that much, twice.',
  '🎲 최솟값 {n}.': '🎲 minimum {n}.',
  '전투 시작 시 카드 {n}장 드로우, 방어도 +{n}.': 'At combat start, draw {n} and gain {n} Block.',
  '카드 소멸 시 방어도 +{n}.': 'Whenever a card is Exhausted, gain {n} Block.',
  '드론 배치: {n}턴마다 모든 적에게 {n} 데미지.': 'Deploy drone: every {n} turns, deal {n} damage to ALL enemies.',
  '모든 적에게 빙결 +{n}.': 'Apply {n} Freeze to ALL enemies.',
  '직전이 공격이면 +{n} × 🎲.': 'If the last card was an Attack, +{n} × 🎲.',
  '이번 턴 {n}번째 이후 카드면 +{n}회 추가.': 'If this is card {n}+ this turn, {n} extra hits.',
  '모든 적에게 {n} 데미지 {n}회.': 'Deal {n} damage {n} times to ALL enemies.',
  '직전이 방어카드면 방어도 +{n}.': 'If the last card was a Skill, gain {n} Block.',
  '드론 배치: {n}턴마다 방어도 +{n}.': 'Deploy drone: every {n} turns, gain {n} Block.',
  '드론 배치: 매턴 {n}장 드로우.': 'Deploy drone: draw {n} each turn.',
  '모든 적에게 빙결 +{n}, 약화 +{n}.': 'Apply {n} Freeze and {n} Weak to ALL enemies.',
  '주사위 최솟값 {n}.': 'Dice minimum {n}.',
  '이번 턴 첫 카드면 +{n} × 🎲.': 'If this is your first card this turn, +{n} × 🎲.',
  '직전이 효과카드면 화상 +{n}.': 'If the last card was a Power, apply {n} Burn.',
  '배치된 모든 드론 즉시 {n}회 발사.': 'All deployed drones fire {n} times immediately.',
  '이번 턴 {n}번째 이후 카드면 +{n} 데미지 추가.': 'If this is card {n}+ this turn, +{n} more damage.',
  'HP를 잃는 카드 사용 시 힘 +{n}.': 'Whenever you play a card that costs HP, gain {n} Strength.',
  '전투 시작 시 가시 +{n}.': 'At combat start, gain {n} Thorns.',
  '전투 종료 시 추가로 {n} 회복.': 'At combat end, heal an extra {n} HP.',
  '드론 배치: 매턴 힘 +{n}.': 'Deploy drone: gain {n} Strength each turn.',
  '(드론 데미지 강화)': '(Drone damage up)',
  '카드 소멸 시 힘 +{n}.': 'Whenever a card is Exhausted, gain {n} Strength.',
  '드론 배치: 매턴 랜덤 적에게 화상 +{n}.': 'Deploy drone: each turn, apply {n} Burn to a random enemy.',
  '전투 시작 시 재생 +{n}.': 'At combat start, gain {n} Regen.',
  '덱에 상처 {n}장 추가.': 'Add {n} Wound to your deck.',
  '드론 배치: {n}턴마다 랜덤 적에게 {n} 데미지.': 'Deploy drone: every {n} turns, deal {n} damage to a random enemy.',
  '{n} × 🎲 데미지를 두 번.': 'Deal {n} × 🎲 damage twice.',
  '빙결 +🎲.': 'Apply 🎲 Freeze.',
  '{n} × 🎲 빙결.': 'Apply {n} × 🎲 Freeze.',
  '직전이 공격이면 방어도 +{n}.': 'If the last card was an Attack, gain {n} Block.',
  '이번 턴 첫 공격이면 +{n}.': 'If this is your first attack this turn, +{n}.',
  '이번 턴 첫 카드면 에너지 +{n}, {n}장 드로우.': 'If this is your first card this turn, gain {n} Energy and draw {n}.',
  '카드 소멸 시 카드 {n}장 드로우.': 'Whenever a card is Exhausted, draw {n}.',
  '데미지 = {n} × 이번 턴 사용한 카드 수.': 'Damage = {n} × cards played this turn.',
  '직전이 효과카드면 +{n} 데미지.': 'If the last card was a Power, +{n} damage.',
  '{n} × 🎲 중독.': 'Apply {n} × 🎲 Poison.',
  '모든 적에게 취약 +{n}, 약화 +{n}.': 'Apply {n} Vulnerable and {n} Weak to ALL enemies.',
  '직전이 방어카드면 중독 +{n}.': 'If the last card was a Skill, apply {n} Poison.',
  '모든 적에게 {n} 흡혈 데미지.': 'Deal {n} damage to ALL enemies and heal that much.',
  '최대 에너지 +{n}.': 'Max Energy +{n}.',
  '직전이 방어카드면 에너지 +{n}.': 'If the last card was a Skill, gain {n} Energy.',
  '턴 종료 시 손에 있으면 약화 +{n}.': 'If held at end of turn, gain {n} Weak.',
  '적 방어도를 무시한다.': 'Ignores enemy Block.',
  '.': '',
  '정도의 강타.': '... or so the legend goes.',
  '공격 카드 {n}회마다 힘 +{n}.': 'Every {n} attack cards, gain {n} Strength.',
  '매 턴 시작 시 무작위 적에게 데미지({n}, {n}턴째부터 +{n}), HP +{n} 회복.': 'At the start of each turn, deal {n} damage to a random enemy (from turn {n}, +{n}) and heal {n} HP.',
  '전투 승리 시 {n}% 확률로 물약 {n}개.': 'On combat victory, {n}% chance for {n} potion.',
  '전투 시작 시 모든 적에게 약화 +{n}.': 'At combat start, apply {n} Weak to ALL enemies.',
  '전투 시작 시 모든 적에게 취약 +{n}, 카드 {n}장 드로우.': 'At combat start, apply {n} Vulnerable to ALL enemies and draw {n}.',
  '매 턴 시작 시 방어도 +{n}.': 'At the start of each turn, gain {n} Block.',
  '{n}번째 공격마다 +{n} 데미지.': 'Every {n}th attack deals +{n} damage.',
  '전투 시작 시 힘 +{n}, 방어도 +{n}.': 'At combat start, gain {n} Strength and {n} Block.',
  '전투 시작 시 힘 +{n} 추가.': 'At combat start, gain {n} extra Strength.',
  '전투 시작 시 모든 적에게 중독 +{n}.': 'At combat start, apply {n} Poison to ALL enemies.',
  '전투 시작 시 {n}장 드로우, 힘 +{n}.': 'At combat start, draw {n} and gain {n} Strength.',
  '전투 시작 시 카드 {n}장 추가로 드로우.': 'At combat start, draw {n} extra card.',
  '카드 소멸 시 에너지 +{n}, 카드 {n}장 드로우.': 'Whenever a card is Exhausted, gain {n} Energy and draw {n}.',
  'power 카드 사용 시 랜덤 적에게 {n} 데미지, 방어도 +{n}.': 'Whenever you play a Power, deal {n} damage to a random enemy and gain {n} Block.',
  'power 카드 사용 시 방어도 +{n}.': 'Whenever you play a Power, gain {n} Block.',
  '전투 시작 시 힘 +{n}, 민첩 +{n}.': 'At combat start, gain {n} Strength and {n} Dexterity.',
  '전투 시작 시 재생 +{n}, 금속화 +{n}.': 'At combat start, gain {n} Regen and {n} Metallicize.',
  '전투 시작 시 경량 드론 배치 ({n} 데미지).': 'At combat start, deploy a light drone ({n} damage).',
  '{n}턴째부터 매 턴 힘 +{n}.': 'From turn {n}, gain {n} Strength each turn.',
  '코스트 감소.': 'Costs less.',
  '전투 시작 시 민첩 +{n}.': 'At combat start, gain {n} Dexterity.',
  'HP를 잃는 카드 사용 시 잃은 HP의 {n}배 방어도 획득.': 'Whenever you play a card that costs HP, gain Block equal to {n}× the HP lost.',
  '공격 카드 {n}회 사용마다 힘 +{n}, 카드 {n}장 드로우.': 'Every {n} attack cards, gain {n} Strength and draw {n}.',
  '전투 시작 시 에너지 +{n}.': 'At combat start, gain {n} Energy.',
  '매 턴 시작 시 무작위 적에게 {n} 데미지.': 'At the start of each turn, deal {n} damage to a random enemy.',
  '재생이 소모되지 않는다.': 'Regen does not decay.',
  'HP를 잃는 카드 사용 시 방어도 +{n} (턴당 {n}회).': 'Whenever you play a card that costs HP, gain {n} Block ({n}× per turn).',
  '소멸 불가.': 'Cannot be Exhausted.',
  '전투 승리 시 골드 +{n}.': 'On combat victory, gain {n} Gold.',
  '전투 시작 시 주사위 최솟값 {n} (첫 전투 턴).': 'At combat start, dice minimum {n} (first combat turn).',
  '최대 HP +{n}.': 'Max HP +{n}.',
  'HP를 잃는 카드 사용 시 방어도 +N, 힘 +{n}.': 'Whenever you play a card that costs HP, gain N Block and {n} Strength.',
  '전투 시작 시 방어도 +{n}, 가시 +{n}.': 'At combat start, gain {n} Block and {n} Thorns.',
  '방어 카드 사용 시 카드 {n}장 드로우, 방어도 +{n} (턴당 {n}회).': 'Whenever you play a Skill, draw {n} and gain {n} Block ({n}× per turn).',
  'HP를 잃는 카드 사용 시 잃은 HP만큼 방어도 획득.': 'Whenever you play a card that costs HP, gain Block equal to the HP lost.',
  '매 턴 시작 시 무작위 적에게 약화 +{n}.': 'At the start of each turn, apply {n} Weak to a random enemy.',
  '전투 승리 시 HP {n} 회복, 골드 +{n}.': 'On combat victory, heal {n} HP and gain {n} Gold.',
  '전투 시작 시 힘 +{n}, 카드 {n}장 드로우.': 'At combat start, gain {n} Strength and draw {n}.',
  '회복/재생이 발동할 때 방어도 +{n}.': 'Whenever you heal or Regen triggers, gain {n} Block.',
  '전투 시작 시 금속화 +{n}.': 'At combat start, gain {n} Metallicize.',
  '전투 시작 시 에너지 +{n}, 카드 {n}장 드로우.': 'At combat start, gain {n} Energy and draw {n}.',
  '턴 종료 시 손에 있으면 HP -{n}.': 'If held at end of turn, lose {n} HP.',
  '전투 시작 시 모든 적에게 화상 +{n}.': 'At combat start, apply {n} Burn to ALL enemies.',
  '전투 시작 시 모든 적에게 쇠약 +{n}.': 'At combat start, apply {n} Frail to ALL enemies.',
  '매 턴 시작 시 힘 +{n}.': 'At the start of each turn, gain {n} Strength.',
  '카드 소멸 시 에너지 +{n}.': 'Whenever a card is Exhausted, gain {n} Energy.',
  '전투 시작 시 모든 적에게 약화 +{n}, 취약 +{n}.': 'At combat start, apply {n} Weak and {n} Vulnerable to ALL enemies.',
  '매 턴 첫 공격이 적에게 중독 +{n}.': 'Your first attack each turn applies {n} Poison.',
  '매 {n}번째 공격은 데미지 {n}배.': 'Every {n}th attack deals {n}× damage.',
  '전투 종료 시 HP가 {n}% 이하면 {n} 회복.': 'At combat end, if HP is {n}% or below, heal {n}.',
  '한 턴에 카드 {n}장 이상 사용 시 힘 +{n} (턴당 {n}회).': 'Playing {n}+ cards in a turn grants {n} Strength ({n}× per turn).',
  '주사위가 {n}이면 다시 굴림.': 'Reroll the dice if it shows {n}.',
  '삭제된 카드': 'Removed card',
  'HP를 잃는 카드 사용 시 방어도 +{n}N, 힘 +{n}.': 'Whenever you play a card that costs HP, gain {n}N Block and {n} Strength.',
  '전투 종료 시 HP {n} 추가 회복.': 'At combat end, heal an extra {n} HP.',
  '전투 시작 시 가시 +{n}, 방어도 +{n}.': 'At combat start, gain {n} Thorns and {n} Block.',
  '매 턴 시작 시 모든 적에게 취약 +{n}.': 'At the start of each turn, apply {n} Vulnerable to ALL enemies.',
  '전투 시작 시 금속화 +{n} (턴 종료 시 방어도 +{n}).': 'At combat start, gain {n} Metallicize (gain {n} Block at end of turn).',
  // 방패기사 (2026-12-08)
  '방어도만큼 데미지.': 'Deal damage equal to your Block.',
  '모든 적에게 방어도만큼 데미지.': 'Deal damage equal to your Block to ALL enemies.',
  '방어도의 {n}%만큼 데미지.': 'Deal {n}% of your Block as damage.',
  '모든 적에게 방어도의 {n}%만큼 데미지.': 'Deal {n}% of your Block as damage to ALL enemies.',
  '방어도의 {n}배만큼 데미지.': 'Deal damage equal to {n}× your Block.',
  '방어도를 모두 잃는다.': 'Lose all your Block.',
  '방어도를 {n}배로.': 'Multiply your Block by {n}.',
  '견고 +{n}.': 'Gain {n}% Bulwark.',
  '방어도가 {n} 이상이면 +{n} 데미지.': 'If you have at least {n} Block, +{n} damage.',
  '턴 종료 시 방어도의 {n}%만큼 모든 적에게 데미지.': 'At the end of your turn, deal {n}% of your Block as damage to ALL enemies.',
  '방어도를 얻는 카드를 낼 때마다 무작위 적에게 {n} 데미지.': 'Whenever you play a card that gains Block, deal {n} damage to a random enemy.',
  '전투 시작 시 견고 +{n} (턴이 넘어가도 방어도의 {n}%가 남는다).': 'At combat start, gain {n}% Bulwark (keep {n}% of your Block between turns).',
  '직전이 공격이면 에너지 +{n}.': 'If the previous card was an Attack, gain {n} Energy.',
};

/** 숫자를 {n}으로 바꿔 조각 사전을 찾고, 번역문에 원래 숫자를 되꽂는다. */
export function tDesc(korean: string): string {
  if (getLang() === 'ko') return korean;
  const parts = korean.split(/(?<=[.!])\s*/).filter((s) => s.length > 0);
  return parts
    .map((part) => {
      const nums: string[] = [];
      const key = part.replace(/\d+/g, (m) => { nums.push(m); return '{n}'; });
      const en = FRAGMENTS[key];
      if (en === undefined) return part;
      let i = 0;
      return en.replace(/\{n\}/g, () => nums[i++] ?? '?');
    })
    .filter((s) => s.length > 0)
    .join(' ')
    // '무시한다... 정도의'처럼 말줄임표가 마침표 조각으로 쪼개진 것을 다시 붙인다.
    .replace(/\. \.\.\./g, '...')
    // 조각은 숫자 자리가 {n} 하나라 단수·복수를 모른다. 1이면 단수로, 2 이상이면 복수로.
    .replace(/\b1 (random |extra )?(card|time|hit)s\b/g, '1 $1$2')
    .replace(/\b(?!1 )(\d+) extra card\b/g, '$1 extra cards');
}

// ── 적 행동 예고 ─────────────────────────────────────────────────
// 예고 문구("힘+3, 가시+4", "10 + 취약 +1", "격노: 힘 +2")는 숫자와 상태 이름의
// 조합이라 문장 표 대신 낱말 표로 옮긴다. 긴 말부터 바꿔야 "광기의 힘"이
// "광기"+"힘"으로 쪼개지지 않는다. 숫자·기호·구두점은 그대로 둔다.

const INTENT_PHRASES: [RegExp, string][] = [
  [/카드 (\d+)장 버림/g, 'discard $1'],
  [/저주 (\d+)장 → 버림/g, 'discard $1'],
  [/\(매 턴 힘 누적\)/g, '(Strength each turn)'],
];

const INTENT_WORDS: Record<string, string> = {
  '태고의 분노': 'Primal Rage',
  '광기의 힘': 'Mad Strength',
  '용의 분노': "Dragon's Fury",
  '가시 준비': 'Thorns ready',
  '불꽃숨결': 'Fire Breath',
  '대마법': 'Grand Spell',
  '금속화': 'Metallicize',
  '데미지': 'damage',
  '가속': 'Haste',
  '광기': 'Frenzy',
  '격노': 'Enrage',
  '분노': 'Rage',
  '예열': 'Warm-up',
  '충전': 'charging',
  '정화': 'Cleanse',
  '시작': 'Opening',
  '흡혈': 'Lifesteal',
  '방어': 'Block',
  '가시': 'Thorns',
  '의식': 'Ritual',
  '약화': 'Weak',
  '취약': 'Vulnerable',
  '쇠약': 'Frail',
  '약함': 'Frail',
  '중독': 'Poison',
  '재생': 'Regen',
  '화상': 'Burn',
  '힘': 'Strength',
};
const INTENT_WORD_RE = new RegExp(
  Object.keys(INTENT_WORDS).sort((a, b) => b.length - a.length).join('|'), 'g');

export function tIntent(korean: string): string {
  if (getLang() === 'ko') return korean;
  let s = korean;
  for (const [re, en] of INTENT_PHRASES) s = s.replace(re, en);
  return s.replace(INTENT_WORD_RE, (w) => INTENT_WORDS[w]);
}
