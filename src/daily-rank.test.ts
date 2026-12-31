// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { keepPending, pendingSubmissions, rememberSubmission, missingMine, SETTLE_MS } from './lb-mine';
import { dailyRankPanel, dailyRankSubmit } from './ui/daily-rank-ui';
import { setDailyResult } from './daily';

const now = Date.parse('2027-01-10T05:00:00Z');
const acc = { uid: 'u', nickname: '나' };
const body = (over: object = {}) => ({ board: 'daily', date: '2027-01-10', outcome: 'lost', chapter: 2, floor: 7, hp: 0, ...over });
let entries: any[] = [];

beforeEach(() => {
  localStorage.clear(); entries = [];
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(now);
  localStorage.setItem('dod_account', JSON.stringify({ uid: 'u', kind: 'google.com', nickname: '나' }));
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ entries }))));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const settle = () => new Promise((r) => setTimeout(r, 5));
const mine = (over: object = {}) => setDailyResult({ date: '2027-01-10', characterClass: 'priest', constraintId: 'x', outcome: 'lost', chapter: 2, floor: 7, hp: 0, timestamp: now, ...over } as any);

describe('오늘의 순위 — 못 올린 기록', () => {
  it('어제 것이 더 좋았어도 오늘 기록을 둔다. 닫힌 날 것은 올리지 않는다', () => {
    keepPending('u', body({ date: '2027-01-09', outcome: 'won', chapter: 3 }), now);
    keepPending('u', body(), now);
    expect(pendingSubmissions(acc, now)).toEqual([{ board: 'daily', body: body() }]);
    expect(pendingSubmissions(acc, now + 2 * 86_400_000)).toEqual([]);
  });
  it('빠진 내 기록은 그날 목록을 볼 때만 다시 올린다', () => {
    rememberSubmission('u', body(), true, now);
    const later = now + SETTLE_MS + 1;
    expect(missingMine('daily', [], acc, later, '2027-01-10')).toEqual(body());
    expect(missingMine('daily', [], acc, later, '2027-01-09')).toBeNull();
    expect(missingMine('endless', [], acc, later)).toBeNull();
  });
});

describe('오늘의 순위 화면', () => {
  it('아직 안 올린 결과가 있으면 버튼, 이미 목록에 있으면 없다', async () => {
    mine();
    let p = dailyRankPanel({ submit: true }); await settle();
    expect(p.querySelector('.lb-submit-btn')).toBeTruthy();
    expect(p.textContent).toContain('첫 기록을 남겨');
    entries = [{ nickname: '나', outcome: 'lost', chapter: 2, floor: 7, hp: 0, score: 1 }];
    p = dailyRankPanel({ submit: true }); await settle();
    expect(p.querySelector('.lb-submit-btn')).toBeNull();
    expect(p.querySelector('.daily-rank-row.lb-me')?.textContent).toContain('챕터 2 · 7층');
  });
  it('열 줄까지 보이고 내 줄은 아래에 있어도 보인다', async () => {
    entries = Array.from({ length: 30 }, (_, i) => ({ nickname: i === 24 ? '나' : `p${i}`, outcome: 'won', chapter: 3, floor: 15, hp: 90 - i, score: 90 - i }));
    const p = dailyRankPanel(); await settle();
    expect(p.querySelectorAll('.daily-rank-row')).toHaveLength(11);
    [...p.querySelectorAll('button')].find((b) => b.textContent!.includes('30'))!.click();
    expect(p.querySelectorAll('.daily-rank-row')).toHaveLength(30);
  });
  it('결과 화면의 등록 칸은 오늘의 도전에서만 — 챌린지·일반 런에는 없다', () => {
    mine();
    expect(dailyRankSubmit({ dailyConfig: { date: '2027-01-10' } } as any)).toHaveLength(1);
    expect(dailyRankSubmit({ dailyConfig: { date: 'challenge' } } as any)).toEqual([]);
    expect(dailyRankSubmit({} as any)).toEqual([]);
    mine({ outcome: 'abandoned' });
    expect(dailyRankSubmit({ dailyConfig: { date: '2027-01-10' } } as any)).toEqual([]);
  });
});
