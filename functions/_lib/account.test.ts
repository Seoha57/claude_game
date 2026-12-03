// @vitest-environment node
// 계정 닉네임·계정 리더보드 (2026-12-02) — 토큰 검증, 고정 닉네임, 리더보드가 서버 닉네임만 쓰는지.
import { describe, it, expect, beforeAll, beforeEach, vi, afterEach } from 'vitest';
import { verifyIdToken, resetKeyCache, FIREBASE_PROJECT_ID, JWKS_URL } from './auth';
import { checkNickname, claimNickname, getProfile, previewNickname } from './profile';

const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
let keyA: CryptoKeyPair, keyB: CryptoKeyPair, jwks: { keys: unknown[] };

async function sign(payload: Record<string, unknown>, opts: { kid?: string; key?: CryptoKey; alg?: string } = {}) {
  const head = enc({ alg: opts.alg ?? 'RS256', kid: opts.kid ?? 'kidA', typ: 'JWT' });
  const body = enc(payload);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', opts.key ?? keyA.privateKey, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${Buffer.from(sig).toString('base64url')}`;
}
const NOW = 1_800_000_000_000;
const claims = (over: Record<string, unknown> = {}) => ({
  aud: FIREBASE_PROJECT_ID, iss: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
  sub: 'uid-1', iat: NOW / 1000 - 10, exp: NOW / 1000 + 3600, firebase: { sign_in_provider: 'anonymous' }, ...over,
});
const fetchJwks = vi.fn(async (url: string) => {
  expect(url).toBe(JWKS_URL);
  return new Response(JSON.stringify(jwks), { headers: { 'cache-control': 'public, max-age=600' } });
});

beforeAll(async () => {
  const gen = () => crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']) as Promise<CryptoKeyPair>;
  keyA = await gen(); keyB = await gen();
  const pub = async (k: CryptoKeyPair, kid: string) => ({ ...(await crypto.subtle.exportKey('jwk', k.publicKey)), kid, alg: 'RS256', use: 'sig' });
  jwks = { keys: [await pub(keyA, 'kidA')] };
});
beforeEach(() => { resetKeyCache(); fetchJwks.mockClear(); });

describe('Firebase 토큰 검증', () => {
  const v = (tok: string) => verifyIdToken(tok, { now: NOW, fetchImpl: fetchJwks as unknown as typeof fetch });
  it('맞는 토큰이면 uid와 로그인 방식', async () => {
    expect(await v(await sign(claims()))).toEqual({ uid: 'uid-1', provider: 'anonymous' });
    expect(await v(await sign(claims({ sub: 'g', firebase: { sign_in_provider: 'google.com' } })))).toEqual({ uid: 'g', provider: 'google.com' });
  });
  it('다른 프로젝트·발급자·만료·미래 발급·빈 uid는 거른다', async () => {
    for (const bad of [{ aud: 'other' }, { iss: 'https://evil' }, { exp: NOW / 1000 - 1 }, { iat: NOW / 1000 + 3600 }, { sub: '' }]) {
      expect(await v(await sign(claims(bad))), JSON.stringify(bad)).toBeNull();
    }
  });
  it('다른 키로 서명했거나 알고리즘이 다르거나 모양이 틀리면 거른다', async () => {
    expect(await v(await sign(claims(), { key: keyB.privateKey }))).toBeNull();
    expect(await v(await sign(claims(), { alg: 'none' }))).toBeNull();
    expect(await v('abc.def')).toBeNull();
    expect(await v('a.b.c')).toBeNull();
  });
  it('모르는 kid면 공개키를 한 번 새로 받는다 (키가 돌았을 때)', async () => {
    expect(await v(await sign(claims(), { kid: 'kidZ' }))).toBeNull();
    expect(fetchJwks).toHaveBeenCalledTimes(2);
    // 캐시: 두 번째 검증은 다시 받지 않는다
    fetchJwks.mockClear(); resetKeyCache();
    await v(await sign(claims())); await v(await sign(claims()));
    expect(fetchJwks).toHaveBeenCalledTimes(1);
  });
});

function memKv() {
  const m = new Map<string, string>();
  return {
    m,
    get: async (k: string) => m.get(k) ?? null,
    put: async (k: string, val: string) => { m.set(k, val); },
    delete: async (k: string) => { m.delete(k); },
  };
}

