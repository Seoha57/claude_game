// 리더보드에서 빠진 내 기록 찾기 (2026-12-28) — 거의 동시에 올리면 먼저 올린 기록이 사라질 수 있다
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { rememberSubmission, missingMine, SETTLE_MS } from './lb-mine';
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
