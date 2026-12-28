// 리워드 광고 보상 (2026-12-02, 앱에서만): 한 번 더 버티기, 골드가 모자랄 때 광고 리롤. 광고는 가짜로 바꿔 끼운다.
import { describe, it, expect, beforeEach, vi } from 'vitest';

const ad = vi.hoisted(() => ({ available: true, result: true, shown: 0 }));
vi.mock('../ads', () => ({
  adsAvailable: () => ad.available,
  showRewarded: async () => { ad.shown++; return ad.result; },
  initAds: async () => ad.available,
  warmAds: () => {},
}));

import { startNewRun, getRun, setScreen, getScreen, setCombat, getCombat, startTowerRun } from '../state';
import { startCombat } from '../combat/combat';
import { saveRunDeck } from '../tower';

const flush = () => new Promise((r) => setTimeout(r, 0));
beforeEach(() => {
  localStorage.clear(); document.body.innerHTML = '<div id="app"></div>';
  ad.available = true; ad.result = true; ad.shown = 0;
});

function towerAtWave(wave: number) {
  localStorage.setItem('dod_stats', JSON.stringify({ version: 1, perCharacter: { gunner: { bestAscension: 3 } } }));
  startNewRun(7, 3, 'gunner'); getRun().chapter = 3; getRun().winRecorded = true;
  startTowerRun(saveRunDeck(getRun(), 0), 2, 5);
  const run = getRun();
  run.endless!.wave = wave;
  const cs = startCombat(run.player, ['jaw_worm'], 1);
  cs.phase = 'lost'; run.player.hp = 0;
  setCombat(cs); setScreen('combat');
  return run;
}
const btn = (root: HTMLElement, text: string) => [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text));

describe('한 번 더 버티기', () => {
  it('쓰러지면 제안 → 광고를 끝까지 보면 HP 절반으로 같은 웨이브를 다시, 런당 한 번', async () => {
    const { renderCombat } = await import('./combat-ui');
    const run = towerAtWave(7);
    let root = renderCombat();
    expect(root.textContent).toContain('쓰러졌다');
    btn(root, '한 번 더 버티기')!.click();
    await vi.waitFor(() => expect(getCombat().phase).toBe('player'));
    expect(ad.shown).toBe(1);
    expect(run.endless!.revived).toBe(true);
    expect(run.endless!.wave).toBe(7);
    // 절반에서 다시 시작한다(전투 시작 유물이 조금 더 채울 수 있다 — 작은 생명수 등)
    expect(run.player.hp).toBeGreaterThanOrEqual(Math.ceil(run.player.maxHp / 2));
    expect(run.player.hp).toBeLessThan(run.player.maxHp);
    expect(getScreen()).toBe('combat');
    expect(getCombat().phase).toBe('player');
    // 다시 쓰러지면 제안 없이 결과로
    getCombat().phase = 'lost';
    root = renderCombat();
    expect(btn(root, '한 번 더 버티기')).toBeUndefined();
    await flush();
    expect(getScreen()).toBe('endless_result');
    // 되살아난 판은 리더보드에 안 올라간다
    const { renderEndlessResult } = await import('./endless-ui');
    expect(renderEndlessResult().textContent).toContain('리더보드에 올라가지 않습니다');
  });

  it('광고를 끝까지 안 보면 그대로 — 다시 보거나 결과 보기', async () => {
    const { renderCombat } = await import('./combat-ui');
    ad.result = false;
    const run = towerAtWave(4);
    btn(renderCombat(), '한 번 더 버티기')!.click();
    await flush(); await flush();
    expect(run.endless!.revived).toBeUndefined();
    const root = renderCombat();
    expect(root.textContent).toContain('끝까지 보지 않았거나');
    btn(root, '결과 보기')!.click();
    expect(getScreen()).toBe('endless_result');
  });

  it('웹(광고 없음)에서는 제안 없이 바로 결과', async () => {
    const { renderCombat } = await import('./combat-ui');
    ad.available = false;
    towerAtWave(3);
    expect(btn(renderCombat(), '한 번 더 버티기')).toBeUndefined();
    await flush();
    expect(getScreen()).toBe('endless_result');
  });
});

