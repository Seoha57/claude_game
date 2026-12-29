// 직업 해금 (2026-12-03, 실시간 피드백) — 처음엔 쉬운 직업 셋만, 나머지는 런을 끝낼수록 하나씩 열린다.
// 열 직업이 한꺼번에 보이면 처음 하는 사람이 무엇을 골라야 할지 몰랐다.
//
// 별도 저장 없이 통계에서 도출한다(mode-unlocks.ts처럼) — 동기화된 기기도 같이 풀린다.
//   끝낸 런 = 승리(3챕터 클리어) + 패배. 진엔딩은 승리로 이미 센다.
//   이미 그 직업으로 런을 시작해 본 적이 있으면 열려 있다(해금이 생기기 전부터 하던 사람).
// 오늘의 도전(정해진 직업)과 친구가 보낸 챌린지 링크는 막지 않는다. 시뮬은 화면을 거치지 않아 상관없다.
import { loadStats } from './stats';
import { t } from './i18n';
import type { CharacterClass } from './types';
import { isAllContent, isClassReleased, isDevChannel } from './release';

/** 처음부터 열린 직업 — 캐릭터 선택의 난이도 ★ 셋 */
export const STARTER_CLASSES: readonly CharacterClass[] = ['swordmaster', 'fighter', 'priest'];

/** 처음 온 사람에게 권하는 직업 (2026-12-29). 판단의 절반·4분의 3을 아무렇게나 하는 봇이 1챕터를 넘긴 비율이
 *  성직자 68.7·57.9%, 격투가 58.7·40.2%, 검사 40.2·24.4%였다(직업당 2000판, tools/novice-sim.ts).
 *  시작 HP를 바꾸면 `npm run sim:novice`로 다시 잰다. */
export const RECOMMENDED_CLASS: CharacterClass = 'priest';

/** 아직 던전을 한 번도 못 깬 사람 — 캐릭터 선택이 권하는 직업을 맨 앞에 두고 표시한다. 전부 연 상태(개발 서버·자동 점검)는 뺀다 */
export function isBeginner(): boolean {
  if (isAllContent()) return false;
  try { return localStorage.getItem(ALL_CLASSES_KEY) !== '1' && loadStats().totalWins === 0; } catch { return false; }
}

/** 이만큼 런을 끝내면 열린다. 쉬운(★★) 직업부터 */
export const CLASS_UNLOCK_RUNS: Partial<Record<CharacterClass, number>> = {
  gunner: 1, engineer: 2, magician: 3, thief: 5, summoner: 7, gambler: 9, blood_mage: 12, knight: 14, bard: 16,
};

/** 자동 점검(봇·휴대폰 점검·e2e·스토어 그림)이 열 직업을 다 쓰려고 세운다 */
export const ALL_CLASSES_KEY = 'dod_all_classes';

export function finishedRuns(): number {
  try {
    const s = loadStats();
    return s.totalWins + s.totalLosses;
  } catch {
    return 0;
  }
}

export function isClassUnlocked(cls: CharacterClass): boolean {
  // 아직 안 나온 직업(release.ts)은 해 본 적이 있어도 잠근다 — 진행 중인 런은 그대로 이어 한다
  if (!isClassReleased(cls)) return false;
  if (STARTER_CLASSES.includes(cls) || isDevChannel()) return true; // 개발 서버는 런 횟수 조건도 없다
  try { if (localStorage.getItem(ALL_CLASSES_KEY) === '1') return true; } catch { /* ignore */ }
  const need = CLASS_UNLOCK_RUNS[cls];
  if (need === undefined) return true;
  if (finishedRuns() >= need) return true;
  try { return (loadStats().perCharacter[cls]?.runs ?? 0) > 0; } catch { return false; }
}

/** 잠긴 직업에 보여 줄 조건: "런을 3번 끝내면 열립니다 (1/3)" */
export function classLockText(cls: CharacterClass): string {
  const need = CLASS_UNLOCK_RUNS[cls] ?? 0;
  return t('런을 {n}번 끝내면 열립니다 ({k}/{n})')
    .replace(/\{n\}/g, String(need))
    .replace('{k}', String(Math.min(finishedRuns(), need)));
}

/** 모든 직업 (시작 셋 + 해금할 것). 직업을 추가하면 CLASS_UNLOCK_RUNS에 넣는다 — 유닛 테스트가 시뮬의 직업 목록과 맞춰 본다. */
export const UNLOCKABLE_CLASSES = Object.keys(CLASS_UNLOCK_RUNS) as CharacterClass[];

/** 지금 열린 직업 — 런 전후를 비교해 새로 열린 걸 알린다 */
export function unlockedClasses(): CharacterClass[] {
  return [...STARTER_CLASSES, ...UNLOCKABLE_CLASSES].filter(isClassUnlocked);
}
