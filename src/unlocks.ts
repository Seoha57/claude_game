// ─────────────────────────────────────────────────────────────────
// 언락 시스템
//
// 카드/유물 희귀도에 따라 잠금 단계가 다르고, 플레이어 통계
// (totalWins, totalTrueWins)에 따라 자동 해제됨.
// 별도 저장 없이 stats.ts의 데이터로 도출.
// ─────────────────────────────────────────────────────────────────

import type { CardRarity, CardDef, RelicDef } from './types';
import { loadStats } from './stats';
import { isUnlocked as isAchUnlocked, ACHIEVEMENTS } from './achievements';
import { t } from './i18n';
import { isRelicReleased, isCardReleased, isClassReleased, isModeReleased, releasedMaxAscension } from './release';
import { UNLOCKABLE_CLASSES, isClassUnlocked } from './class-unlocks';
import { ALL_MODES, isModeUnlocked } from './mode-unlocks';
import { getUnlockedMax } from './ascension';

export type UnlockReq = 'always' | 'any_win' | 'wins_3' | 'true_win' | `ach:${string}`;

// 희귀도 기본 잠금 단계 — 진엔딩이 어려워서 락이 영원히 안 풀리는 일을 피하려고 완화.
// 보스 유물은 챕터 클리어로 자동 획득되니까 항상 노출.
function defaultReqForCardRarity(r: CardRarity): UnlockReq {
  if (r === 'starter' || r === 'common') return 'always';
  if (r === 'uncommon') return 'any_win';
  return 'wins_3';
}

function defaultReqForRelicRarity(r: RelicDef['rarity']): UnlockReq {
  if (r === 'starter' || r === 'common') return 'always';
  if (r === 'uncommon') return 'any_win';
  if (r === 'rare') return 'wins_3';
  return 'always';
}

// 특정 아이템 override — 희귀도 기본에서 벗어나야 할 때만 추가
const CARD_OVERRIDES: Record<string, UnlockReq> = {
  // 예: 특정 시그니처 카드를 처음부터 풀기
};
const RELIC_OVERRIDES: Record<string, UnlockReq> = {
  master_scabbard: 'ach:sword_clear',
  incendiary_round: 'ach:pyromaniac',
  iron_gauntlet: 'ach:iron_wall',
  arcane_focus: 'ach:mage_clear',
  blessed_water: 'ach:priest_clear',
  lethal_poison: 'ach:venomous',
  soul_crystal: 'ach:soul_eater',
  champion_belt: 'ach:all_classes_win',
  storm_core: 'ach:asc5',
};

export function cardUnlockReq(def: CardDef): UnlockReq {
  return CARD_OVERRIDES[def.id] ?? defaultReqForCardRarity(def.rarity);
}

export function relicUnlockReq(def: RelicDef): UnlockReq {
  return RELIC_OVERRIDES[def.id] ?? defaultReqForRelicRarity(def.rarity);
}

// 현재 플레이어 진행 상태에서 해당 잠금 단계가 풀려있는가
export function isReqMet(req: UnlockReq): boolean {
  if (req === 'always') return true;
  if (req.startsWith('ach:')) return isAchUnlocked(req.slice(4));
  const s = loadStats();
  const wins = s.totalWins + s.totalTrueWins;
  const trueWins = s.totalTrueWins;
  if (req === 'any_win') return wins >= 1;
  if (req === 'wins_3') return wins >= 3;
  if (req === 'true_win') return trueWins >= 1;
  return false;
}

export function isCardUnlocked(def: CardDef): boolean {
  return isCardReleased(def.id) && isReqMet(cardUnlockReq(def));
}

export function isRelicUnlocked(def: RelicDef): boolean {
  return isRelicReleased(def.id) && isReqMet(relicUnlockReq(def));
}

// UI 라벨용 한국어 요구사항 텍스트
export function reqLabel(req: UnlockReq): string {
  if (req === 'always') return '';
  if (req === 'any_win') return `🔒 ${t('첫 승리 시 해제')}`;
  if (req === 'wins_3') return `🔒 ${t('3회 승리 시 해제')}`;
  if (req === 'true_win') return `🔒 ${t('진엔딩 클리어 시 해제')}`;
  if (req.startsWith('ach:')) {
    const ach = ACHIEVEMENTS.find((a) => a.id === req.slice(4));
    return ach ? `🔒 '${ach.title}' ${t('도전과제 달성 시 해제')}` : `🔒 ${t('도전과제 달성 시 해제')}`;
  }
  return '';
}

