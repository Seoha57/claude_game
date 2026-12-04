import { markDirty } from './sync/sync';
import { loadStats } from './stats';
import { releasedMaxAscension, isDevChannel } from './release';

const STORAGE_KEY = 'dod_ascension';

export interface AscensionModifiers {
  enemyHpMult: number;      // multiplier on enemy max HP
  enemyStrBonus: number;    // flat strength added to each enemy at combat start
  cursesInDeck: number;     // Wound cards added to starting deck
  shopPriceMult: number;    // multiplier on all shop prices
  startingHpPenalty: number; // subtracted from starting HP (not below 1)
  restHealMult: number;     // multiplier on rest heal amount (base 0.30)
}

// 단계별 제약 (누적):
// A1  적 HP +5%
// A2  시작 덱에 상처 1장 + 상점가 +10%
// A3  적 HP +5% (누적 +10%)
// A4  시작 HP -4
// A5  적 HP +5% (누적 +15%)
// A6  적 시작 힘 +1
// A7  적 HP +5% (누적 +20%)
// A8  상처 1장 더 (총 2장) + 휴식 회복 30% → 20%
// A9  적 힘 +1 더 (총 +2)
// A10 적 HP +10% (누적 +30%)
//
// 간격을 고르게 맞춘 배치다. 재보면 제약마다 무게가 다르다 (500판 기준
// 승률 변화): 적 HP +5%와 상처·상점가·휴식 같은 가벼운 것들이 각각 -4.5%p와
// -2%p, 적 힘 +1이 -5.5%p다. 예전에는 무거운 것만 연달아 오고(A1·A3) 가벼운
// 것만 연달아 와서(A4·A7·A8) 단계 간격이 -1.7%p에서 -8.9%p까지 널뛰었다.
// 지금은 무거운 것 하나와 가벼운 것들을 번갈아 놓는다.
//
// A10의 최종 난이도(HP +30%, 힘 +2, 상처 2장)는 건드리지 않았다 — 사다리
// 꼭대기는 그대로 두고 올라가는 길만 고르게 깔았다.
export function getModifiers(level: number): AscensionModifiers {
  const l = Math.max(0, Math.min(10, level));
  let enemyHpMult = 1;
  if (l >= 1) enemyHpMult += 0.05;
  if (l >= 3) enemyHpMult += 0.05;
  if (l >= 5) enemyHpMult += 0.05;
  if (l >= 7) enemyHpMult += 0.05;
  if (l >= 10) enemyHpMult += 0.10;

  const enemyStrBonus = (l >= 6 ? 1 : 0) + (l >= 9 ? 1 : 0);

  const cursesInDeck = (l >= 2 ? 1 : 0) + (l >= 8 ? 1 : 0);

  const shopPriceMult = l >= 2 ? 1.10 : 1;

  const startingHpPenalty = l >= 4 ? 4 : 0;

  const restHealMult = l >= 8 ? 0.20 : 0.30;

  return { enemyHpMult, enemyStrBonus, cursesInDeck, shopPriceMult, startingHpPenalty, restHealMult };
}

function storedMax(): number {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v !== null ? Math.min(10, Math.max(0, parseInt(v, 10) || 0)) : 0;
  } catch {
    return 0;
  }
}

/** 통계에 남은 가장 높은 클리어 등반 + 1. 저장된 해금 값이 이보다 낮으면 이걸 쓴다 —
 *  예전에는 해금이 승리 화면을 그릴 때만 일어나서, 3챕터를 깨고 진엔딩에 도전하다 죽으면
 *  승리는 기록되는데 다음 등반은 안 열렸다. 그때 놓친 해금을 여기서 되찾는다. */
function clearedFloor(): number {
  try {
    const best = Math.max(-1, ...Object.values(loadStats().perCharacter).map((c) => c.bestAscension ?? -1));
    return Math.min(10, best + 1);
  } catch {
    return 0;
  }
}

/** 깨서 얻은 가장 높은 등반 (출시 일정과 상관없이) */
function earnedMax(): number {
  return Math.max(storedMax(), clearedFloor());
}

/** 지금 고를 수 있는 가장 높은 등반 — 얻었어도 아직 안 나온 단계(release.ts)는 막는다. 나오면 바로 열린다. */
export function getUnlockedMax(): number {
  if (isDevChannel()) return 10; // 개발 서버는 처음부터 A10까지
  return Math.min(earnedMax(), releasedMaxAscension());
}

/**
 * 승리를 기록할 때(state.ts setScreen — 'win'이든 진엔딩 도전 'true_ending_choice'든) 부른다.
 * 열려 있는 가장 높은 등반을 깼으면 다음 등반을 연다. 새로 연 단계를 돌려주고, 없으면 0.
 * recordWin보다 먼저 불러야 한다 (recordWin이 통계를 올리면 clearedFloor가 먼저 올라가 있다).
 */
export function unlockAfterWin(ascension: number): number {
  const cur = earnedMax();
  if (ascension < cur || cur >= 10) return 0;
  try {
    localStorage.setItem(STORAGE_KEY, String(cur + 1));
  } catch {
    // ignore storage errors
  }
  markDirty();
  // 얻은 단계가 아직 안 나왔으면 "해금!"을 띄우지 않는다 (나오는 주에 저절로 열린다)
  return cur + 1 <= releasedMaxAscension() ? cur + 1 : 0;
}
