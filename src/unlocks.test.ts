// 제목 화면의 "콘텐츠 N% 해금됨" (2026-12-10 테스터: 처음 깔고 검사 A0 한 판에 75%였다)
import { describe, it, expect, beforeEach } from 'vitest';
import { contentProgress } from './unlocks';
import { CARD_DEFS } from './content/cards';
import { RELIC_LIST } from './content/relics';
import { recordWin, recordLoss } from './stats';
import { unlockAfterWin } from './ascension';
import { isCurseLike } from './ui/deck-overlay';

const cards = () => Object.values(CARD_DEFS).filter((c) => !isCurseLike(c.id));

beforeEach(() => { localStorage.clear(); });

describe('콘텐츠 해금 진행도', () => {
  it('처음부터 열린 카드·유물·직업은 세지 않는다 — 새로 깐 사람은 0%', () => {
    const p = contentProgress(cards(), RELIC_LIST);
    expect(p.pct).toBe(0);
    expect(p.parts.cards.total).toBeGreaterThan(1); // 첫 승리·3승·업적 유물
  });

  it('한 판 져도 거의 그대로, 첫 승리는 일부만 — 한 판에 절반을 넘지 않는다', () => {
    recordLoss('swordmaster');
    const afterLoss = contentProgress(cards(), RELIC_LIST).pct;
    expect(afterLoss).toBeLessThan(10);
    unlockAfterWin(0);
    recordWin('swordmaster', 0);
    const afterWin = contentProgress(cards(), RELIC_LIST);
    expect(afterWin.pct).toBeGreaterThan(afterLoss);
    expect(afterWin.pct).toBeLessThan(35);
    expect(afterWin.parts.ascension.unlocked).toBe(1);
  });
});
