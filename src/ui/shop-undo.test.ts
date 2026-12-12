// 상점 되돌리기 (2026-12-09 테스터 제보 "상점에서 구매취소?") — 나가기 전까지 산 것·카드 제거를 되돌린다
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun } from '../state';

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; });

async function openShop(seed: number) {
  startNewRun(seed, 0, 'swordmaster');
  const run = getRun();
  run.player.gold = 999;
  run.player.potions = [];
  const n = run.map.find((m) => m.kind === 'shop') ?? run.map[1];
  n.kind = 'shop'; run.currentNodeId = n.id; run.floor = n.y;
  const { renderShop } = await import('./shop-ui');
  return { run, root: renderShop() };
}
const undoBtns = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>('.shop-undo')];

describe('상점 되돌리기', () => {
  it('카드·유물·물약을 사고 되돌리면 골드와 덱·유물·물약이 그대로 돌아온다', async () => {
    const { run, root } = await openShop(5511);
    const gold = run.player.gold;
    const deck = run.player.deck.map((c) => c.uid);
    const relics = run.player.relics.slice();
    (root.querySelector('.card:not(.disabled)') as HTMLElement).click();
    const relicBuy = [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => /^\s*\d+$/.test(b.textContent ?? '') && !b.disabled)!;
    relicBuy.click();
    const potBuy = [...root.querySelectorAll<HTMLButtonElement>('button')].filter((b) => /^\s*\d+$/.test(b.textContent ?? '') && !b.disabled).pop()!;
    potBuy.click();
    expect(run.player.gold).toBeLessThan(gold);
    expect(undoBtns(root).length).toBe(3);
    while (undoBtns(root).length) undoBtns(root)[0].click();
    expect(run.player.gold).toBe(gold);
    expect(run.player.deck.map((c) => c.uid)).toEqual(deck);
    expect(run.player.relics).toEqual(relics);
    expect(run.player.potions).toEqual([]);
    expect(root.querySelector('.card:not(.disabled)')).not.toBeNull(); // 다시 살 수 있다
  });

  it('카드 제거를 되돌리면 그 카드가 같은 자리로 돌아온다', async () => {
    const { run, root } = await openShop(5512);
    const before = run.player.deck.map((c) => c.uid);
    const gold = run.player.gold;
    [...root.querySelectorAll('button')].find((b) => /골드$/.test(b.textContent ?? ''))!.click();
    (root.querySelectorAll('.card')[2] as HTMLElement).click();
    expect(run.player.deck.length).toBe(before.length - 1);
    undoBtns(root)[0].click();
    expect(run.player.deck.map((c) => c.uid).sort()).toEqual(before.slice().sort());
    expect(run.player.gold).toBe(gold);
  });

  it('산 카드를 제거 서비스로 지웠으면 그 카드는 되돌릴 수 없다', async () => {
    const { run, root } = await openShop(5513);
    (root.querySelector('.card:not(.disabled)') as HTMLElement).click();
    const bought = run.player.deck[run.player.deck.length - 1];
    expect(undoBtns(root).length).toBe(1);
    [...root.querySelectorAll('button')].find((b) => /골드$/.test(b.textContent ?? ''))!.click();
    // 지울 카드 목록에서 방금 산 카드를 찾아 지운다 (덱 순서 정렬이라 이름으로)
    const name = (await import('../content/cards')).cardDef(bought.defId).name;
    [...root.querySelectorAll<HTMLElement>('.card')].filter((c) => c.querySelector('.card-name')?.textContent === name).pop()!.click();
    // 카드는 되돌릴 수 없고, 제거만 되돌릴 수 있다
    expect(undoBtns(root).length).toBe(1);
    expect(root.querySelector('.shop-undo')!.closest('.card')).toBeNull();
  });

  it('되판 물약도 나가기 전까지 되돌린다 — 판 값만큼 다시 내고, 물약 칸이 차 있으면 못 한다 (2026-12-13)', async () => {
    startNewRun(5514, 0, 'swordmaster');
    const run = getRun();
    run.player.gold = 100;
    run.player.potions = ['strength_potion', 'strength_potion'];
    const n = run.map.find((m) => m.kind === 'shop') ?? run.map[1];
    n.kind = 'shop'; run.currentNodeId = n.id; run.floor = n.y;
    const { renderShop } = await import('./shop-ui');
    const root = renderShop();
    const sellBtns = () => [...root.querySelectorAll<HTMLButtonElement>('button')].filter((b) => b.textContent!.includes('→ +'));
    sellBtns()[0].click();
    sellBtns()[0].click();
    expect(run.player.potions).toEqual([]);
    const sold = run.player.gold;
    const unsell = () => [...root.querySelectorAll<HTMLButtonElement>('.shop-potion-unsell')];
    expect(unsell().length).toBe(2);
    unsell()[0].click();
    expect(run.player.potions).toEqual(['strength_potion']);
    expect(run.player.gold).toBe(sold - 25);
    run.player.potions.push('strength_potion', 'strength_potion'); // 칸이 다 찼다
    root.replaceChildren(...renderShop().childNodes);
    expect(unsell()[0].disabled).toBe(true);
  });
});