describe('고정 닉네임', () => {
  it('2~12자 한글·영문·숫자·밑줄만, 예약어는 안 된다', () => {
    expect(checkNickname('용사')).toEqual({ nickname: '용사' });
    expect(checkNickname('  Hero_99 ')).toEqual({ nickname: 'Hero_99' });
    expect(checkNickname('가')).toEqual({ error: 'length' });
    expect(checkNickname('가나다라마바사아자차카타파')).toEqual({ error: 'length' });
    for (const bad of ['a b', 'hi!', '<b>', '😀😀']) expect(checkNickname(bad), bad).toEqual({ error: 'chars' });
    expect(checkNickname('Admin')).toEqual({ error: 'reserved' });
    expect(checkNickname('운영자')).toEqual({ error: 'reserved' });
  });
  it('한 번 정하면 고정, 다른 계정은 같은 이름(대소문자 무시)을 못 쓴다', async () => {
    const kv = memKv();
    expect(await claimNickname(kv, 'u1', 'Hero', 1)).toEqual({ profile: { nickname: 'Hero', createdAt: 1 } });
    expect(await claimNickname(kv, 'u1', 'Other', 2)).toEqual({ error: 'already_set' });
    expect(await claimNickname(kv, 'u1', 'Hero', 3)).toEqual({ profile: { nickname: 'Hero', createdAt: 1 } }); // 같은 이름 재요청은 그대로
    expect(await claimNickname(kv, 'u2', 'hero', 4)).toEqual({ error: 'taken' });
    expect(await claimNickname(kv, 'u2', 'HERO', 4)).toEqual({ error: 'taken' });
    expect(await claimNickname(kv, 'u2', 'Hero2', 5)).toHaveProperty('profile');
    expect((await getProfile(kv, 'u2'))?.nickname).toBe('Hero2');
  });

  // 2026-12-03: 정확히 같은 이름만 막아서 "운영자김씨", "admin_01"이 통과했다. 욕설은 아예 안 봤다.
  it('운영자 사칭은 이름 어디에 들어 있어도, 밑줄·숫자를 섞어도 막는다', () => {
    for (const bad of ['운영자김씨', 'TheAdmin', 'admin_01', '운_영_자', '공식계정', 'GM', 'Guest', '게스트', 'Moderator7', '덱오브던전팀'])
      expect(checkNickname(bad), bad).toEqual({ error: 'reserved' });
  });
  it('욕설·비하는 막는다 — 숫자를 글자 대신 써도', () => {
    for (const bad of ['씨발놈', '병_신', 'FUCKer', 'sh1t_lord', 'b1tch', '개새기', 'n1gger'])
      expect(checkNickname(bad), bad).toEqual({ error: 'banned' });
  });
  it('흔한 낱말이 걸리지 않는다', () => {
    for (const ok of ['grape', 'peacock', '시바견', '새끼고양이', 'Essex', '용사_99', 'devil', '개발새발'])
      expect(checkNickname(ok), ok).toEqual({ nickname: ok });
  });
  it('미리 확인: 쓸 수 있으면 ok, 남이 쓰면 taken, 이미 정했으면 already_set — 아무것도 쓰지 않는다', async () => {
    const kv = memKv();
    await claimNickname(kv, 'u1', 'Hero', 1);
    expect(await previewNickname(kv, 'u2', 'hero')).toEqual({ error: 'taken' });
    expect(await previewNickname(kv, 'u2', '운영자')).toEqual({ error: 'reserved' });
    expect(await previewNickname(kv, 'u2', 'Brave')).toEqual({ ok: true, nickname: 'Brave' });
    expect(await getProfile(kv, 'u2')).toBeNull();
    expect(await claimNickname(kv, 'u3', 'Brave', 2)).toHaveProperty('profile'); // 확인만으로는 잡지 않는다
    expect(await previewNickname(kv, 'u1', 'Other')).toEqual({ error: 'already_set' });
  });
});

