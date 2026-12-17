// 선택지에서 실제로 났던 버그들이 다시 생기지 않는지 본다 (2026-11-30 선택지 전수 점검).
// 빠르게 두 번 누르기(dom.ts holdTaps)는 사람이 낸 탭(isTrusted)만 막아서 jsdom으로는 못 본다.
// 그건 .sim-scratch/probe/double-tap.cjs가 실제 터치로 본다.

import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, getScreen, setScreen, hasSave, endRun } from '../state';
import { renderReward } from './reward-ui';
import { renderShop } from './shop-ui';
import { renderMap } from './map-ui';
import { applyNeowBlessing, applyEventEffects, rollReward, buildShopItems, eventFor } from '../run/rules';
import { NEOW_BLESSINGS } from '../content/neow';
import { loadStats } from '../stats';
import { nodeById } from '../map/map';

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
});

describe('저장', () => {
  it('제목에서 도감·설정에 갔다 돌아와도 진행 중인 런이 남는다', () => {
    startNewRun(1234, 0, 'swordmaster');
    setScreen('map');
    expect(hasSave()).toBe(true);
    setScreen('codex');
    setScreen('title');
    setScreen('settings');
    setScreen('title');
    expect(hasSave()).toBe(true);
  });

  it('런을 버리고 나가면 저장이 지워진다', () => {
    startNewRun(1234, 0, 'swordmaster');
    setScreen('map');
    endRun();
    expect(hasSave()).toBe(false);
  });
});

describe('승리 기록', () => {
  it('진엔딩 도전 앞에서 멈추면 승리를 한 번만 센다', () => {
    startNewRun(1234, 0, 'swordmaster');
    setScreen('true_ending_choice');
    setScreen('win');
    expect(loadStats().totalWins).toBe(1);
  });
});

describe('엘리트 보상', () => {
  it('유물을 먼저 받아도 카드를 고를 수 있다', () => {
    startNewRun(1234, 0, 'swordmaster');
    const run = getRun();
    const n = run.map.find((m) => m.kind === 'elite') ?? run.map[1];
    n.kind = 'elite';
    run.currentNodeId = n.id;
    run.floor = n.y;
    setScreen('reward');
    const relicsBefore = run.player.relics.length;
    const deckBefore = run.player.deck.length;

    const relicBtn = [...renderReward().querySelectorAll('button')].find((b) => b.textContent?.includes('유물 획득'))!;
    expect(relicBtn).toBeTruthy();
    relicBtn.click();
    expect(run.player.relics.length).toBe(relicsBefore + 1);
    expect(getScreen()).toBe('reward');

    (renderReward().querySelector('.reward-cards .card:not(.disabled)') as HTMLElement).click();
    expect(run.player.deck.length).toBe(deckBefore); // 고르기만 했다
    expect(getScreen()).toBe('reward');
    button(/카드 받고 계속/).click();
    expect(run.player.deck.length).toBe(deckBefore + 1);
    expect(getScreen()).toBe('map');
  });

  // 2026-12-03 실시간 피드백: 누르자마자 들어가고 닫히던 것을 고르기 → 확정으로
  it('카드는 눌러서 고르고, 다시 누르면 취소, 확정해야 덱에 들어간다', () => {
    const run = eliteReward(1237);
    const deckBefore = run.player.deck.length;
    const cards = () => [...renderReward().querySelectorAll('.reward-cards .card:not(.disabled)')] as HTMLElement[];
    cards()[0].click();
    expect(renderReward().querySelectorAll('.reward-cards .card.selected')).toHaveLength(1);
    cards()[0].click();
    expect(renderReward().querySelectorAll('.reward-cards .card.selected')).toHaveLength(0);
    expect(button(/건너뛰기/)).toBeTruthy();
    cards()[1].click();
    const name = renderReward().querySelector('.reward-cards .card.selected .card-name')!.textContent!;
    expect(button(/카드 받고 계속/).textContent).toContain(name);
    expect(run.player.deck.length).toBe(deckBefore);
    button(/카드 받고 계속/).click();
    expect(run.player.deck.length).toBe(deckBefore + 1);
    expect(getScreen()).toBe('map');
  });

  // 2026-12-01: 카드만 고르고 나가는 버튼("건너뛰기")을 누르면 유물을 잃었다.
  const eliteReward = (seed: number) => {
    startNewRun(seed, 0, 'swordmaster');
    const run = getRun();
    const n = run.map.find((m) => m.kind === 'elite') ?? run.map[1];
    n.kind = 'elite';
    n.mod = undefined; // 보통 엘리트 (강한 엘리트는 유물이 둘 — map/special-nodes.test.ts)
    run.currentNodeId = n.id;
    run.floor = n.y;
    setScreen('reward');
    return run;
  };
  const button = (label: RegExp) => [...renderReward().querySelectorAll('button')].find((b) => label.test(b.textContent ?? ''))!;

  it('카드만 고르고 "카드 받고 계속"을 눌러도 유물을 챙긴다', () => {
    const run = eliteReward(1235);
    const relicsBefore = run.player.relics.length;
    (renderReward().querySelector('.reward-cards .card:not(.disabled)') as HTMLElement).click();
    expect(getScreen()).toBe('reward');
    expect(button(/건너뛰기/)).toBeUndefined();
    button(/카드 받고 계속/).click();
    expect(run.player.relics.length).toBe(relicsBefore + 1);
    expect(getScreen()).toBe('map');
  });

  it('카드를 건너뛰어도 유물은 챙긴다', () => {
    const run = eliteReward(1236);
    const relicsBefore = run.player.relics.length;
    const deckBefore = run.player.deck.length;
    button(/건너뛰기/).click();
    expect(run.player.relics.length).toBe(relicsBefore + 1);
    expect(run.player.deck.length).toBe(deckBefore);
    expect(getScreen()).toBe('map');
  });
});

