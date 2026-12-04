// 상점 카드 제거 서비스 — 저주·상처가 맨 앞에 저주로 보인다 (모닥불과 같게, 2026-12-04 테스터 제보:
// 덱 순서대로라 런 중에 받은 저주가 안쪽 스크롤 맨 아래에 "방어" 카드처럼 숨어 상점에선 못 지우는 줄 알았다)
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, makeCard } from '../state';

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; });

describe('상점 카드 제거', () => {
  it('저주·상처가 맨 앞에 저주로 나오고, 누르면 지워진다', async () => {
    startNewRun(4321, 0, 'swordmaster');
    const run = getRun();
    run.player.deck.push(makeCard('strike'), makeCard('wound'), makeCard('parasite'));
    run.player.gold = 500;
    const n = run.map.find((m) => m.kind === 'shop') ?? run.map[1];
    n.kind = 'shop'; run.currentNodeId = n.id; run.floor = n.y;
    const { renderShop } = await import('./shop-ui');
    const root = renderShop();
    const btn = [...root.querySelectorAll('button')].find((b) => /골드$/.test(b.textContent ?? '') && !b.closest('.shop-item'))!;
    btn.click();
    const cards = [...root.querySelectorAll('.card')];
    const names = cards.slice(0, 2).map((c) => c.querySelector('.card-name')?.textContent);
    expect(names.sort()).toEqual(['기생충', '상처']);
    expect(cards[0].classList.contains('curse')).toBe(true);
    expect(cards[0].querySelector('.card-type')?.textContent).toBe('저주');
    const wound = cards.find((c) => c.querySelector('.card-name')?.textContent === '상처') as HTMLElement;
    wound.click();
    expect(getRun().player.deck.some((c) => c.defId === 'wound')).toBe(false);
  });
});
