// 이어지는 이야기 (2026-12-18): 이벤트에서 건 이야기가 몇 층 뒤 이벤트 칸에서 뒷이벤트로 돌아온다
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun } from '../state';
import { EVENT_DEFS } from '../content/events';
import { applyEventEffects, closeThreadFor, eventFor, isEventChoiceVisible, THREAD_GAP } from './rules';

beforeEach(() => localStorage.clear());

const starts = EVENT_DEFS.flatMap((e) => e.choices.flatMap((c) => c.effects.flatMap((x) => (x.kind === 'start_thread' ? [{ e, c, thread: x.thread }] : []))));
const follows = EVENT_DEFS.filter((e) => e.thread);

describe('이어지는 이야기', () => {
  it('거는 선택지와 뒷이벤트가 하나씩 짝이 맞는다', () => {
    expect(starts.length).toBeGreaterThanOrEqual(6);
    expect(starts.map((s) => s.thread).sort()).toEqual(follows.map((e) => e.thread).sort());
    // 뒷이벤트는 지나칠 수 없으니 늘 고를 수 있는 선택지가 있다 (골드 조건이 없는 것)
    for (const e of follows) expect(e.choices.some((c) => !c.condition), e.id).toBe(true);
  });

  it('평소 뽑기에는 뒷이벤트가 나오지 않는다', () => {
    startNewRun(5, 0, 'swordmaster');
    const run = getRun();
    for (let s = 0; s < 400; s++) {
      run.seed = s;
      run.floor = s % 13;
      expect(eventFor(run).thread).toBeUndefined();
    }
  });

  it('건 뒤 몇 층이 지나야 나오고, 고르면 닫힌다 — 같은 칸을 다시 그려도 같은 이벤트', () => {
    startNewRun(7, 0, 'swordmaster');
    const run = getRun();
    run.floor = 2;
    run.currentNodeId = 'n-a';
    applyEventEffects(run, [{ kind: 'start_thread', thread: 'seed' }]);
    expect(run.threads).toEqual([{ id: 'seed', ch: 1, floor: 2 }]);
    // 같은 칸·몇 층 안에서는 평소 이벤트
    expect(eventFor(run).thread).toBeUndefined();
    run.floor = 2 + THREAD_GAP - 1;
    run.currentNodeId = 'n-b';
    expect(eventFor(run).thread).toBeUndefined();
    // 때가 됐다
    run.floor = 2 + THREAD_GAP;
    run.currentNodeId = 'n-c';
    const ev = eventFor(run);
    expect(ev.id).toBe('grown_tree');
    closeThreadFor(run, ev);
    expect(run.threads![0].firedAt).toBe('1_n-c');
    expect(eventFor(run).id).toBe('grown_tree'); // 다시 그려도 같다
    run.currentNodeId = 'n-d';
    expect(eventFor(run).thread).toBeUndefined(); // 다음 칸은 평소대로
  });

  it('다음 챕터면 층과 상관없이 나온다', () => {
    startNewRun(8, 0, 'swordmaster');
    const run = getRun();
    run.floor = 10;
    applyEventEffects(run, [{ kind: 'start_thread', thread: 'debt' }]);
    run.chapter = 2;
    run.floor = 1;
    run.currentNodeId = 'x';
    expect(eventFor(run).id).toBe('debt_collector');
  });

  it('이미 건 이야기를 또 거는 선택지는 감춘다', () => {
    startNewRun(9, 0, 'swordmaster');
    const run = getRun();
    const s = starts.find((x) => x.thread === 'idol')!;
    expect(isEventChoiceVisible(run, s.c)).toBe(true);
    applyEventEffects(run, s.c.effects);
    expect(isEventChoiceVisible(run, s.c)).toBe(false);
  });

  it('뒷이벤트 화면과 거는 선택지가 영어로 나온다', async () => {
    const i18n = await import('../i18n');
    const { renderEvent } = await import('../ui/event-ui');
    i18n.setLang('en');
    try {
      for (const { c } of starts) {
        for (const txt of [c.label, c.result]) expect(i18n.t(txt), txt).not.toMatch(/[가-힣]/);
      }
      let seed = 300;
      for (const e of follows) {
        startNewRun(seed++, 0, 'swordmaster');
        const run = getRun();
        run.player.gold = 200;
        run.threads = [{ id: e.thread!, ch: 1, floor: 0 }];
        run.floor = THREAD_GAP;
        run.currentNodeId = 'n';
        document.body.innerHTML = '';
        const root = renderEvent();
        document.body.appendChild(root);
        expect(root.querySelector('.event-thread-tag'), e.id).toBeTruthy();
        expect(root.textContent, e.id).not.toMatch(/[가-힣]/);
        (root.querySelector('.event-choice') as HTMLButtonElement).click();
        expect(root.textContent, e.id).not.toMatch(/[가-힣]/);
        expect(run.threads[0].firedAt).toBe('1_n');
      }
    } finally { i18n.setLang('ko'); }
  });
});
