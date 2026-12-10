// 턴 중 드로우는 손패 맨 왼쪽에 (2026-12-10 테스터: 오른쪽 끝에 붙으면 휴대폰에서 밀어야 보였다)
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun } from '../state';
import { startCombat, beginPlayerTurn, endPlayerTurn } from './combat';
import { drawCards } from './effects';

beforeEach(() => { localStorage.clear(); startNewRun(7, 0, 'swordmaster'); });

describe('드로우 자리', () => {
  it('턴 시작에 뽑는 카드는 오른쪽에 쌓이고, 턴 중에 뽑은 카드는 맨 왼쪽에 들어간다', () => {
    const s = startCombat(getRun().player, ['jaw_worm'], 3);
    const start = s.player.hand.map((c) => c.uid);
    expect(start.length).toBeGreaterThanOrEqual(5);
    const nextTwo = s.player.draw.slice(-2).reverse().map((c) => c.uid); // pop 순서
    drawCards(s, 2);
    // 마지막에 뽑은 게 가장 왼쪽, 원래 손패는 순서 그대로 두 칸 오른쪽으로
    expect(s.player.hand.map((c) => c.uid)).toEqual([nextTwo[1], nextTwo[0], ...start]);

    endPlayerTurn(s);
    if (s.phase !== 'player') beginPlayerTurn(s);
    // 다음 턴 시작 드로우 뒤에도 다시 왼쪽으로 켜져 있다
    expect(s.flags.drawToFront).toBe(true);
  });
});
