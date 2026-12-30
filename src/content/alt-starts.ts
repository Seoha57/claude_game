// 직업마다 두 번째 시작 (2026-12-30) — 그 직업으로 던전을 한 번 깨면 캐릭터 선택에서 고를 수 있다.
// 시작 덱 10장과 두 번째 시작 유물(시그니처)이 바뀐다. 첫 시작 유물은 그대로라 런 내내 도는 회복은 남는다.
// 직업 하나를 다른 방식으로 한 번 더 하게 만드는 것이 목적이라, 덱은 이미 있는 카드로 짜고 유물만 새로 만들었다.
//
// 고른 시작은 RunState.start('alt')에 남는다(없으면 기본). 언제 여는지는 release.ts RELEASES의 altStarts.
// 숫자를 맞춘 기록은 이 파일 아래쪽 ALT_STARTS 위 주석. 시뮬 손잡이 ALT_START=1(tools/level-sim.ts), 효과는 ALT_<이름>=N.
import { t } from '../i18n';
import { loadStats } from '../stats';
import { isAllContent, isAltStartReleased } from '../release';
import type { CharacterClass } from '../types';

export type StartId = 'alt';

/** 두 번째 시작 유물의 효과 값 — 설명(relics.ts)과 전투(combat/)가 같이 읽는다 */
export const ALT_TUNING = {
  /** 응수의 칼자루: 직전이 방어 카드면 공격 데미지 + */
  riposte: 5,
  /** 저격 조준경: 매 턴 첫 공격 카드 데미지 + */
  sniper: 6,
  /** 가시나무 띠: 방어 카드마다 가시 + */
  bramble: 2,
  /** 꺼지지 않는 잉걸: 매 턴 첫 공격 카드에 맞은 적 화상 + */
  ember: 3,
  /** 징벌의 성구: 회복·재생이 발동할 때마다 무작위 적에게 */
  verdict: 3,
  /** 표창 주머니: 한 턴의 세 번째 카드에 무작위 적에게 */
  shuriken: 8,
  /** 공물 제단: 카드가 소멸할 때마다 방어도 · 무작위 적에게 */
  altarBlock: 2,
  altarDmg: 3,
  /** 룰렛 구슬: 🎲 이 값 이상이면 에너지 +1 */
  rouletteAt: 3,
  /** 핏방울 종: HP를 잃는 카드마다 모든 적에게 */
  bell: 3,
  /** 기병창: 방어도가 lanceAt 이상이면 공격 데미지 + */
  lance: 6,
  lanceAt: 8,
  /** 작은 풍경: 선율을 이을 때마다 무작위 적에게 */
  chime: 3,
};

export interface AltStart {
  name: string;
  /** 한 줄 소개 — 캐릭터 선택 */
  desc: string;
  /** 시작 덱 10장 (카드 id → 장수) */
  deck: Record<string, number>;
  /** 시그니처 유물 대신 드는 유물 */
  relic: string;
  /** 기본 시작과 견준 시작 HP [A0, A5, A10] — 사이는 직선 */
  hp: [number, number, number];
}

