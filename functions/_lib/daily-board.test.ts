import { describe, it, expect } from 'vitest';
import { validateDailySubmission, mergeDaily, dailyScore, dailyKey, liveDailyKeys, DAILY_TTL_SECONDS, type DailyEntry } from './daily-board';
import { allBoardKeys } from './leaderboard';
import { renameBoardEntries, deleteAccountData } from './profile';
import { dailyScore as clientScore } from '../../src/lb-mine';

const now = Date.parse('2027-01-10T05:00:00Z');
const sub = (over: object = {}) => validateDailySubmission({ nickname: 'a', date: '2027-01-10', outcome: 'lost', chapter: 2, floor: 7, hp: 0, ...over }, now);
const entry = (uid: string, over: object = {}, at = 1): DailyEntry => ({ ...(sub(over) as { entry: DailyEntry }).entry, uid, nickname: uid, timestamp: at });

describe('오늘의 순위', () => {
  it('오늘·어제 것만 받는다', () => {
    expect(sub()).toHaveProperty('entry');
    expect(sub({ date: '2027-01-09' })).toHaveProperty('entry');
    for (const date of ['2027-01-08', '2027-01-11', undefined, '../x']) expect(sub({ date })).toEqual({ error: 'closed_date' });
  });
  it('나올 수 없는 값은 거른다', () => {
    for (const bad of [{ outcome: 'abandoned' }, { chapter: 5 }, { chapter: 0 }, { floor: 99 }, { hp: -1 }, { hp: 1.5 }, { outcome: 'won', chapter: 2 }, { outcome: 'true_won', chapter: 3 }]) {
      expect(sub(bad), JSON.stringify(bad)).toHaveProperty('error');
    }
  });
  it('멀리 간 쪽 → 남은 HP → 먼저 낸 쪽 순서', () => {
    let list: DailyEntry[] = [];
    for (const e of [
      entry('lost2', { chapter: 2, floor: 7 }, 5), entry('lost2-late', { chapter: 2, floor: 7 }, 6), entry('lost3', { chapter: 3, floor: 1 }),
      entry('won-low', { outcome: 'won', chapter: 3, floor: 15, hp: 3 }), entry('won-high', { outcome: 'won', chapter: 3, floor: 15, hp: 60 }),
      entry('true', { outcome: 'true_won', chapter: 4, floor: 3, hp: 1 }),
    ]) list = mergeDaily(list, e, 50).list;
    expect(list.map((e) => e.uid)).toEqual(['true', 'won-high', 'won-low', 'lost3', 'lost2', 'lost2-late']);
  });
  it('하루 한 판 — 다시 해서 올린 더 좋은 기록은 안 받고, 깬 판에서 진엔딩까지 간 것만 바뀐다', () => {
    const lost = entry('a');
    const won = entry('a', { outcome: 'won', chapter: 3, floor: 15, hp: 60 });
    const trueWon = entry('a', { outcome: 'true_won', chapter: 4, floor: 3, hp: 5 });
    expect(mergeDaily([lost], won, 50).kept).toBe(lost);
    expect(mergeDaily([won], trueWon, 50).kept).toBe(trueWon);
    expect(mergeDaily([trueWon], won, 50).kept).toBe(trueWon);
  });
  it('기기의 점수 계산이 서버와 같다', () => {
    for (const [o, c, f, h] of [['lost', 2, 7, 0], ['won', 3, 15, 42], ['true_won', 4, 3, 9]] as const) {
      expect(clientScore({ outcome: o, chapter: c, floor: f, hp: h })).toBe(dailyScore(o, c, f, h));
    }
  });
  it('계정 삭제·닉네임 바꾸기가 남아 있는 날을 모두 훑고, 지워질 날을 그대로 적는다', async () => {
    const m = new Map<string, string>(); const ttl = new Map<string, number | undefined>();
    const kv = {
      get: async (k: string) => m.get(k) ?? null,
      put: async (k: string, v: string, o?: { expirationTtl?: number }) => { m.set(k, v); ttl.set(k, o?.expirationTtl); },
      delete: async (k: string) => { m.delete(k); },
    };
    const keys = liveDailyKeys(now);
    // 어제 판을 오늘 마지막 순간에 올리면 그 뒤로 DAILY_TTL만큼 남는다
    expect(keys).toContain(dailyKey('2027-01-05'));
    const board = dailyKey('2027-01-09');
    m.set(board, JSON.stringify([entry('u1'), entry('u2')]));
    await renameBoardEntries(kv, 'u1', allBoardKeys(now), '새이름');
    expect(JSON.parse(m.get(board)!)[0].nickname).toBe('새이름');
    expect(ttl.get(board)).toBe(DAILY_TTL_SECONDS);
    expect((await deleteAccountData(kv, 'u1', allBoardKeys(now))).removed).toBe(1);
    expect(JSON.parse(m.get(board)!)).toHaveLength(1);
    expect(ttl.get(board)).toBe(DAILY_TTL_SECONDS);
  });
});

// 주소를 실제로 불러 본다 — 로그인 확인만 가짜
import { vi } from 'vitest';
vi.mock('./auth', () => ({ userFromRequest: async (r: Request) => (r.headers.get('x-uid') ? { uid: r.headers.get('x-uid'), provider: 'google.com' } : null) }));

describe('오늘의 순위 주소', () => {
  it('올리면 닉네임은 계정 것으로 붙고, 목록에 uid 없이 나온다. 다시 올려도 쓰지 않는다', async () => {
    const { onRequestPost } = await import('../api/leaderboard/submit');
    const { onRequestGet } = await import('../api/leaderboard/top');
    const m = new Map([['profile:u1', JSON.stringify({ nickname: '진짜이름', createdAt: 1 })]]);
    let writes = 0;
    const env = { SYNC_KV: { get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => { writes++; m.set(k, v); } } };
    const date = new Date().toISOString().slice(0, 10);
    const post = (uid: string | null, over: object = {}) => (onRequestPost as any)({ env, request: new Request('https://deck-of-dungeon.pages.dev/api/leaderboard/submit', {
      method: 'POST', headers: uid ? { 'x-uid': uid } : {}, body: JSON.stringify({ board: 'daily', nickname: '사칭', date, outcome: 'won', chapter: 3, floor: 15, hp: 20, ...over }) }) }) as Promise<Response>;
    expect((await post(null)).status).toBe(401);
    expect((await post('nobody')).status).toBe(403);
    expect(await (await post('u1')).json()).toMatchObject({ ok: true, rank: 1, nickname: '진짜이름', improved: true });
    expect(await (await post('u1', { hp: 99 })).json()).toMatchObject({ ok: true, rank: 1, improved: false });
    expect(writes).toBe(1);
    const top = async (q: string) => (await ((onRequestGet as any)({ env, request: new Request(`https://deck-of-dungeon.pages.dev/api/leaderboard/top${q}`) }) as Promise<Response>)).json() as Promise<{ entries: any[] }>;
    const { entries } = await top(`?board=daily&date=${date}`);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ nickname: '진짜이름', outcome: 'won', hp: 20 });
    expect(entries[0]).not.toHaveProperty('uid');
    expect((await top('?board=daily&date=2020-01-01')).entries).toEqual([]);
    expect((await top('')).entries).toEqual([]); // 다른 판에 섞이지 않는다
  });
});