describe('일반 던전에서 한 번 더 버티기 (2026-12-28)', () => {
  function fallen() {
    startNewRun(21, 0, 'fighter');
    const run = getRun();
    const n = run.map.find((m) => m.kind === 'elite') ?? run.map[1];
    n.kind = 'elite'; run.currentNodeId = n.id; run.floor = n.y; n.visited = true;
    run.combatEnemyDefIds = ['jaw_worm', 'cultist'];
    const cs = startCombat(run.player, run.combatEnemyDefIds, 1);
    cs.phase = 'lost'; run.player.hp = 0;
    setCombat(cs); setScreen('combat');
    return run;
  }
  const losses = () => JSON.parse(localStorage.getItem('dod_stats') ?? '{}').totalLosses ?? 0;

  it('끝까지 보면 HP 절반으로 같은 전투를 다시, 한 판에 한 번 — 되살아나는 동안 패배로 세지 않는다', async () => {
    const { renderCombat } = await import('./combat-ui');
    const run = fallen();
    const root = renderCombat();
    expect(root.textContent).toContain('이 전투를 처음부터');
    expect(root.textContent).not.toContain('리더보드');
    btn(root, '한 번 더 버티기')!.click();
    await vi.waitFor(() => expect(getCombat().phase).toBe('player'));
    expect(run.revived).toBe(true);
    expect(getCombat().enemies.filter((e) => ['jaw_worm', 'cultist'].includes(e.defId)).map((e) => e.defId)).toEqual(['jaw_worm', 'cultist']);
    expect(run.player.hp).toBeGreaterThanOrEqual(Math.ceil(run.player.maxHp / 2));
    expect(run.player.hp).toBeLessThan(run.player.maxHp);
    expect(getScreen()).toBe('combat');
    expect(losses()).toBe(0);
    // 다시 쓰러지면 제안 없이 패배로, 한 번만 센다
    getCombat().phase = 'lost';
    expect(btn(renderCombat(), '한 번 더 버티기')).toBeUndefined();
    await flush();
    expect(getScreen()).toBe('lose');
    expect(losses()).toBe(1);
  });

  it('결과 보기를 누르면 패배 화면으로', async () => {
    const { renderCombat } = await import('./combat-ui');
    const run = fallen();
    btn(renderCombat(), '결과 보기')!.click();
    expect(getScreen()).toBe('lose');
    expect(run.revived).toBeUndefined();
    expect(ad.shown).toBe(0);
  });

  it('광고를 끝까지 안 보면 그대로 — 다시 볼 수 있다', async () => {
    const { renderCombat } = await import('./combat-ui');
    ad.result = false;
    const run = fallen();
    btn(renderCombat(), '한 번 더 버티기')!.click();
    await flush(); await flush();
    expect(run.revived).toBeUndefined();
    const root = renderCombat();
    expect(root.textContent).toContain('끝까지 보지 않았거나');
    expect(btn(root, '한 번 더 버티기')).toBeDefined();
    // 광고가 없다고 알게 돼도(adsAvailable이 꺼져도) 이미 보인 제안은 남아 이유를 알려 준다
    ad.available = false;
    expect(renderCombat().textContent).toContain('끝까지 보지 않았거나');
    await flush();
    expect(getScreen()).toBe('combat');
  });

  it('웹, 오늘의 도전·챌린지에서는 제안 없이 바로 패배', async () => {
    const { renderCombat } = await import('./combat-ui');
    ad.available = false;
    fallen();
    expect(btn(renderCombat(), '한 번 더 버티기')).toBeUndefined();
    await flush();
    expect(getScreen()).toBe('lose');
    ad.available = true;
    for (const date of ['2026-12-28', 'challenge']) {
      fallen().dailyConfig = { date, constraintId: 'x' };
      expect(btn(renderCombat(), '한 번 더 버티기')).toBeUndefined();
      await flush();
      expect(getScreen()).toBe('lose');
    }
  });
});