export type ContentPart = 'classes' | 'modes' | 'ascension' | 'cards';

/**
 * 제목 화면의 "콘텐츠 N% 해금됨" (2026-12-10 테스터: 처음 깔고 검사 A0 한 판에 75%).
 * 예전에는 처음부터 열려 있는 기본·일반 카드와 유물까지 "해금됨"으로 세서, 아무것도 안 한 사람도 70%를 넘었다.
 * 이제는 벌어서 여는 것만 하나씩 센다 — 직업(시작 셋 빼고)·모드·등반 단계(A1~)·카드·유물 해금 단계.
 * 카드·유물은 장 수가 아니라 단계로 센다(첫 승리·3승·업적마다 하나). 첫 승리 한 번에 언커먼 백몇십 장이
 * 한꺼번에 풀려서, 장 수로 세면 한 판에 절반을 넘었다(갈래 평균으로 재 보니 1주차 첫 승리 63%).
 * 아직 안 나온 것(출시 일정)은 빼고 센다. 1주차 일정에서 새로 깐 사람 0% · 패배 한 판 0% · A0 첫 승리 26% · 3승 42%
 * (전부 열린 일정: 2% · 17% · 32%).
 */
export function contentProgress(
  allCards: CardDef[],
  allRelics: RelicDef[],
): { pct: number; parts: Record<ContentPart, { unlocked: number; total: number }> } {
  const count = <T>(items: T[], open: (x: T) => boolean) => ({ unlocked: items.filter(open).length, total: items.length });
  const steps = new Set<UnlockReq>([
    ...allCards.filter((c) => isCardReleased(c.id)).map(cardUnlockReq),
    ...allRelics.filter((r) => isRelicReleased(r.id)).map(relicUnlockReq),
  ]);
  steps.delete('always');
  const maxAsc = releasedMaxAscension();
  const parts: Record<ContentPart, { unlocked: number; total: number }> = {
    classes: count(UNLOCKABLE_CLASSES.filter((c) => isClassReleased(c)), isClassUnlocked),
    modes: count(ALL_MODES.filter((m) => isModeReleased(m)), isModeUnlocked),
    ascension: { unlocked: Math.min(getUnlockedMax(), maxAsc), total: maxAsc },
    cards: count([...steps], isReqMet),
  };
  const all = Object.values(parts);
  const total = all.reduce((a, p) => a + p.total, 0);
  const pct = total > 0 ? Math.floor((all.reduce((a, p) => a + p.unlocked, 0) / total) * 100) : 100;
  return { pct, parts };
}

// 직전 승리로 새로 해제된 항목 수 계산 — 토스트용
// 이전 wins/trueWins 값을 받아서 그때 잠겨있던 것 중 지금 풀린 것 수
export function newUnlocksAfterWin(
  prev: { wins: number; trueWins: number },
  allCards: CardDef[],
  allRelics: RelicDef[],
): { cardCount: number; relicCount: number; tierLabel: string | null } {
  const cur = loadStats();
  const curWins = cur.totalWins + cur.totalTrueWins;
  const curTrue = cur.totalTrueWins;

  function wasLocked(req: UnlockReq): boolean {
    if (req === 'always') return false;
    if (req.startsWith('ach:')) return false;
    if (req === 'any_win') return prev.wins < 1;
    if (req === 'wins_3') return prev.wins < 3;
    if (req === 'true_win') return prev.trueWins < 1;
    return false;
  }
  function nowMet(req: UnlockReq): boolean {
    if (req === 'always') return true;
    if (req.startsWith('ach:')) return isAchUnlocked(req.slice(4));
    if (req === 'any_win') return curWins >= 1;
    if (req === 'wins_3') return curWins >= 3;
    if (req === 'true_win') return curTrue >= 1;
    return false;
  }

  let cardCount = 0;
  let relicCount = 0;
  let tier: UnlockReq | null = null;
  for (const c of allCards) {
    const r = cardUnlockReq(c);
    if (wasLocked(r) && nowMet(r)) { cardCount++; tier = r; }
  }
  for (const r of allRelics) {
    const req = relicUnlockReq(r);
    if (wasLocked(req) && nowMet(req)) { relicCount++; tier = req; }
  }
  return { cardCount, relicCount, tierLabel: tier ? reqLabel(tier).replace('🔒 ', '🔓 ').replace(` ${t('해제')}`, ` ${t('달성')}`) : null };
}
