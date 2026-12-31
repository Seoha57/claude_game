// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';

let skip = false;
vi.mock('./error-report', async (orig) => ({ ...(await orig<typeof import('./error-report')>()), shouldSkipHost: () => skip }));
// test-setup.ts가 state.ts를 거쳐 funnel.ts를 먼저 불러온다 — 가짜 error-report가 끼워지게 새로 부른다
vi.resetModules();
const { initFunnel, funnelScreen, flushFunnel, FUNNEL_STEPS } = await import('./funnel');

const steps = () => { const s = JSON.parse(localStorage.getItem('dod_funnel')!); return s.off ? 'off' : FUNNEL_STEPS.filter((_, i) => s.steps & (1 << i)); };
const sent: any[] = [];
let ok = true;

beforeEach(() => {
  localStorage.clear(); sent.length = 0; skip = false; ok = true;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-10T05:00:00Z'));
  vi.stubGlobal('fetch', vi.fn(async (_u: string, i: RequestInit) => { sent.push(JSON.parse(String(i.body))); if (!ok) throw new Error('x'); return new Response('{}'); }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('처음 온 사람이 어디까지 갔나', () => {
  it('하던 사람은 세지 않는다', () => {
    localStorage.setItem('dod_account_seen', '1');
    initFunnel(); funnelScreen('combat'); flushFunnel();
    expect(steps()).toBe('off');
    expect(sent).toEqual([]);
  });
  it('도달한 단계를 적고, 화면을 내릴 때 새 단계가 있을 때만 보낸다', async () => {
    initFunnel();
    funnelScreen('character_select'); funnelScreen('combat');
    expect(steps()).toEqual(['open', 'select', 'battle']);
    flushFunnel(); flushFunnel();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ day: '2027-01-10', steps: 0b111, native: false });
    // 계정·기기를 알 수 있는 것은 보내지 않는다
    expect(Object.keys(sent[0]).sort()).toEqual(['day', 'id', 'lang', 'native', 'steps']);
  });
  it('못 보냈으면 다음에 다시 보낸다', async () => {
    initFunnel(); ok = false; flushFunnel();
    await new Promise((r) => setTimeout(r));
    ok = true; flushFunnel();
    expect(sent).toHaveLength(2);
  });
  it('첫날은 세 번까지, 다른 날 다시 오면 이어서', async () => {
    initFunnel(); flushFunnel();
    funnelScreen('character_select'); flushFunnel();
    funnelScreen('combat'); flushFunnel();
    funnelScreen('lose'); flushFunnel();
    expect(sent).toHaveLength(3);
    vi.setSystemTime(new Date('2027-01-11T05:00:00Z'));
    initFunnel(); flushFunnel();
    expect(sent).toHaveLength(4);
    expect(steps()).toEqual(['open', 'select', 'battle', 'run_end', 'day2']);
  });
  it('다른 기기 기록을 받아 왔으면 빼 달라고 알리고 그만 센다', () => {
    initFunnel(); flushFunnel();
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalWins: 2, totalLosses: 5, totalTrueWins: 0, totalRuns: 7, perCharacter: {} }));
    window.dispatchEvent(new CustomEvent('dod:sync-applied'));
    expect(sent[1]).toMatchObject({ exclude: true });
    expect(steps()).toBe('off');
  });
  it('내 컴퓨터·자동 점검에서는 보내지 않는다', () => {
    skip = true; initFunnel(); flushFunnel();
    expect(sent).toEqual([]);
  });
  it('30일이 지나면 번호를 지운다', () => {
    initFunnel();
    vi.setSystemTime(new Date('2027-02-20T05:00:00Z'));
    initFunnel();
    expect(localStorage.getItem('dod_funnel')).toBe('{"off":1}');
  });
});
