import { describe, it, expect, beforeEach } from 'vitest';
import { mergeSnapshots, captureLocal, applySnapshot } from './sync';
import { isTutorialDone } from '../ui/tutorial-overlay';

// 2026-12-01: 튜토리얼을 봤다는 표시가 기기마다 따로라, 기종을 바꿔 접속할 때마다 튜토리얼이 다시 떴다.
describe('본 안내 표시는 기기를 따라간다', () => {
  beforeEach(() => localStorage.clear());

  it('어느 쪽이든 봤으면 합친 결과도 봤다', () => {
    const snap = (store: Record<string, unknown>) => ({ store, updatedAt: 0 });
    const m = mergeSnapshots(snap({ dod_tut_combat: 1 }), snap({ dod_tut_reward: 1, dod_rebrand_seen: 1 })).store;
    expect([m.dod_tut_combat, m.dod_tut_reward, m.dod_rebrand_seen, m.dod_tut_rest]).toEqual([1, 1, 1, null]);
  });

  it('동기화로 받은 표시가 이 기기의 튜토리얼을 끈다', () => {
    localStorage.setItem('dod_tut_combat', '1');
    const snap = captureLocal();
    expect(snap.store.dod_tut_combat).toBe(1);
    localStorage.clear();
    expect(isTutorialDone()).toBe(false);
    applySnapshot(snap);
    expect(localStorage.getItem('dod_tut_combat')).toBe('1');
    expect(isTutorialDone()).toBe(true);
  });

  it('런을 끝낸 기록이 있으면 표시가 없어도 튜토리얼을 띄우지 않는다', () => {
    expect(isTutorialDone()).toBe(false);
    // 런을 시작만 한 기록(totalRuns)은 세지 않는다 — 첫 런 첫 전투가 바로 그 상태다 (2026-12-03)
    localStorage.setItem('dod_stats', JSON.stringify({ totalRuns: 1 }));
    expect(isTutorialDone()).toBe(false);
    localStorage.setItem('dod_stats', JSON.stringify({ totalRuns: 1, totalLosses: 1 }));
    expect(isTutorialDone()).toBe(true);
  });
});
