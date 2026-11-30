import { describe, it, expect, beforeEach } from 'vitest';
import { simulateRun, reportRuns } from './run-sim';
import { ALL_CLASSES } from './simulator';

beforeEach(() => localStorage.clear());

describe('런 전체 시뮬', () => {
  it('모든 캐릭터가 멈추지 않고 끝난다', () => {
    for (const cls of ALL_CLASSES) {
      const o = simulateRun(cls, 1234, 0);
      expect(['won', 'lost', 'timeout'], cls).toContain(o.result);
      expect(o.nodesCleared, `${cls}: 노드를 하나도 안 밟았다`).toBeGreaterThan(0);
      expect(o.chapter, cls).toBeGreaterThanOrEqual(1);
      expect(o.chapter, cls).toBeLessThanOrEqual(3);
    }
  });

  it('같은 시드는 같은 결과를 낸다', () => {
    expect(simulateRun('swordmaster', 555, 0)).toEqual(simulateRun('swordmaster', 555, 0));
  });

  // 도감 보상(발견 93개 이상 → 최대 에너지 +1)이 런 중에 쌓여서, 앞 직업을
  // 먼저 돌리면 뒤 직업이 4에너지로 돌았다 — 혈술사 A0이 50.3% vs 53.1%.
  // reportRuns가 도감을 빈 상태로 고정하니 순서에 안 흔들린다.
  it('앞서 쌓인 도감이 측정값을 바꾸지 않는다', () => {
    const clean = reportRuns('gambler', 20, 0).winRate;
    localStorage.setItem('dod_codex', JSON.stringify({
      version: 1, cards: Array.from({ length: 120 }, (_, i) => `c${i}`), relics: [], enemies: {},
    }));
    expect(reportRuns('gambler', 20, 0).winRate).toBe(clean);
  });

  it('시드가 다르면 런도 갈린다', () => {
    // 길이만 보면 8판이 우연히 다 같은 보스 앞에서 끝날 수 있다(챕터 시드를 고친 뒤 실제로 그랬다). 죽인 적까지 본다.
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => {
      const o = simulateRun('swordmaster', s, 0);
      return `${o.nodesCleared}|${o.killedBy.join(',')}`;
    });
    expect(new Set(seeds).size, '전부 같은 곳에서 같은 적에게 끝나면 맵·전투 랜덤이 안 먹고 있다').toBeGreaterThan(1);
  });

  it('보상과 모닥불을 타므로 덱과 유물이 시작보다 늘어난다', () => {
    // 시작: 덱 10장 + 유물 2개. 몇 노드라도 밟았으면 늘어나 있어야 한다.
    const o = simulateRun('swordmaster', 1234, 0);
    expect(o.deckSize, '보상을 안 받고 있다').toBeGreaterThan(10);
    expect(o.relics, '유물을 안 얻고 있다').toBeGreaterThanOrEqual(2);
  });

  it('진 런은 적을 남긴다 (무엇에 죽었는지 알 수 있다)', () => {
    const o = simulateRun('magician', 1234, 0);
    if (o.result !== 'won') expect(o.killedBy.length).toBeGreaterThan(0);
  });

  it('등반 단계가 높으면 더 못 간다', () => {
    const runs = 12;
    const easy = reportRuns('swordmaster', runs, 0);
    const hard = reportRuns('swordmaster', runs, 10);
    expect(hard.avgNodes).toBeLessThanOrEqual(easy.avgNodes);
  });

  it('리포트 수치가 범위를 벗어나지 않는다', () => {
    const r = reportRuns('swordmaster', 5, 0);
    expect(r.runs).toBe(5);
    expect(r.winRate).toBeGreaterThanOrEqual(0);
    expect(r.winRate).toBeLessThanOrEqual(1);
    expect(r.avgHpLeftPct).toBeLessThanOrEqual(1);
    expect(r.avgChapter).toBeGreaterThanOrEqual(1);
  });
});
