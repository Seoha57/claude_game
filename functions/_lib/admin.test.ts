// @vitest-environment node
// 닉네임 관리 (2026-12-03) — 이미 정해진 나쁜 닉네임을 운영자가 지운다.
import { describe, it, expect } from 'vitest';
import { isAdmin, listProfiles, resetNickname, ADMIN_UIDS, RESET_NAME } from './admin';
import { claimNickname, getProfile, previewNickname } from './profile';
import { ADMIN_UIDS as CLIENT_ADMIN_UIDS } from '../../src/account';

function memKv(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return {
    m,
    get: async (k: string) => m.get(k) ?? null,
    put: async (k: string, v: string) => { m.set(k, v); },
    delete: async (k: string) => { m.delete(k); },
    // 한 쪽에 2개씩 — 여러 쪽을 넘겨 읽는지 본다
    list: async ({ prefix, cursor }: { prefix: string; cursor?: string }) => {
      const all = [...m.keys()].filter((k) => k.startsWith(prefix)).sort();
      const at = Number(cursor ?? 0);
      const keys = all.slice(at, at + 2).map((name) => ({ name }));
      return { keys, list_complete: at + 2 >= all.length, cursor: String(at + 2) };
    },
  };
}
const BOARDS = ['lb:endless', 'lb:tower'];

describe('닉네임 관리', () => {
  it('관리자는 정해 둔 uid의 로그인 계정뿐 — 게스트·다른 uid는 아니다', () => {
    const admin = ADMIN_UIDS[0];
    expect(isAdmin({ uid: admin, provider: 'google.com' })).toBe(true);
    expect(isAdmin({ uid: admin, provider: 'anonymous' })).toBe(false);
    expect(isAdmin({ uid: 'someone', provider: 'google.com' })).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  it('화면이 칸을 보이는 uid와 서버가 받는 uid가 같다', () => {
    expect([...CLIENT_ADMIN_UIDS]).toEqual([...ADMIN_UIDS]);
  });

  it('목록: 모든 쪽을 읽고, 지금 기준으로 걸리는 이름이 앞에', async () => {
    const kv = memKv();
    // 예전 규칙으로 정해진 이름은 직접 넣는다(지금 규칙이면 정할 수 없다)
    kv.m.set('profile:a', JSON.stringify({ nickname: '용사', createdAt: 1 }));
    kv.m.set('profile:b', JSON.stringify({ nickname: '운영자김씨', createdAt: 2 }));
    kv.m.set('profile:c', JSON.stringify({ nickname: '마법사', createdAt: 3 }));
    kv.m.set('profile:d', JSON.stringify({ nickname: 'sh1t', createdAt: 4 }));
    kv.m.set('nick:용사', 'a');
    const list = await listProfiles(kv);
    expect(list.map((p) => [p.uid, p.flag])).toEqual([['d', 'banned'], ['b', 'reserved'], ['c', null], ['a', null]]);
  });

  it('지우기: 프로필·이름이 비고, 리더보드 기록은 남되 이름만 가린다. 새로 정하면 기록 이름도 따라간다', async () => {
    const kv = memKv();
    kv.m.set('profile:bad', JSON.stringify({ nickname: 'Nasty', createdAt: 1 }));
    kv.m.set('nick:nasty', 'bad');
    kv.m.set('lb:endless', JSON.stringify([{ nickname: 'Nasty', score: 900, uid: 'bad' }, { nickname: '용사', score: 800, uid: 'ok' }]));
    expect(await resetNickname(kv, 'bad', BOARDS)).toEqual({ nickname: 'Nasty', renamed: 1 });
    expect(await getProfile(kv, 'bad')).toBeNull();
    const board = () => JSON.parse(kv.m.get('lb:endless')!) as { nickname: string; uid: string; score: number }[];
    expect(board().map((e) => [e.nickname, e.score])).toEqual([[RESET_NAME, 900], ['용사', 800]]);
    // 이름이 풀렸다 — 다른 사람이 쓸 수 있다
    expect(await previewNickname(kv, 'other', 'nasty')).toEqual({ ok: true, nickname: 'nasty' });
    // 그 사람이 새 이름을 정하면 기록 이름도 바뀐다
    expect(await claimNickname(kv, 'bad', '새이름', 5, BOARDS)).toHaveProperty('profile');
    expect(board()[0].nickname).toBe('새이름');
    expect(board()[1].nickname).toBe('용사');
    expect(await resetNickname(kv, 'nobody', BOARDS)).toEqual({ error: 'not_found' });
  });

  it('지우고 막기: 그 이름은 아무도 다시 못 쓴다(본인도)', async () => {
    const kv = memKv();
    await claimNickname(kv, 'bad', 'Nasty', 1);
    await resetNickname(kv, 'bad', BOARDS, { block: true });
    expect(await previewNickname(kv, 'other', 'NASTY')).toEqual({ error: 'reserved' });
    expect(await claimNickname(kv, 'other', 'nasty', 2)).toEqual({ error: 'reserved' });
    expect(await claimNickname(kv, 'bad', 'Nasty', 2)).toEqual({ error: 'reserved' });
  });
});
