// 직업 해금 (2026-12-03 피드백): 처음엔 쉬운 셋, 런을 끝낼수록 하나씩.
import { describe, it, expect, beforeEach } from 'vitest';
import { isClassUnlocked, unlockedClasses, classLockText, STARTER_CLASSES, UNLOCKABLE_CLASSES, ALL_CLASSES_KEY } from './class-unlocks';
import { ALL_CLASSES } from './sim/simulator';
import { CHARACTERS } from './ui/character-select-ui';

const stats = (o: Record<string, unknown>) => localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalRuns: 0, totalWins: 0, totalTrueWins: 0, totalLosses: 0, perCharacter: {}, ...o }));

beforeEach(() => localStorage.clear());

describe('직업 해금', () => {
  it('모든 직업이 시작 셋이거나 해금 조건이 있다', () => {
    expect([...STARTER_CLASSES, ...UNLOCKABLE_CLASSES].sort()).toEqual([...ALL_CLASSES].sort());
  });

  it('시작 직업은 캐릭터 선택의 ★ 하나(쉬움)', () => {
    for (const c of STARTER_CLASSES) expect(CHARACTERS.find((ch) => ch.id === c)?.difficulty).toBe(1);
  });

  it('처음엔 셋만, 런을 끝낼수록 열린다 (승리·패배 모두)', () => {
    expect(unlockedClasses()).toEqual([...STARTER_CLASSES]);
    stats({ totalLosses: 1 });
    expect(isClassUnlocked('gunner')).toBe(true);
    expect(isClassUnlocked('engineer')).toBe(false);
    expect(classLockText('engineer')).toContain('(1/2)');
    stats({ totalLosses: 8, totalWins: 4 });
    expect(unlockedClasses()).toHaveLength(10);
    expect(isClassUnlocked('knight')).toBe(false);
    stats({ totalLosses: 9, totalWins: 5 });
    expect(unlockedClasses()).toHaveLength(11);
    expect(isClassUnlocked('bard')).toBe(false);
    stats({ totalLosses: 10, totalWins: 6 });
    expect(unlockedClasses()).toHaveLength(12);
  });

  it('해금 전부터 그 직업으로 해 본 사람은 열려 있다', () => {
    stats({ perCharacter: { blood_mage: { runs: 1, wins: 0, trueWins: 0, losses: 0, bestAscension: -1 } } });
    expect(isClassUnlocked('blood_mage')).toBe(true);
    expect(isClassUnlocked('gambler')).toBe(false);
  });

  it('자동 점검용 표시가 있으면 다 열린다', () => {
    localStorage.setItem(ALL_CLASSES_KEY, '1');
    expect(unlockedClasses()).toHaveLength(12);
  });
});
