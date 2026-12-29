// 리더보드에서 빠진 내 기록 찾기 (2026-12-28) — 거의 동시에 올리면 먼저 올린 기록이 사라질 수 있다
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { rememberSubmission, missingMine, keepPending, dropPending, pendingSubmissions, SETTLE_MS } from './lb-mine';
import { OFFICIAL_LAUNCH_AT } from './release';
import { LB_LAUNCH_AT, towerScore } from '../functions/_lib/leaderboard';

const T0 = OFFICIAL_LAUNCH_AT + 3_600_000;
const later = T0 + SETTLE_MS + 1;
const me = { uid: 'u1', nickname: '나' };
const body = { score: 3000, wave: 12, characterClass: 'priest', ascension: 0 };
const others = (n: number, score: number) => Array.from({ length: n }, (_, i) => ({ nickname: `남${i}`, score }));

describe('빠진 내 기록', () => {
  beforeEach(() => localStorage.clear());

  it('올렸는데 판에 없으면 그대로 다시 올릴 몸통을 준다', () => {
    rememberSubmission('u1', body, true, T0);
    expect(missingMine('endless', others(3, 9000), me, later)).toEqual(body);
    expect(missingMine('endless', [], me, later)).toEqual(body);
    expect(missingMine('tower', [], me, later)).toBeNull(); // 다른 판
  });
  it('있으면, 방금 올렸으면, 꽉 찬 판에서 밀려났으면, 다른 계정이면 올리지 않는다', () => {
    rememberSubmission('u1', body, true, T0);
    expect(missingMine('endless', [{ nickname: '나', score: 3000 }], me, later)).toBeNull();
    expect(missingMine('endless', [], me, T0 + 1000)).toBeNull();
    expect(missingMine('endless', others(50, 3001), me, later)).toBeNull();
    expect(missingMine('endless', [], { uid: 'u2', nickname: '나' }, later)).toBeNull();
    expect(missingMine('endless', [], { uid: 'u1', nickname: null }, later)).toBeNull();
    expect(missingMine('endless', [], null, later)).toBeNull();
  });
  it('판에 예전의 낮은 기록만 남았으면 다시 올린다', () => {
    rememberSubmission('u1', body, true, T0);
    expect(missingMine('endless', [{ nickname: '나', score: 2000 }], me, later)).toEqual(body);
  });
  it('더 낮은 기록을 올린 것은 적지 않고, 확인한 시각만 새로 한다', () => {
    rememberSubmission('u1', body, true, T0);
    rememberSubmission('u1', { ...body, score: 10 }, false, later);
    expect(missingMine('endless', [], me, later + 1000)).toBeNull();
    expect(missingMine('endless', [], me, later + SETTLE_MS + 1)).toEqual(body);
  });
  it('비공개 테스트 판의 기록은 정식 출시 뒤 새 판에 넣지 않는다', () => {
    expect(LB_LAUNCH_AT).toBe(OFFICIAL_LAUNCH_AT);
    rememberSubmission('u1', body, true, OFFICIAL_LAUNCH_AT - 3_600_000);
    expect(missingMine('endless', [], me, OFFICIAL_LAUNCH_AT - 1000)).toEqual(body);
    expect(missingMine('endless', [], me, OFFICIAL_LAUNCH_AT + 1000)).toBeNull();
  });
  it('탑 점수는 서버와 같게 센다', () => {
    const tower = { board: 'tower', level: 2, wave: 9, characterClass: 'priest' };
    rememberSubmission('u1', tower, true, T0);
    expect(missingMine('tower', [{ nickname: '나', score: towerScore(2, 9) }], me, later)).toBeNull();
    expect(missingMine('tower', [{ nickname: '나', score: towerScore(2, 9) - 1 }], me, later)).toEqual(tower);
  });
});

describe('올리지 못한 기록', () => {
  beforeEach(() => localStorage.clear());
  const tower = { board: 'tower', level: 2, wave: 9, characterClass: 'priest' };

  it('판마다 가장 좋은 것 하나를 두고, 그 계정에만 준다', () => {
    expect(keepPending('u1', body, T0)).toBe(true);
    keepPending('u1', { ...body, score: 10 }, T0);
    keepPending('u1', tower, T0);
    expect(pendingSubmissions(me, T0)).toEqual([{ board: 'endless', body }, { board: 'tower', body: tower }]);
    expect(pendingSubmissions({ uid: 'u2', nickname: '나' }, T0)).toEqual([]);
    expect(pendingSubmissions({ uid: 'u1', nickname: null }, T0)).toEqual([]);
    expect(pendingSubmissions(null, T0)).toEqual([]);
  });
  it('같거나 더 좋은 기록이 올라가면 치우고, 낮은 기록이 올라간 것으로는 안 치운다', () => {
    keepPending('u1', body, T0);
    dropPending('u1', { ...body, score: 10 });
    dropPending('u1', tower);
    dropPending('u2', body);
    expect(pendingSubmissions(me, T0)).toHaveLength(1);
    dropPending('u1', body);
    expect(pendingSubmissions(me, T0)).toEqual([]);
  });
  it('비공개 테스트 때 못 올린 기록은 정식 출시 뒤 새 판에 넣지 않는다', () => {
    keepPending('u1', body, OFFICIAL_LAUNCH_AT - 1000);
    expect(pendingSubmissions(me, OFFICIAL_LAUNCH_AT - 1)).toHaveLength(1);
    expect(pendingSubmissions(me, OFFICIAL_LAUNCH_AT)).toEqual([]);
  });
});