describe('네오 사악한 거래', () => {
  it('보스 유물의 집는 순간 효과까지 건다', () => {
    const pact = NEOW_BLESSINGS.find((b) => b.id === 'dark_pact')!;
    let checked = 0;
    for (let seed = 1; seed < 400 && checked < 2; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const p = getRun().player;
      const energy = p.maxEnergy;
      const gained = applyNeowBlessing(getRun(), pact);
      if (gained.includes('energy_core') || gained.includes('doom_ring')) {
        expect(p.maxEnergy).toBe(energy + 1);
        checked++;
      }
    }
    expect(checked).toBe(2);
  });
});

describe('챕터마다 다른 결과', () => {
  it('챕터 2의 같은 층은 챕터 1과 다른 보상·상점·이벤트를 낸다', () => {
    startNewRun(1234, 0, 'swordmaster');
    const run = getRun();
    const sig = () => {
      const out: string[] = [];
      for (let floor = 1; floor <= 8; floor++) {
        run.floor = floor;
        out.push(rollReward(run, false).cardChoices.join(','));
        out.push(buildShopItems(run).map((i) => i.id ?? i.kind).join(','));
        out.push(eventFor(run).id);
      }
      return out.join('|');
    };
    run.chapter = 1;
    const ch1 = sig();
    run.chapter = 2;
    expect(sig()).not.toBe(ch1);
  });
});

describe('이벤트 효과', () => {
  it('최대 HP가 줄어도 현재 HP는 새 최대치를 넘는 만큼만 깎인다', () => {
    startNewRun(1234, 0, 'swordmaster');
    const p = getRun().player;
    p.maxHp = 80;
    p.hp = 50;
    applyEventEffects(getRun(), [{ kind: 'max_hp', amount: -8 }]);
    expect(p.maxHp).toBe(72);
    expect(p.hp).toBe(50);
    p.hp = 72;
    applyEventEffects(getRun(), [{ kind: 'max_hp', amount: -10 }]);
    expect(p.hp).toBe(62);
  });

  it('소지금 전부를 걸면 골드가 0이 된다', () => {
    startNewRun(1234, 0, 'swordmaster');
    getRun().player.gold = 137;
    applyEventEffects(getRun(), [{ kind: 'lose_all_gold' }]);
    expect(getRun().player.gold).toBe(0);
  });
});

describe('데일리·챌린지 제약', () => {
  it('카드 제거 불가 제약이면 상점 제거 서비스도 막힌다', () => {
    startNewRun(1234, 0, 'swordmaster');
    const run = getRun();
    const n = run.map.find((m) => m.kind === 'shop') ?? run.map[1];
    n.kind = 'shop';
    run.currentNodeId = n.id;
    run.floor = n.y;
    run.player.gold = 999;
    run.dailyConfig = { date: '2026-11-30', constraintId: 'x', disableRemove: true };
    const btn = [...renderShop().querySelectorAll('button')].find((b) => b.textContent === '정화 봉인');
    expect(btn?.hasAttribute('disabled')).toBe(true);
  });

  it('상점 폐쇄여도 닫힌 상점 칸은 지나갈 수 있다 (출구가 상점뿐이면 런이 멈췄다)', () => {
    startNewRun(1234, 0, 'swordmaster');
    const run = getRun();
    run.dailyConfig = { date: '2026-11-30', constraintId: 'x', noShop: true };
    const cur = nodeById(run.map, run.currentNodeId!);
    for (const id of cur.next) nodeById(run.map, id).kind = 'shop';
    setScreen('map');
    const shopNode = renderMap().querySelector('.map-node.shop.accessible') as HTMLElement;
    expect(shopNode).toBeTruthy();
    shopNode.click();
    expect(cur.next).toContain(run.currentNodeId);
    expect(getScreen()).toBe('map');
  });
});

