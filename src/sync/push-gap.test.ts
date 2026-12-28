// 클라우드에 올리는 횟수 (2026-12-28) — 바뀔 때마다 올리면 Firebase 무료 한도를 금방 채운다. 1분에 한 번으로 묶되,
// 판이 끝났을 때와 화면을 내릴 때는 바로 올려 끝난 판이 되살아나지 않게 한다.
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';

const calls: string[] = [];
let releasePush: (() => void) | null = null;
let holdPush = false;
vi.mock('./firebase', () => ({
  isFirebaseConfigured: () => true,
  waitForAuth: () => Promise.resolve(),
  isFirebaseLinked: () => true,
  firebasePull: async () => { calls.push('pull'); return null; },
  firebasePush: () => { calls.push('push'); return holdPush ? new Promise<void>((r) => { releasePush = r; }) : Promise.resolve(); },
}));
import { initializeSync, markDirty, flushDirty, cancelPendingPush, PUSH_GAP_MS } from './sync';

const show = (v: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: v });
  document.dispatchEvent(new Event('visibilitychange'));
};
const pushes = () => calls.filter((c) => c === 'push').length;

beforeAll(async () => { initializeSync(); await new Promise((r) => setTimeout(r, 50)); });
let clock = Date.now();
beforeEach(async () => {
  vi.useFakeTimers({ now: (clock += 100 * PUSH_GAP_MS) });
  cancelPendingPush(); holdPush = false; calls.length = 0;
});
afterEach(() => { cancelPendingPush(); vi.useRealTimers(); });

describe('클라우드 올리기', () => {
  it('10분 동안 5초마다 바뀌어도 1분에 한 번만 올린다', async () => {
    for (let i = 0; i < 120; i++) { markDirty(); await vi.advanceTimersByTimeAsync(5000); }
    expect(pushes()).toBeGreaterThanOrEqual(9);
    expect(pushes()).toBeLessThanOrEqual(11);
  });
  it('마지막에 바뀐 것도 빠지지 않는다', async () => {
    markDirty(); await vi.advanceTimersByTimeAsync(4000);
    markDirty(); expect(pushes()).toBe(1);
    await vi.advanceTimersByTimeAsync(PUSH_GAP_MS);
    expect(pushes()).toBe(2);
  });
  it('기기 시계가 뒤로 가도 1분 안에 올린다', async () => {
    markDirty(); await vi.advanceTimersByTimeAsync(4000);
    vi.setSystemTime(clock - 30 * 86_400_000);
    markDirty(); await vi.advanceTimersByTimeAsync(PUSH_GAP_MS);
    expect(pushes()).toBe(2);
  });
  it('판이 끝나면 기다리지 않고, 그 뒤의 다른 변화가 미루지도 않는다', async () => {
    markDirty(); await vi.advanceTimersByTimeAsync(4000);
    markDirty(); markDirty(true); await vi.advanceTimersByTimeAsync(1000); markDirty();
    await vi.advanceTimersByTimeAsync(2500);
    expect(pushes()).toBe(2);
  });
  it('화면을 내리면 바로 올리고, 바뀐 것이 없으면 올리지 않는다', async () => {
    markDirty(); show('hidden'); await vi.advanceTimersByTimeAsync(0);
    expect(pushes()).toBe(1);
    show('hidden'); await flushDirty(); await vi.advanceTimersByTimeAsync(5 * PUSH_GAP_MS);
    expect(pushes()).toBe(1);
  });
  it('다시 켜면 올리던 것이 끝난 뒤에 받는다', async () => {
    holdPush = true;
    markDirty(); show('hidden'); await vi.advanceTimersByTimeAsync(0);
    show('visible'); await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toEqual(['push']);
    releasePush!(); await vi.advanceTimersByTimeAsync(0);
    expect(calls).toEqual(['push', 'pull']);
  });
});