describe('계정 리더보드', () => {
  let env: { SYNC_KV: ReturnType<typeof memKv> };
  beforeEach(() => {
    env = { SYNC_KV: memKv() };
    vi.stubGlobal('fetch', fetchJwks);
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  const req = async (url: string, body?: unknown, uid?: string) => new Request(`https://x${url}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', ...(uid ? { authorization: `Bearer ${await sign(claims({ sub: uid }))}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const call = async (mod: Record<string, any>, fn: string, r: Request) => {
    const res: Response = await mod[fn]({ request: r, env } as never);
    return { status: res.status, body: await res.json() as any };
  };

  it('로그인 없이는 못 올리고, 닉네임을 정해야 올린다. 이름은 서버가 붙인다', async () => {
    const submit = await import('../api/leaderboard/submit');
    const profile = await import('../api/profile');
    const top = await import('../api/leaderboard/top');
    const tower = { board: 'tower', nickname: '사칭', level: 3, wave: 30, characterClass: 'thief' };
    expect((await call(submit, 'onRequestPost', await req('/api/leaderboard/submit', tower))).status).toBe(401);
    expect((await call(submit, 'onRequestPost', await req('/api/leaderboard/submit', tower, 'u1'))).body.error).toBe('no_nickname');
    expect((await call(profile, 'onRequestGet', await req('/api/profile', undefined, 'u1'))).body).toEqual({ nickname: null });
    expect((await call(profile, 'onRequestPost', await req('/api/profile', { nickname: '탑꾼' }, 'u1'))).body).toEqual({ nickname: '탑꾼' });
    expect((await call(profile, 'onRequestPost', await req('/api/profile', { nickname: '탑꾼' }, 'u2'))).status).toBe(409);
    const ok = await call(submit, 'onRequestPost', await req('/api/leaderboard/submit', tower, 'u1'));
    expect(ok.body).toMatchObject({ ok: true, rank: 1, nickname: '탑꾼' });
    // 더 낮은 기록은 최고 기록을 덮지 않는다
    await call(submit, 'onRequestPost', await req('/api/leaderboard/submit', { ...tower, level: 2 }, 'u1'));
    const list = await call(top, 'onRequestGet', await req('/api/leaderboard/top?board=tower'));
    expect(list.body.entries).toHaveLength(1);
    expect(list.body.entries[0]).toMatchObject({ nickname: '탑꾼', level: 3, score: 330 });
    expect(list.body.entries[0].uid).toBeUndefined(); // uid는 안 보낸다
    // 무한 던전 판은 따로, 예전 판(leaderboard:top)은 건드리지 않는다
    env.SYNC_KV.m.set('leaderboard:top', '[{"nickname":"옛사람"}]');
    await call(submit, 'onRequestPost', await req('/api/leaderboard/submit', { nickname: 'x', score: 2000, wave: 15, characterClass: 'gunner', ascension: 0 }, 'u1'));
    const endless = await call(top, 'onRequestGet', await req('/api/leaderboard/top'));
    expect(endless.body.entries.map((e: any) => e.nickname)).toEqual(['탑꾼']);
    expect(env.SYNC_KV.m.get('leaderboard:top')).toBe('[{"nickname":"옛사람"}]');
  });

  it('계정 삭제: 닉네임·프로필·리더보드 기록이 지워지고, 그 닉네임은 다시 쓸 수 있다', async () => {
    const submit = await import('../api/leaderboard/submit');
    const profile = await import('../api/profile');
    const top = await import('../api/leaderboard/top');
    await call(profile, 'onRequestPost', await req('/api/profile', { nickname: '지울사람' }, 'u1'));
    await call(profile, 'onRequestPost', await req('/api/profile', { nickname: '남을사람' }, 'u2'));
    for (const u of ['u1', 'u2']) await call(submit, 'onRequestPost', await req('/api/leaderboard/submit', { board: 'tower', level: 2, wave: 30, characterClass: 'thief' }, u));
    expect((await call(profile, 'onRequestDelete', new Request('https://x/api/profile', { method: 'DELETE' }))).status).toBe(401);
    const del = await call(profile, 'onRequestDelete', await (async () => new Request('https://x/api/profile', { method: 'DELETE', headers: { authorization: `Bearer ${await sign(claims({ sub: 'u1' }))}` } }))());
    expect(del.body).toEqual({ ok: true, removed: 1 });
    const list = await call(top, 'onRequestGet', await req('/api/leaderboard/top?board=tower'));
    expect(list.body.entries.map((e: any) => e.nickname)).toEqual(['남을사람']);
    expect((await call(profile, 'onRequestGet', await req('/api/profile', undefined, 'u1'))).body).toEqual({ nickname: null });
    // 지운 닉네임은 다른 계정이 쓸 수 있다
    expect((await call(profile, 'onRequestPost', await req('/api/profile', { nickname: '지울사람' }, 'u3'))).body).toEqual({ nickname: '지울사람' });
  });
});