// 난이도 맞춤 (2026-12-30, tools/level-sim.ts ALT_START=1) — 목표는 같은 직업의 기본 시작과 같은 승률.
//   유물 세기 (시드 1000, A0, 600판, 덱을 다 정하기 전·HP 차이 0): 징벌 2 → 69.5% · 3 → 71.8 · 4 → 76.5 / 제단 방어 2·피해 2 → 78.5 ·
//   1·3 → 78.2(처음엔 회복 2도 줬는데 81%라 뺐다) / 풍경 2 → 49.5 · 3 → 55.5 · 4 → 66.7 / 기병창 4 → 42.4 · 6 → 51.3 · 8 → 57.5 /
//   가시 1 → 47.5 · 2 → 55.8 / 룰렛 4 이상 → 59.8 · 3 이상 → 68.5 / 핏방울 종 2 → 53.9 · 3 → 61.6 / 조준경 5 → 51.0 · 6 → 57.1.
//   남은 차이는 시작 HP로 (HP 1에 승률 A0 0.9 · A5 0.75 · A10 0.3~0.5%p쯤).
//   600판으로 맞춘 첫 HP는 처음 보는 시드 91000000(2000판)에서 마법사 A0 +8.5, 혈술사 A5 +5.6, 음유시인 A5 -5.1,
//   격투가 A5 -5.0%p로 어긋나 있어 다시 맞췄다.
//   고친 뒤 처음 보는 시드 230000000, 직업당 2000판 (기본 → 두 번째): 평균 A0 56.4 → 56.4, A5 32.6 → 32.4, A10 7.1 → 7.3.
//   직업별 차이는 A0 -1.9(마법사)~+1.7, A5 -2.5(성직자·혈술사)~+2.3(격투가), A10 -2.1(공학자)~+2.3(도적).
export const ALT_STARTS: Record<CharacterClass, AltStart> = {
  swordmaster: {
    get name() { return t('응수의 검'); },
    get desc() { return t('막고 되갚는다. 방어 카드 다음의 공격이 날카롭다.'); },
    deck: { strike: 4, defend: 4, sword_phantom: 1, dropkick: 1 },
    relic: 'riposte_hilt', hp: [-2, -1, -2],
  },
  gunner: {
    get name() { return t('명사수'); },
    get desc() { return t('턴마다 첫 발에 건다. 무엇을 먼저 쏠지가 전부다.'); },
    deck: { g_rising_shot: 4, g_reload: 4, g_headshot: 1, g_western_fire: 1 },
    relic: 'snipers_scope', hp: [-1, 1, 0],
  },
  fighter: {
    get name() { return t('가시 권법'); },
    get desc() { return t('막을수록 가시가 돋는다. 때리는 적이 먼저 쓰러진다.'); },
    deck: { f_quick_kick: 4, f_nen_guard: 4, f_aerial_stomp: 1, f_counter: 1 },
    relic: 'bramble_band', hp: [1, 3, 1],
  },
  magician: {
    get name() { return t('화염술사'); },
    get desc() { return t('불을 붙이고 버틴다. 화상이 쌓일수록 적이 저절로 탄다.'); },
    deck: { m_magic_missile: 4, m_aura_shield: 4, m_lantern: 1, m_air_lantern: 1 },
    relic: 'undying_ember', hp: [-11, -6, -1],
  },
  priest: {
    get name() { return t('징벌의 사제'); },
    get desc() { return t('회복이 곧 공격이다. 상처가 아물 때마다 적이 벌을 받는다.'); },
    deck: { p_smash: 5, p_holy_guard: 3, p_smite: 2 },
    relic: 'verdict_scripture', hp: [-13, -13, -5],
  },
  thief: {
    get name() { return t('표창 연격'); },
    get desc() { return t('가벼운 카드를 몰아 낸다. 세 번째 카드마다 표창이 난다.'); },
    deck: { t_slicer: 4, t_bone_shield: 4, t_poison_dagger: 1, t_quick_step: 1 },
    relic: 'shuriken_pouch', hp: [0, 4, 0],
  },
  summoner: {
    get name() { return t('공물 의식'); },
    get desc() { return t('카드를 바쳐 힘을 얻는다. 소멸할 때마다 제단이 답한다.'); },
    deck: { s_spirit_bolt: 5, s_ward: 3, s_summon_earth: 1, s_dark_pact: 1 },
    relic: 'offering_altar', hp: [-5, 0, 3],
  },
  engineer: {
    get name() { return t('수동 조종'); },
    get desc() { return t('직접 방아쇠를 당긴다. 턴마다 첫 공격에 드론이 함께 쏜다.'); },
    deck: { n_wrench: 4, n_shield_gen: 3, n_micro_drone: 2, n_precise: 1 },
    relic: 'manual_controller', hp: [4, 1, 3],
  },
  gambler: {
    get name() { return t('큰손'); },
    get desc() { return t('높은 눈에 건다. 큰 눈이 나온 턴에는 한 번 더 움직인다.'); },
    deck: { b_dice_throw: 4, b_bluff: 4, b_coin_toss: 1, b_ante_up: 1 },
    relic: 'roulette_ball', hp: [-15, -17, -17],
  },
  blood_mage: {
    get name() { return t('핏방울 의식'); },
    get desc() { return t('흘린 피가 사방으로 튄다. HP를 쓸수록 모든 적이 다친다.'); },
    deck: { v_blood_strike: 4, v_crimson_guard: 3, v_blood_offering: 1, v_sanguine_armor: 1, v_drain: 1 },
    relic: 'blood_bell', hp: [-4, -3, 0],
  },
  knight: {
    get name() { return t('돌격 기사'); },
    get desc() { return t('방패를 앞세우고 찌른다. 방어도가 서 있을 때 창이 무겁다.'); },
    deck: { k_strike: 4, k_guard: 4, k_spear_thrust: 1, k_shield_rush: 1 },
    relic: 'cavalry_lance', hp: [4, 6, 6],
  },
  bard: {
    get name() { return t('독주자'); },
    get desc() { return t('음 하나하나가 무기다. 선율을 끊지 않고 길게 잇는다.'); },
    deck: { r_strum: 3, r_hum: 3, r_high_note: 2, r_staccato: 1, r_rest_note: 1 },
    relic: 'wind_chime', hp: [-2, -1, -6],
  },
};

/** 두 번째 시작 유물 → 그 직업 */
export const ALT_RELIC_CLASS: Record<string, CharacterClass> = Object.fromEntries(
  (Object.keys(ALT_STARTS) as CharacterClass[]).map((c) => [ALT_STARTS[c].relic, c]));

/** 두 번째 시작의 HP 차이 (등반 단계별, 사이는 직선) */
export function altHpDelta(cls: CharacterClass, ascension: number): number {
  const [a0, a5, a10] = ALT_STARTS[cls].hp;
  const l = Math.max(0, Math.min(10, ascension));
  return Math.round(l <= 5 ? a0 + ((a5 - a0) * l) / 5 : a5 + ((a10 - a5) * (l - 5)) / 5);
}

/** 그 직업으로 던전을 한 번 깼으면 열린다. 통계에서 도출하므로 다른 기기에서도 같이 열린다 */
export function isAltStartUnlocked(cls: CharacterClass): boolean {
  if (!isAltStartReleased()) return false;
  if (isAllContent()) return true; // 개발 서버·자동 점검·테스트
  try { return (loadStats().perCharacter[cls]?.wins ?? 0) > 0; } catch { return false; }
}