describe('상점 — 광고 보고 카드 새로 뽑기 (2026-12-28)', () => {
  let seed = 300;
  function inShop(gold = 0) {
    startNewRun(seed++, 0, 'gunner'); // 상점 진열은 시드·칸으로 기억하므로 매번 다른 시드
    const run = getRun();
    const n = run.map.find((m) => m.kind === 'shop') ?? run.map[1];
    n.kind = 'shop'; run.currentNodeId = n.id; run.floor = n.y;
    run.player.gold = gold;
    setScreen('shop');
    return run;
  }
  const cards = (root: HTMLElement) => [...root.querySelectorAll('.card .card-name')].map((e) => e.textContent);
  const LABEL = '광고 보고 카드 새로 뽑기';

  it('카드만 모두 바뀌고 골드·유물·물약은 그대로, 상점마다 한 번', async () => {
    const { renderShop } = await import('./shop-ui');
    const run = inShop(0);
    let root = renderShop();
    const before = cards(root);
    const rest = (r: HTMLElement) => [...r.querySelectorAll('button')].map((b) => b.textContent).filter((x) => !x!.includes('광고'));
    const restBefore = rest(root);
    btn(root, LABEL)!.click();
    await flush(); await flush();
    root = renderShop();
    expect(cards(root)).toHaveLength(before.length);
    for (const c of cards(root)) expect(before).not.toContain(c);
    expect(rest(root)).toEqual(restBefore);
    expect(run.player.gold).toBe(0);
    expect(btn(root, LABEL)).toBeUndefined();
    inShop(0);
    expect(btn(renderShop(), LABEL)).toBeDefined(); // 다음 상점에서는 다시
  });

  it('산 카드는 남고 되돌릴 수 있다', async () => {
    const { renderShop } = await import('./shop-ui');
    const run = inShop(9999);
    let root = renderShop();
    const deck = run.player.deck.length;
    const first = cards(root)[0];
    root.querySelector<HTMLElement>('.card')!.click();
    btn(root, LABEL)!.click();
    await flush(); await flush();
    root = renderShop();
    expect(cards(root)[0]).toBe(first);
    btn(root, '되돌리기')!.click();
    expect(run.player.deck).toHaveLength(deck);
    expect(run.player.gold).toBe(9999);
  });

  it('광고를 끝까지 안 보면 진열 그대로, 다시 볼 수 있다', async () => {
    const { renderShop } = await import('./shop-ui');
    ad.result = false;
    inShop();
    const before = cards(renderShop());
    btn(renderShop(), LABEL)!.click();
    await flush(); await flush();
    const root = renderShop();
    expect(cards(root)).toEqual(before);
    expect(root.textContent).toContain('끝까지 보지 않았거나');
    expect(btn(root, LABEL)).toBeDefined();
  });

  it('웹, 오늘의 도전에는 없다', async () => {
    const { renderShop } = await import('./shop-ui');
    ad.available = false;
    inShop();
    expect(btn(renderShop(), LABEL)).toBeUndefined();
    ad.available = true;
    inShop().dailyConfig = { date: '2026-12-28', constraintId: 'x' };
    expect(btn(renderShop(), LABEL)).toBeUndefined();
  });
});

describe('광고 보고 리롤', () => {
  function onReward(gold: number) {
    startNewRun(11, 0, 'thief');
    const run = getRun();
    const n = run.map.find((m) => m.kind === 'reward') ?? run.map[1];
    n.kind = 'reward'; run.currentNodeId = n.id; run.floor = n.y;
    run.player.gold = gold;
    setScreen('reward');
    return run;
  }
  it('골드가 모자랄 때만, 보상 화면마다 한 번 — 골드는 그대로', async () => {
    const { renderReward } = await import('./reward-ui');
    const run = onReward(0);
    renderReward(); // 들어오면 보상 골드가 자동으로 들어온다 — 그 뒤에 골드를 비운다
    run.player.gold = 0;
    let root = renderReward();
    const before = [...root.querySelectorAll('.reward-cards .card .card-name')].map((e) => e.textContent).join();
    btn(root, '광고 보고 리롤')!.click();
    await flush(); await flush();
    root = renderReward();
    const after = [...root.querySelectorAll('.reward-cards .card .card-name')].map((e) => e.textContent).join();
    expect(after).not.toBe(before);
    expect(run.player.gold).toBe(0);
    expect(btn(root, '광고 보고 리롤')).toBeUndefined(); // 한 번만
  });
  it('골드가 넉넉하면 광고 버튼은 없다', async () => {
    const { renderReward } = await import('./reward-ui');
    onReward(500);
    expect(btn(renderReward(), '광고 보고 리롤')).toBeUndefined();
  });
});
