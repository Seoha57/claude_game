// 패배 화면의 "다음 목표" (2026-12-30) — 곧 얻을 것 셋까지. 한 판만 더 하면 새 직업이 열리는데도 패배 화면에는 그 말이 없었다.
// 숫자와 이름은 모두 정의(class-unlocks·first-quests·card-frame·ascension)에서 읽는다.
import { CLASS_UNLOCK_RUNS, UNLOCKABLE_CLASSES, finishedRuns, isBeginner, isClassUnlocked } from './class-unlocks';
import { isClassReleased, releasedMaxAscension } from './release';
import { FIRST_QUESTS, doneQuests, nextQuest } from './first-quests';
import { visibleFrames, type CardFrame } from './card-frame';
import { getUnlockedMax } from './ascension';
import { t } from './i18n';
import type { CharacterClass, RunState } from './types';

export interface NextGoal {
  kind: 'class' | 'quest' | 'frame' | 'ascension';
  cls?: CharacterClass;
  frame?: CardFrame;
  /** 무엇을 얻나 (직업·프레임은 화면이 이름을 붙인다) */
  how: string;
  have: number;
  need: number;
}

export const MAX_GOALS = 3;
/** 이만큼도 못 채운 프레임은 "곧 얻을 것"이 아니다 — 프리즘 5/562가 패배 화면에 떴다 */
const NEAR = 0.1;

export function nextGoals(run: RunState): NextGoal[] {
  const out: NextGoal[] = [];
  // 1. 다음 직업
  const runs = finishedRuns();
  const cls = UNLOCKABLE_CLASSES.filter((c) => isClassReleased(c) && !isClassUnlocked(c))
    .sort((a, b) => CLASS_UNLOCK_RUNS[a]! - CLASS_UNLOCK_RUNS[b]!)[0];
  if (cls) {
    const need = CLASS_UNLOCK_RUNS[cls]!;
    out.push({ kind: 'class', cls, how: need - runs === 1 ? t('한 판만 더 하면 열립니다') : t('{n}판 더 하면 열립니다').replace('{n}', String(need - runs)), have: runs, need });
  }
  // 2. 첫 모험 과제, 깬 적이 있으면 다음 등반
  const quest = isBeginner() ? nextQuest() : null;
  if (quest) out.push({ kind: 'quest', how: quest.name, have: doneQuests().size, need: FIRST_QUESTS.length });
  const top = getUnlockedMax();
  if (!isBeginner() && !run.dailyConfig && !run.endless && run.ascension === top && top < releasedMaxAscension()) {
    out.push({ kind: 'ascension', how: t('등반 A{n}을 깨면 A{m}이 열립니다').replace('{n}', String(top)).replace('{m}', String(top + 1)), have: 0, need: 1 });
  }
  // 3. 가장 가까운 카드 프레임
  const frames = visibleFrames()
    .filter((f) => f.progress && !(quest && f.id === 'pathfinder') && !f.check())
    .map((f) => { const [have, need] = f.progress!(); return { kind: 'frame' as const, frame: f.id, how: f.unlockLabel, have, need }; })
    .filter((g) => g.have / g.need >= NEAR && g.have < g.need)
    .sort((a, b) => b.have / b.need - a.have / a.need);
  return [...out, ...frames].slice(0, MAX_GOALS);
}
