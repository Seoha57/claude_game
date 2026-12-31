import { describe, it, expect } from 'vitest';
import { sanitizeFunnel, recordFunnel, readFunnel, MAX_NEW, MAX_SENDS, STEP_COUNT } from './funnel';
import { FUNNEL_STEPS } from '../../src/funnel';

const now = Date.parse('2027-01-10T05:00:00Z');
const id = (n: number) => n.toString(16).padStart(16, '0');
const rep = (n: number, steps: number, over: object = {}) => sanitizeFunnel({ id: id(n), day: '2027-01-10', steps, native: false, lang: 'ko', ...over })!;
function fakeKv() {
  const m = new Map<string, unknown>(); let writes = 0; let lists = 0;
  return {
    m, get writes() { return writes; }, get lists() { return lists; },
    getWithMetadata: async (k: string) => ({ value: m.has(k) ? '1' : null, metadata: (m.get(k) ?? null) as any }),
    put: async (k: string, _v: string, o?: { metadata?: unknown }) => { writes++; m.set(k, o?.metadata); },
    list: async ({ prefix }: { prefix: string }) => { lists++; return { keys: [...m].filter(([k]) => k.startsWith(prefix)).map(([name, metadata]) => ({ name, metadata: metadata as any })), list_complete: true }; },
  };
}

describe('처음 온 사람 집계', () => {
  it('단계 수가 게임과 같다', () => expect(STEP_COUNT).toBe(FUNNEL_STEPS.length));
  it('모양이 틀리면 버린다', () => {
    const ok = { id: id(1), day: '2027-01-10', steps: 3 };
    expect(sanitizeFunnel(ok)).toBeTruthy();
    for (const bad of [null, { ...ok, id: 'x' }, { ...ok, id: 'profile:abc:12345' }, { ...ok, day: '2027' }, { ...ok, steps: 0 }, { ...ok, steps: 2 ** STEP_COUNT }, { ...ok, steps: 1.5 }]) expect(sanitizeFunnel(bad)).toBeNull();
  });
  it('같은 기기가 다시 보내면 단계만 늘고 사람 수는 그대로다', async () => {
    const kv = fakeKv();
    await recordFunnel(kv, rep(1, 0b1), now);
    await recordFunnel(kv, rep(1, 0b111), now);
    await recordFunnel(kv, rep(2, 0b11, { native: true }), now);
    const [d] = await readFunnel(kv, 7, now);
    expect(d.date).toBe('2027-01-10');
    expect(d.web.slice(0, 4)).toEqual([1, 1, 1, 0]);
    expect(d.app.slice(0, 4)).toEqual([1, 1, 0, 0]);
  });
  it('다른 기기 기록을 받아 온 사람은 빠진다', async () => {
    const kv = fakeKv();
    await recordFunnel(kv, rep(3, 1), now);
    await recordFunnel(kv, rep(3, 1, { exclude: true }), now);
    expect(await readFunnel(kv, 7, now)).toEqual([]);
  });
  it('쓰기 한도: 기기마다 다섯 번, 새 기기는 하루 정해진 수까지 — 꽉 차도 있던 기기는 이어서 적는다', async () => {
    const kv = fakeKv();
    for (let i = 0; i < MAX_SENDS + 3; i++) await recordFunnel(kv, rep(1, 1), now);
    expect(kv.writes).toBe(MAX_SENDS);
    for (let i = 2; i < MAX_NEW + 20; i++) await recordFunnel(kv, rep(i, 1), now);
    expect(kv.m.size).toBe(MAX_NEW);
    const lists = kv.lists;
    expect(await recordFunnel(kv, rep(999, 1), now)).toBe(false);
    expect(kv.lists).toBe(lists); // 꽉 찬 날은 목록도 다시 안 센다
    expect(await recordFunnel(kv, rep(2, 0b111), now)).toBe(true);
  });
  it('지난 날짜로는 새 기기를 못 만들고, 전에 온 기기는 나중에도 이어 적는다', async () => {
    const kv = fakeKv();
    expect(await recordFunnel(kv, rep(1, 1, { day: '2027-01-08' }), now)).toBe(false);
    await recordFunnel(kv, rep(1, 1, { day: '2027-01-09' }), now);
    expect(await recordFunnel(kv, rep(1, 0b11, { day: '2027-01-09' }), now + 10 * 86_400_000)).toBe(true);
  });
});