describe('챕터 클리어', () => {
  it('"포기하고 나가기"는 확인을 받는다 — 취소하면 런이 남는다', async () => {
    // 2026-12-01 화면 자동 플레이에서 찾음: 보스 유물을 고르기 전엔 "챕터 N 시작"이 꺼져 있어서
    // 바로 아래 "포기하고 나가기"를 잘못 누르면 보스까지 깬 런이 확인 없이 사라졌다.
    const { renderChapterClear } = await import('./end-ui');
    startNewRun(321, 0, 'swordmaster');
    getRun().chapter = 1;
    setScreen('chapter_clear');
    document.body.innerHTML = '<div id="app"></div>';
    const root = renderChapterClear();
    document.getElementById('app')!.appendChild(root);
    const giveUp = [...root.querySelectorAll('button')].find((b) => b.textContent?.includes('포기하고 나가기') || b.textContent?.includes('Give Up'))!;
    const realConfirm = window.confirm;
    try {
      window.confirm = () => false;
      giveUp.click();
      expect(hasSave() || getScreen() === 'chapter_clear').toBe(true);
      expect(getRun().chapter).toBe(1);
      window.confirm = () => true;
      giveUp.click();
      expect(getScreen()).toBe('title');
    } finally {
      window.confirm = realConfirm;
    }
  });
});

describe('지도 칸 설명 창 (휴대폰)', () => {
  // 2026-12-08 테스터: 휴대폰에서 칸을 누르면 바로 들어가 버려 설명을 못 봤다
  const touch = (on: boolean) => {
    (window as unknown as { matchMedia: unknown }).matchMedia = on
      ? (q: string) => ({ matches: q.includes('hover: none'), addEventListener() {}, removeEventListener() {} })
      : undefined;
  };

  it('휴대폰은 칸을 누르면 설명 창이 뜨고, "들어가기"를 눌러야 들어간다', () => {
    touch(true);
    try {
      startNewRun(1234, 0, 'swordmaster');
      const run = getRun();
      const cur = nodeById(run.map, run.currentNodeId!);
      for (const id of cur.next) nodeById(run.map, id).kind = 'rest';
      setScreen('map');
      const root = renderMap();
      document.getElementById('app')!.appendChild(root);
      const node = root.querySelector('.map-node.rest.accessible') as HTMLElement;
      node.click();
      expect(getScreen()).toBe('map');
      const sheet = root.querySelector('.map-node-sheet')!;
      expect(sheet.textContent).toContain('모닥불');
      expect(sheet.textContent).toContain('HP를 회복');
      // 닫기 → 그대로 지도
      (sheet.querySelector('.mns-cancel') as HTMLElement).click();
      expect(root.querySelector('.map-node-sheet')).toBeNull();
      expect(getScreen()).toBe('map');
      // 다시 눌러 들어가기
      node.click();
      (root.querySelector('.map-node-sheet .mns-enter') as HTMLElement).click();
      expect(getScreen()).toBe('rest');
      expect(cur.next).toContain(run.currentNodeId);
    } finally { touch(false); }
  });

  it('같은 칸을 한 번 더 누르면 바로 들어간다', async () => {
    // 앞 테스트에서 들어간 직후의 두 번 누르기 막기(enterNode)가 다음 틱에 풀린다
    await new Promise((r) => setTimeout(r, 5));
    touch(true);
    try {
      startNewRun(1234, 0, 'swordmaster');
      const run = getRun();
      const cur = nodeById(run.map, run.currentNodeId!);
      for (const id of cur.next) nodeById(run.map, id).kind = 'rest';
      setScreen('map');
      const root = renderMap();
      document.getElementById('app')!.appendChild(root);
      const node = root.querySelector('.map-node.rest.accessible') as HTMLElement;
      node.click();
      node.click();
      expect(getScreen()).toBe('rest');
    } finally { touch(false); }
  });

  it('마우스(데스크톱)는 누르면 바로 들어간다', async () => {
    await new Promise((r) => setTimeout(r, 5));
    startNewRun(1234, 0, 'swordmaster');
    const run = getRun();
    const cur = nodeById(run.map, run.currentNodeId!);
    for (const id of cur.next) nodeById(run.map, id).kind = 'rest';
    setScreen('map');
    (renderMap().querySelector('.map-node.rest.accessible') as HTMLElement).click();
    expect(getScreen()).toBe('rest');
  });
});
