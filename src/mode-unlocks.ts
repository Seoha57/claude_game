// 모드 해금 (2026-12-02) — 처음에는 본편에 집중하게, 기본 던전을 깨야 다른 모드가 열린다.
//   A0 한 번: 오늘의 도전 · 챌린지 모드 · 리더보드
//   A3:      시련의 탑 · 무한 던전 (덱 저장도 탑이 열린 뒤부터)
// 별도 저장 없이 통계(직업별 최고 클리어 등반)에서 도출한다 — 동기화된 기기도 같이 풀린다.
// 친구가 보낸 챌린지 링크(main.ts)는 막지 않는다. 진행 중인 무한 던전 이어하기도 막지 않는다.
import { loadStats } from './stats';
import { t } from './i18n';
import { isModeReleased, modeReleaseLabel, isDevChannel } from './release';

export type GameMode = 'daily' | 'challenge' | 'leaderboard' | 'tower' | 'endless';

/** 이 등반 단계를 어느 직업으로든 깨면 열린다 */
export const MODE_UNLOCK_ASC: Record<GameMode, number> = {
  daily: 0, challenge: 0, leaderboard: 0, tower: 3, endless: 3,
};

export function bestClearedAscension(): number {
  try {
    return Math.max(-1, ...Object.values(loadStats().perCharacter).map((c) => c.bestAscension ?? -1));
  } catch {
    return -1;
  }
}

export function isModeUnlocked(mode: GameMode): boolean {
  // 개발 서버는 A3 클리어 조건도 없다
  return isModeReleased(mode) && (isDevChannel() || bestClearedAscension() >= MODE_UNLOCK_ASC[mode]);
}

/** 잠긴 버튼을 눌렀을 때 보여 줄 조건 */
export function modeLockText(mode: GameMode): string {
  if (!isModeReleased(mode)) return modeReleaseLabel(mode);
  return t('등반 A{n}을 한 번 깨면 열립니다').replace('{n}', String(MODE_UNLOCK_ASC[mode]));
}

export function modeName(mode: GameMode): string {
  switch (mode) {
    case 'daily': return t('오늘의 도전');
    case 'challenge': return t('챌린지 모드');
    case 'leaderboard': return t('리더보드');
    case 'tower': return t('시련의 탑');
    case 'endless': return t('무한 던전');
  }
}

export const ALL_MODES = Object.keys(MODE_UNLOCK_ASC) as GameMode[];

/** 지금 열린 모드 — 승리 전후를 비교해 새로 열린 걸 알린다 */
export function unlockedModes(): GameMode[] {
  return ALL_MODES.filter(isModeUnlocked);
}
