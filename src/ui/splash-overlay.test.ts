// 챕터 시작 안내가 예고한 보스와 실제로 나오는 보스가 같은지 (2026-12-28 — 맵이 길어진 뒤로 어긋나 있었다)
import { describe, it, expect } from 'vitest';
import { startNewRun, getRun, startNextChapter } from '../state';
import { encounterFor } from '../run/rules';
import { enemyName } from '../content/enemies';
import { bossPreviewFor, showChapterIntro, dismissSplash } from './splash-overlay';

describe('챕터 시작 안내의 보스', () => {
  it('네 챕터 모두, 여러 판에서 전투에 나오는 보스와 같다', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 25; i++) {
      startNewRun(7000 + i * 97, 0, 'swordmaster');
      for (let ch = 1; ch <= 4; ch++) {
        const run = getRun();
        expect(run.chapter).toBe(ch);
        const boss = encounterFor(run, run.map.find((n) => n.kind === 'boss')!)[0];
        expect(bossPreviewFor(run)?.name).toBe(enemyName(boss));
        showChapterIntro(ch);
        expect(document.querySelector('.splash-next-boss-name')!.textContent).toBe(enemyName(boss));
        dismissSplash();
        seen.add(boss);
        if (ch < 4) startNextChapter();
      }
    }
    expect(seen.size).toBeGreaterThan(4);
  });
});