describe('등록 실패', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('dod_account', JSON.stringify({ uid: 'u1', kind: 'anonymous', nickname: '나' }));
    vi.doMock('./sync/firebase', () => ({ idToken: async () => 'token' }));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); vi.doUnmock('./sync/firebase'); });
  const reply = (make: () => Response | Promise<Response>) => vi.stubGlobal('fetch', async () => make());
  const html = '<!doctype html><title>Error 1101</title>';

  it('서버 오류·한도 초과·끊긴 연결이면 두고, 서버가 거른 값·로그인 문제면 두지 않는다', async () => {
    const { submitLeaderboard } = await import('./account');
    const cases: [string, () => Response | Promise<Response>, boolean][] = [
      ['서버 예외(HTML)', () => new Response(html, { status: 500 }), true],
      ['한도를 넘어 사이트 화면이 온 것', () => new Response(html, { status: 200 }), true],
      ['503', () => new Response('{"error":"busy"}', { status: 503 }), true],
      ['429', () => new Response('{"error":"slow"}', { status: 429 }), true],
      ['끊김', () => Promise.reject(new TypeError('Failed to fetch')), true],
      ['거른 값', () => new Response('{"error":"implausible score"}', { status: 400 }), false],
      ['로그인', () => new Response('{"error":"unauthorized"}', { status: 401 }), false],
      ['닉네임 없음', () => new Response('{"error":"no_nickname"}', { status: 403 }), false],
    ];
    for (const [name, make, kept] of cases) {
      localStorage.removeItem('dod_lb_pending');
      reply(make);
      const res = await submitLeaderboard(body);
      expect('error' in res && !!res.kept, name).toBe(kept);
      expect(pendingSubmissions(me).length, name).toBe(kept ? 1 : 0);
    }
  });

  it('리더보드를 열면 두 판 모두 한 번씩 다시 올리고, 올라가면 치운다', async () => {
    const tower = { board: 'tower', level: 2, wave: 9, characterClass: 'priest' };
    keepPending('u1', body);
    keepPending('u1', tower);
    rememberSubmission('u1', body, true, Date.now() - SETTLE_MS - 1000); // 빠진 기록 찾기와 겹쳐 올라가면 안 된다
    const posts: Record<string, unknown>[] = [];
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (!url.includes('/submit')) return new Response(JSON.stringify({ entries: [] }));
      posts.push(JSON.parse(String(init!.body)));
      return new Response(JSON.stringify({ ok: true, rank: 4, nickname: '나', improved: true }));
    });
    const { renderLeaderboard } = await import('./ui/endless-ui');
    const view = renderLeaderboard();
    renderLeaderboard(); // 올리는 사이에 다시 그려져도 겹치지 않는다
    await vi.waitFor(() => expect(view.querySelectorAll('.lb-restored')).toHaveLength(2));
    expect([...view.querySelectorAll('.lb-restored')].every((x) => x.textContent!.includes('#4'))).toBe(true);
    expect(posts).toHaveLength(2);
    expect(posts).toEqual(expect.arrayContaining([body, tower]));
    expect(localStorage.getItem('dod_lb_pending')).toBe('{}');
  });

  it('또 실패하면 그대로 두고 조용히 넘어간다', async () => {
    keepPending('u1', body);
    let posts = 0;
    vi.stubGlobal('fetch', async (url: string) => {
      if (!url.includes('/submit')) return new Response(JSON.stringify({ entries: [] }));
      posts++; return new Response(html, { status: 500 });
    });
    const { renderLeaderboard } = await import('./ui/endless-ui');
    const view = renderLeaderboard();
    await vi.waitFor(() => expect(posts).toBe(1));
    await new Promise((r) => setTimeout(r, 20));
    expect(view.querySelector('.lb-restored')).toBeNull();
    expect(pendingSubmissions(me)).toHaveLength(1);
  });
});

describe('리더보드 화면', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); vi.doUnmock('./sync/firebase'); });
  it('열었을 때 빠져 있으면 한 번 다시 올리고 알린다', async () => {
    localStorage.clear();
    localStorage.setItem('dod_account', JSON.stringify({ uid: 'u1', kind: 'anonymous', nickname: '나' }));
    rememberSubmission('u1', body, true, Date.now() - SETTLE_MS - 1000);
    vi.doMock('./sync/firebase', () => ({ idToken: async () => 'token' }));
    const posts: unknown[] = [];
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (url.includes('/submit')) { posts.push(JSON.parse(String(init!.body))); return new Response(JSON.stringify({ ok: true, rank: 1, nickname: '나', improved: true })); }
      return new Response(JSON.stringify({ entries: [] }));
    });
    const { renderLeaderboard } = await import('./ui/endless-ui');
    const view = renderLeaderboard();
    await vi.waitFor(() => expect(view.querySelector('.lb-restored')?.textContent).toContain('#1'));
    renderLeaderboard();
    await new Promise((r) => setTimeout(r, 30));
    expect(posts).toEqual([body]);
  });
});
