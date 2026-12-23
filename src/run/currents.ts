// 챕터 기류 (2026-12-23) — 챕터에 들어갈 때마다 그 챕터 전체에 걸리는 조건 하나. 좋은 쪽과 나쁜 쪽이 같이 온다.
// 일반 런의 챕터 1~3에만. 오늘의 도전·도전 모드(dailyConfig)·무한 던전·시련의 탑은 저마다 규칙이 있어 안 건다.
//
// 거는 곳: 적 HP·힘(combat.ts spawnEnemy), 첫 턴 카드·취약(combat.ts startCombat), 전투 골드·보상 카드 수(rules.ts rollReward),
// 상점 값(rules.ts buildShopItems), 모닥불 회복(rules.ts restHealAmount), 이긴 뒤 회복(rules.ts applyVictoryRewards).
// 화면: 지도 위 한 줄(map-ui.ts currentBar), 전투 로그 첫 줄.
// 숫자는 tools/level-sim.ts 머리 주석 "인장·챕터 기류·상점 변종" — 처음 안(적 HP +8%·핏빛 달 보스 힘·순풍 첫 턴 에너지)은 기류마다 ±6%p였다.
import { t } from '../i18n';
import { makeRng } from '../rng';
import type { RunState } from '../types';

export type CurrentId = 'gold_vein' | 'blood_moon' | 'tailwind' | 'market_day' | 'bloody_field' | 'sanctuary';

/** 손잡이 — on=false면 기류가 없는 것처럼 (시뮬 전후 비교용) */
export const CURRENT_TUNING = {
  on: true,
  /** 시뮬: 이 기류만 (하나씩 재기) */
  only: undefined as CurrentId | undefined,
  goldVeinGold: 1.6, goldVeinHp: 1.03,
  bloodMoonStr: 1, bloodMoonCards: 4,
  tailwindDraw: 1, tailwindRest: 0.85,
  marketPrice: 0.8, marketGold: 0.5,
  bloodyVuln: 1,
  sanctuaryHeal: 4, sanctuaryHp: 1.05,
};

export interface CurrentDef {
  id: CurrentId;
  icon: string;
  readonly name: string;
  /** 좋은 쪽 · 나쁜 쪽 한 줄 */
  readonly desc: string;
}

const pct = (m: number) => `${Math.round(Math.abs(m - 1) * 100)}%`;

export const CURRENT_DEFS: Record<CurrentId, CurrentDef> = {
  gold_vein: {
    id: 'gold_vein', icon: '💰',
    get name() { return t('황금 광맥'); },
    get desc() { return t('전투 골드 +{a} · 적 HP +{b}').replace('{a}', pct(CURRENT_TUNING.goldVeinGold)).replace('{b}', pct(CURRENT_TUNING.goldVeinHp)); },
  },
  blood_moon: {
    id: 'blood_moon', icon: '🌕',
    get name() { return t('핏빛 달'); },
    get desc() { return t('보상 카드 {a}장 중 고르기 · 엘리트 힘 +{b}').replace('{a}', String(CURRENT_TUNING.bloodMoonCards)).replace('{b}', String(CURRENT_TUNING.bloodMoonStr)); },
  },
  tailwind: {
    id: 'tailwind', icon: '🍃',
    get name() { return t('순풍'); },
    get desc() { return t('전투 첫 턴 카드 +{a}장 · 모닥불 회복 -{b}').replace('{a}', String(CURRENT_TUNING.tailwindDraw)).replace('{b}', pct(CURRENT_TUNING.tailwindRest)); },
  },
  market_day: {
    id: 'market_day', icon: '🏮',
    get name() { return t('장날'); },
    get desc() { return t('상점 값 -{a} · 전투 골드 -{b}').replace('{a}', pct(CURRENT_TUNING.marketPrice)).replace('{b}', pct(CURRENT_TUNING.marketGold)); },
  },
  bloody_field: {
    id: 'bloody_field', icon: '⚔',
    get name() { return t('피의 전장'); },
    get desc() { return t('전투 시작 시 나와 모든 적이 취약 {a}').replace('{a}', String(CURRENT_TUNING.bloodyVuln)); },
  },
  sanctuary: {
    id: 'sanctuary', icon: '✨',
    get name() { return t('성역의 기운'); },
    get desc() { return t('전투에서 이기면 HP +{a} · 적 HP +{b}').replace('{a}', String(CURRENT_TUNING.sanctuaryHeal)).replace('{b}', pct(CURRENT_TUNING.sanctuaryHp)); },
  },
};

export const CURRENT_IDS = Object.keys(CURRENT_DEFS) as CurrentId[];

/** 이 런이 기류를 받는가 — 일반 런의 챕터 1~3 */
export function currentsApply(run: RunState): boolean {
  return CURRENT_TUNING.on && !run.dailyConfig && !run.endless && run.chapter >= 1 && run.chapter <= 3;
}

/** 챕터에 들어갈 때 부른다 (state.ts startNewRun·startNextChapter). 같은 런·같은 챕터면 늘 같다.
 *  바로 앞 챕터와 같은 기류는 피한다. */
export function rollCurrent(run: RunState): void {
  if (!currentsApply(run)) { run.current = undefined; return; }
  const rng = makeRng(run.seed * 7919 + run.chapter * 104729 + 11);
  const prev = run.current?.id;
  const pool = CURRENT_IDS.filter((id) => id !== prev);
  const id = pool[Math.floor(rng() * pool.length)];
  run.current = { ch: run.chapter, id: CURRENT_TUNING.only ?? id };
}

/** 지금 걸린 기류 (없으면 null) */
export function activeCurrent(run: RunState | null | undefined): CurrentId | null {
  if (!run || !run.current || run.current.ch !== run.chapter || !currentsApply(run)) return null;
  return run.current.id;
}

/** 적 HP 배수 */
export function currentEnemyHpMult(run: RunState | null | undefined): number {
  const c = activeCurrent(run);
  return c === 'gold_vein' ? CURRENT_TUNING.goldVeinHp : c === 'sanctuary' ? CURRENT_TUNING.sanctuaryHp : 1;
}

/** 전투 보상 골드 배수 */
export function currentGoldMult(run: RunState): number {
  const c = activeCurrent(run);
  return c === 'gold_vein' ? CURRENT_TUNING.goldVeinGold : c === 'market_day' ? CURRENT_TUNING.marketGold : 1;
}
