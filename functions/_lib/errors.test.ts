import { describe, it, expect } from 'vitest';
import { sanitizeReport, mergeReport, recordError, readErrorDays, errorKey, MAX_REPORTS, MAX_PER_GROUP, MAX_GROUPS, ERROR_TTL_SECONDS, type ErrorDay } from './errors';

const NOW = Date.UTC(2027, 0, 10, 12);
const body = (fp = 'abc123', message = 'TypeError: x is undefined') => ({
  fp, message, stack: 'at foo (/assets/index.js:1:2)', screen: 'combat', run: 'engineer A3 Ch.2 F7', lang: 'ko',
  build: 'abc1234-2027-01-10', device: 'SM-F966N · Android 15 · Chrome/131', viewport: '492x1016@2', native: true,
  uid: 'should-not-be-kept', email: 'nope@example.com',
});

function fakeKv() {
  const m = new Map<string, string>();
  const ttl = new Map<string, number | undefined>();
  return {
    m, ttl,
    async get(k: string) { return m.get(k) ?? null; },
    async put(k: string, v: string, o?: { expirationTtl?: number }) { m.set(k, v); ttl.set(k, o?.expirationTtl); },
  };
}

describe('오류 기록', () => {
  it('모양이 틀린 건 버리고, 계정 같은 다른 칸은 남기지 않는다', () => {
    expect(sanitizeReport(null, NOW)).toBeNull();
    expect(sanitizeReport({ ...body(), fp: 'Bad FP!' }, NOW)).toBeNull();
    expect(sanitizeReport({ ...body(), message: '' }, NOW)).toBeNull();
    const r = sanitizeReport({ ...body(), message: 'x'.repeat(5000) }, NOW)!;
    expect(r.message.length).toBe(300);
    expect(JSON.stringify(r)).not.toMatch(/should-not-be-kept|nope@example/);
  });

  it('같은 오류는 묶어서 횟수를 세고 예시는 셋까지', () => {
    let day: ErrorDay | null = null;
    for (let i = 0; i < 5; i++) day = mergeReport(day, sanitizeReport(body(), NOW + i)!, NOW + i);
    day = mergeReport(day, sanitizeReport(body('zzz', 'other'), NOW + 9)!, NOW + 9);
    expect(day!.total).toBe(6);
    expect(day!.groups.map((g) => [g.fp, g.count])).toEqual([['abc123', 5], ['zzz', 1]]);
    expect(day!.groups[0].samples).toHaveLength(3);
  });

  it('같은 오류가 쏟아져도 정해진 만큼만 적고 다른 오류 자리는 남는다', () => {
    let day: ErrorDay | null = null;
    for (let i = 0; i < MAX_PER_GROUP; i++) day = mergeReport(day, sanitizeReport(body(), NOW)!, NOW);
    expect(mergeReport(day, sanitizeReport(body(), NOW)!, NOW)).toBeNull();
    expect(day!.total).toBe(MAX_PER_GROUP);
    expect(mergeReport(day, sanitizeReport(body('zzz', 'other'), NOW)!, NOW)!.total).toBe(MAX_PER_GROUP + 1);
  });

  it('하루 한도를 넘으면 더 적지 않고, 묶음이 꽉 차면 가장 적은 것을 밀어낸다', () => {
    const full: ErrorDay = { date: '2027-01-10', total: MAX_REPORTS, groups: [] };
    expect(mergeReport(full, sanitizeReport(body(), NOW)!, NOW)).toBeNull();
    let day: ErrorDay | null = null;
    for (let i = 0; i < MAX_GROUPS; i++) day = mergeReport(day, sanitizeReport(body(`g${i}`), NOW)!, NOW);
    day = mergeReport(day, sanitizeReport(body('g0'), NOW)!, NOW); // g0은 2번
    day = mergeReport(day, sanitizeReport(body('new1'), NOW)!, NOW);
    expect(day!.groups).toHaveLength(MAX_GROUPS);
    expect(day!.groups.some((g) => g.fp === 'g0')).toBe(true);
    expect(day!.groups.some((g) => g.fp === 'new1')).toBe(true);
  });

  it('KV에는 날짜 키로 30일 만료를 걸어 쓰고, 최근 며칠을 읽는다', async () => {
    const kv = fakeKv();
    await recordError(kv, sanitizeReport(body(), NOW)!, NOW);
    await recordError(kv, sanitizeReport(body(), NOW - 86_400_000)!, NOW - 86_400_000);
    expect(kv.ttl.get(errorKey('2027-01-10'))).toBe(ERROR_TTL_SECONDS);
    const days = await readErrorDays(kv, 7, NOW);
    expect(days.map((d) => d.date)).toEqual(['2027-01-10', '2027-01-09']);
  });
});
