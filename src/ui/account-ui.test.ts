// 계정 화면 (2026-12-02) — Firebase와 서버는 가짜로 바꿔 끼운다. 실제 Firebase 프로젝트에 계정을 만들지 않는다.
import { describe, it, expect, beforeEach, vi } from 'vitest';

const fake = vi.hoisted(() => {
  const state = { user: null as null | { uid: string; isAnonymous: boolean; email?: string; kind: string } };
  class AccountInUseError extends Error { constructor(public credential: unknown) { super('in use'); } }
  return {
    state,
    AccountInUseError,
    mod: {
      waitForAuth: async () => {},
      getFirebaseUser: () => state.user,
      accountProvider: (u: { kind: string } | null) => u?.kind ?? null,
      idToken: async () => (state.user ? `tok-${state.user.uid}` : null),
      guestSignIn: vi.fn(async () => { state.user = { uid: 'g1', isAnonymous: true, kind: 'anonymous' }; return state.user; }),
      googleSignInOrLink: vi.fn(async () => { state.user = { uid: state.user?.uid ?? 'G', isAnonymous: false, email: 'a@b.c', kind: 'google.com' }; return state.user; }),
      emailSignIn: vi.fn(), emailSignUp: vi.fn(), resetPassword: vi.fn(),
      signInWithExisting: vi.fn(async () => { state.user = { uid: 'other', isAnonymous: false, kind: 'google.com' }; }),
      googleSignOut: vi.fn(async () => { state.user = null; }),
      reauthForDelete: vi.fn(async () => {}),
      deleteCloudSave: vi.fn(async () => {}),
      deleteFirebaseUser: vi.fn(async () => { state.user = null; }),
      AccountInUseError,
    },
  };
});
vi.mock('../sync/firebase', () => fake.mod);

const ADMIN = 'WsThF2tS1dfjv6LLMl7L5veKfmE3';
const server = { nick: new Map<string, string>(), banned: ['씨발놈'] };
function fakeFetch() {
  return vi.fn(async (url: string, init: RequestInit = {}) => {
    const auth = new Headers(init.headers).get('Authorization');
    const uid = auth?.replace('Bearer tok-', '');
    if (url === '/api/profile' && (init.method ?? 'GET') === 'GET') return new Response(JSON.stringify({ nickname: uid ? server.nick.get(uid) ?? null : null }));
    if (url === '/api/profile' && init.method === 'DELETE') {
      if (!uid) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
      server.nick.delete(uid);
      return new Response(JSON.stringify({ ok: true, removed: 0 }));
    }
    if (url === '/api/admin/nicknames') {
      if (uid !== ADMIN) return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403 });
      if (init.method === 'POST') {
        const { uid: target } = JSON.parse(String(init.body));
        const nickname = server.nick.get(target)!;
        server.nick.delete(target);
        return new Response(JSON.stringify({ nickname, renamed: 2 }));
      }
      const profiles = [...server.nick].map(([u, nickname]) => ({ uid: u, nickname, createdAt: 0, flag: nickname === '운영자김씨' ? 'reserved' : null }));
      return new Response(JSON.stringify({ profiles }));
    }
    if (url === '/api/profile/check') {
      if (!uid) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
      const { nickname } = JSON.parse(String(init.body));
      if (server.banned.includes(nickname)) return new Response(JSON.stringify({ error: 'banned' }));
      if ([...server.nick.values()].includes(nickname)) return new Response(JSON.stringify({ error: 'taken' }));
      return new Response(JSON.stringify({ ok: true, nickname }));
    }
    if (url === '/api/profile') {
      const { nickname } = JSON.parse(String(init.body));
      if ([...server.nick.values()].includes(nickname)) return new Response(JSON.stringify({ error: 'taken' }), { status: 409 });
      server.nick.set(uid!, nickname);
      return new Response(JSON.stringify({ nickname }));
    }
    if (url === '/api/leaderboard/submit') {
      if (!uid) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
      return new Response(JSON.stringify({ ok: true, rank: 3, nickname: server.nick.get(uid) }));
    }
    return new Response('{}', { status: 404 });
  });
}
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  fake.state.user = null;
  server.nick.clear();
  vi.stubGlobal('fetch', fakeFetch());
  vi.stubGlobal('confirm', () => true);
});

async function screen() {
  const { renderAccount } = await import('./account-ui');
  const root = renderAccount();
  document.getElementById('app')!.replaceChildren(root);
  return root;
}
const rowBtn = (root: HTMLElement, text: string) => [...root.querySelectorAll<HTMLButtonElement>('.account-email .account-row button')].find((b) => b.textContent === text)!;
const btn = (root: HTMLElement, text: string) => [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text))!;

describe('계정 화면', () => {
  it('처음엔 게스트·구글·이메일·나중에, 게스트로 시작 → 닉네임 정하기 → 게스트 연결 칸', async () => {
    const { openAccount } = await import('./account-ui');
    const { getScreen } = await import('../state');
    openAccount('title');
    expect(getScreen()).toBe('account');
    let root = await screen();
    for (const txt of ['게스트로 시작', 'Google로 로그인', '이메일로 로그인', '나중에']) expect(btn(root, txt), txt).toBeTruthy();

    btn(root, '게스트로 시작').click();
    await flush(); await flush();
    expect(fake.mod.guestSignIn).toHaveBeenCalled();
    root = await screen();
    expect(root.textContent).toContain('리더보드에 쓸 닉네임');
    const nickInput = root.querySelector<HTMLInputElement>('.account-input')!;
    nickInput.value = '탑꾼'; nickInput.dispatchEvent(new Event('input'));
    btn(root, '닉네임 정하기').click();
    for (let i = 0; i < 6; i++) await flush(); // 미리 확인 → 정하기
    expect(getScreen()).toBe('title'); // 정하면 바로 원래 화면으로
    root = await screen();
    expect(root.querySelector('.account-nick')?.textContent).toBe('탑꾼');
    expect(root.querySelector('.account-kind')?.textContent).toBe('게스트');
    expect(btn(root, 'Google 계정에 잇기')).toBeTruthy();
    expect(root.textContent).toContain('되찾을 수 없습니다');

    // 구글에 이으면 같은 uid — 닉네임이 그대로
    btn(root, 'Google 계정에 잇기').click();
    await flush(); await flush();
    root = await screen();
    expect(root.querySelector('.account-nick')?.textContent).toBe('탑꾼');
    expect(root.querySelector('.account-kind')?.textContent).toContain('Google');
    expect(btn(root, 'Google 계정에 잇기')).toBeUndefined();
  });

  it('이미 쓰는 닉네임이면 누르기 전에 알리고, 정하기를 보내지 않는다', async () => {
    server.nick.set('someone', '용사');
    fake.state.user = { uid: 'g2', isAnonymous: true, kind: 'anonymous' };
    const { refreshAccount } = await import('../account');
    await refreshAccount();
    const root = await screen();
    const nickInput = root.querySelector<HTMLInputElement>('.account-input')!;
    nickInput.value = '용사'; nickInput.dispatchEvent(new Event('input'));
    btn(root, '닉네임 정하기').click();
    for (let i = 0; i < 6; i++) await flush();
    const after = await screen();
    expect(after.querySelector('.account-nick-status')?.textContent).toContain('이미 쓰는 사람이');
    expect(btn(after, '닉네임 정하기').disabled).toBe(true);
    const posts = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((c) => c[0] === '/api/profile' && c[1]?.method === 'POST');
    expect(posts).toHaveLength(0);
  });

  // 2026-12-03: 정하기를 눌러야만 겹치는지 알 수 있었다
  it('닉네임을 저장하지 못하면 그때만 나가는 버튼이 생기고, 뒤로 가기도 풀린다', async () => {
    fake.state.user = { uid: 'g5', isAnonymous: true, kind: 'anonymous' };
    const { refreshAccount, accountSeen } = await import('../account');
    const { openAccount } = await import('./account-ui');
    const { getScreen } = await import('../state');
    const { handleBack } = await import('./back-nav');
    await refreshAccount();
    const normal = fetch as unknown as (u: string, i?: RequestInit) => Promise<Response>;
    // 정하기(쓰기)만 실패 = KV 하루 쓰기를 다 쓴 날 / 확인부터 실패 = 연결이 끊김 / 서버에는 이미 닉네임이 있음
    const html = () => new Response('<!doctype html>1101', { status: 500 });
    const broken: Record<string, (u: string, i?: RequestInit) => Promise<Response>> = {
      쓰기: async (u, i) => (u === '/api/profile' && i?.method === 'POST' ? html() : normal(u, i)),
      연결: async (u, i) => { if (u.startsWith('/api/profile')) throw new TypeError('Failed to fetch'); return normal(u, i); },
      이미: async (u, i) => (u === '/api/profile/check' ? new Response('{"error":"already_set"}') : normal(u, i)),
    };
    const claim = async (name: string) => {
      const root = await screen();
      const input = root.querySelector<HTMLInputElement>('.account-input')!;
      input.value = name; input.dispatchEvent(new Event('input'));
      btn(root, '닉네임 정하기').click();
      for (let i = 0; i < 8; i++) await flush();
      return screen();
    };
    for (const [why, f] of Object.entries(broken)) {
      localStorage.removeItem('dod_account_seen');
      openAccount('title');
      expect((await screen()).querySelector('.account-back'), why).toBeNull();
      vi.stubGlobal('fetch', f);
      const after = await claim('탑꾼');
      expect(btn(after, '나중에 정하고 계속하기'), why).toBeTruthy();
      expect(after.querySelectorAll('.account-msg'), why).toHaveLength(1);
      expect(btn(after, '닉네임 정하기').disabled, why).toBe(false); // 다시 눌러 볼 수 있다
      if (why === '쓰기') btn(after, '나중에 정하고 계속하기').click(); else handleBack();
      expect(getScreen(), why).toBe('title');
      expect(accountSeen(), why).toBe(true);
      vi.stubGlobal('fetch', normal);
    }
    // 다른 이름을 고르면 되는 경우에는 나가는 버튼이 없다. 다시 되면 그대로 정해진다
    server.nick.set('someone', '용사');
    openAccount('title');
    expect((await claim('용사')).querySelector('.account-back')).toBeNull();
    await claim('탑꾼');
    expect(server.nick.get('g5')).toBe('탑꾼');
  });

  it('적는 동안 잠깐 뒤에 쓸 수 있는지 보여 준다', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      server.nick.set('someone', '용사');
      fake.state.user = { uid: 'g4', isAnonymous: true, kind: 'anonymous' };
      const { refreshAccount } = await import('../account');
      await refreshAccount();
      const root = await screen();
      const input = root.querySelector<HTMLInputElement>('.account-input')!;
      const status = () => root.querySelector('.account-nick-status')!;
      const type = async (v: string) => {
        input.value = v; input.dispatchEvent(new Event('input'));
        await vi.advanceTimersByTimeAsync(500);
      };
      await type('용사');
      expect(status().textContent).toContain('이미 쓰는 사람이');
      expect(status().classList.contains('bad')).toBe(true);
      expect(btn(root, '닉네임 정하기').disabled).toBe(true);
      await type('씨발놈');
      expect(status().textContent).toContain('쓸 수 없는 낱말');
      await type('새용사');
      expect(status().textContent).toContain('쓸 수 있는');
      expect(btn(root, '닉네임 정하기').disabled).toBe(false);
      // 빠르게 고쳐 적으면 마지막 이름만 묻는다
      const before = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.length;
      input.value = '가'; input.dispatchEvent(new Event('input'));
      input.value = '가나'; input.dispatchEvent(new Event('input'));
      await vi.advanceTimersByTimeAsync(500);
      const asked = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.slice(before).map((c) => JSON.parse(String(c[1].body)).nickname);
      expect(asked).toEqual(['가나']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('가입·잇기는 비밀번호가 8자보다 짧으면 보내지 않는다. 로그인은 막지 않는다(예전 6자 계정)', async () => {
    const { openAccount, PASSWORD_MIN } = await import('./account-ui');
    expect(PASSWORD_MIN).toBe(8);
    openAccount('title');
    let root = await screen();
    btn(root, '이메일로 로그인').click();
    root = await screen();
    const [email, pw] = root.querySelectorAll<HTMLInputElement>('.account-email .account-input');
    expect(pw.placeholder).toContain('8');
    email.value = 'a@b.c'; email.dispatchEvent(new Event('input'));
    pw.value = '1234567';
    rowBtn(root, '가입').click();
    for (let i = 0; i < 6; i++) await flush();
    expect(fake.mod.emailSignUp).not.toHaveBeenCalled();
    root = await screen();
    expect(root.querySelector('.account-msg')?.textContent).toContain('8자 이상');
    // 다시 그려도 적던 이메일은 남는다
    expect(root.querySelector<HTMLInputElement>('.account-email .account-input')!.value).toBe('a@b.c');
    root.querySelectorAll<HTMLInputElement>('.account-email .account-input')[1].value = '1234567';
    rowBtn(root, '로그인').click();
    for (let i = 0; i < 6; i++) await flush();
    expect(fake.mod.emailSignIn).toHaveBeenCalledWith('a@b.c', '1234567');
    root = await screen();
    root.querySelectorAll<HTMLInputElement>('.account-email .account-input')[1].value = '12345678';
    rowBtn(root, '가입').click();
    for (let i = 0; i < 6; i++) await flush();
    expect(fake.mod.emailSignUp).toHaveBeenCalledWith('a@b.c', '12345678');
  });

  it('구글 계정이 이미 다른 계정이면 그 계정으로 들어갈지 묻는다', async () => {
    fake.state.user = { uid: 'g3', isAnonymous: true, kind: 'anonymous' };
    server.nick.set('g3', '손님');
    const { refreshAccount } = await import('../account');
    await refreshAccount();
    fake.mod.googleSignInOrLink.mockImplementationOnce(async () => { throw new fake.AccountInUseError({ c: 1 }); });
    let root = await screen();
    btn(root, 'Google 계정에 잇기').click();
    for (let i = 0; i < 6; i++) await flush();
    root = await screen();
    expect(root.querySelector('.account-msg')?.textContent).toContain('이미 다른 계정에 연결');
    btn(root, '그 계정으로 들어가기').click();
    for (let i = 0; i < 6; i++) await flush();
    expect(fake.mod.signInWithExisting).toHaveBeenCalledWith({ c: 1 });
  });

  it('콘솔에서 안 켠 로그인 방식이면 알아듣게 말한다', async () => {
    const { authErrorText } = await import('./account-ui');
    expect(authErrorText({ code: 'auth/operation-not-allowed' })).toContain('열려 있지 않습니다');
    expect(authErrorText({ code: 'auth/popup-closed-by-user' })).toBe('');
    // 콘솔 비밀번호 정책(8자)에 걸렸을 때
    expect(authErrorText({ code: 'auth/password-does-not-meet-requirements' })).toContain('8자 이상');
  });
});

describe('리더보드 등록 (계정 닉네임)', () => {
  it('로그인 전에는 "로그인하고 등록", 닉네임이 있으면 토큰을 붙여 보내고 닉네임 칸은 없다', async () => {
    const state = await import('../state');
    const tower = await import('../tower');
    const { renderEndlessResult } = await import('./endless-ui');
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, perCharacter: { gunner: { bestAscension: 3 } } }));
    state.startNewRun(5, 3, 'gunner'); state.getRun().chapter = 3; state.getRun().winRecorded = true;
    const d = tower.saveRunDeck(state.getRun(), 0);
    state.startTowerRun(d, 1, 3); state.getRun().endless!.wave = 12; state.setScreen('endless_result');
    let root = renderEndlessResult();
    expect(btn(root, '로그인하고 등록')).toBeTruthy();
    expect(root.querySelector('input')).toBeNull();

    fake.state.user = { uid: 'u9', isAnonymous: true, kind: 'anonymous' };
    server.nick.set('u9', '등반가');
    await (await import('../account')).refreshAccount();
    root = renderEndlessResult();
    document.getElementById('app')!.replaceChildren(root);
    expect(root.querySelector('.lb-submit-nick')?.textContent).toBe('등반가');
    btn(root, '점수 등록').click();
    await flush(); await flush();
    const call = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.find((c) => c[0] === '/api/leaderboard/submit')!;
    expect(new Headers(call[1].headers).get('Authorization')).toBe('Bearer tok-u9');
    expect(JSON.parse(call[1].body)).toMatchObject({ board: 'tower', level: 1, wave: 12 });
    expect(JSON.parse(call[1].body).nickname).toBeUndefined();
    expect(root.textContent).toContain('#3');
  });
});

describe('계정 삭제', () => {
  it('다시 로그인 확인 → 클라우드 세이브 → 로그인 계정 → 서버, 끝나면 로그인 전 화면', async () => {
    fake.state.user = { uid: 'd1', isAnonymous: false, email: 'a@b.c', kind: 'password' };
    server.nick.set('d1', '지울이');
    const { refreshAccount } = await import('../account');
    await refreshAccount();
    const { openAccount } = await import('./account-ui');
    openAccount('title', { deleteOpen: true });
    let root = await screen();
    expect(root.textContent).toContain('영구히 삭제');
    root.querySelector<HTMLInputElement>('.account-delete input[type="password"]')!.value = 'pw123456';
    btn(root, '계정 영구 삭제').click();
    await flush(); await flush(); await flush();
    expect(fake.mod.reauthForDelete).toHaveBeenCalledWith('pw123456');
    expect(fake.mod.deleteCloudSave).toHaveBeenCalled();
    expect(fake.mod.deleteFirebaseUser).toHaveBeenCalled();
    expect(server.nick.has('d1')).toBe(false);
    root = await screen();
    expect(root.querySelector('.account-msg')?.textContent).toContain('삭제했습니다');
    expect(btn(root, '게스트로 시작')).toBeTruthy();
  });

  it('로그인 안 한 채 삭제 주소로 오면 먼저 로그인하라고 알린다', async () => {
    const { openAccount } = await import('./account-ui');
    openAccount('title', { deleteOpen: true });
    expect((await screen()).textContent).toContain('먼저 그 계정으로 로그인');
  });
});

// 2026-12-03: 이미 정해진 나쁜 닉네임을 지울 방법이 없었다
describe('닉네임 관리 (관리자 계정에만)', () => {
  it('다른 계정·게스트에는 칸이 없다', async () => {
    fake.state.user = { uid: ADMIN, isAnonymous: true, kind: 'anonymous' };
    server.nick.set(ADMIN, '손님');
    const { refreshAccount } = await import('../account');
    await refreshAccount();
    expect(btn(await screen(), '닉네임 관리')).toBeUndefined();
    fake.state.user = { uid: 'x', isAnonymous: false, email: 'a@b.c', kind: 'google.com' };
    server.nick.set('x', '일반인');
    await refreshAccount();
    expect(btn(await screen(), '닉네임 관리')).toBeUndefined();
  });

  it('관리자: 목록에서 걸리는 이름을 보고 지운다', async () => {
    fake.state.user = { uid: ADMIN, isAnonymous: false, email: 'a@b.c', kind: 'google.com' };
    server.nick.set(ADMIN, '운영');
    server.nick.set('u2', '운영자김씨');
    const { refreshAccount } = await import('../account');
    await refreshAccount();
    btn(await screen(), '닉네임 관리').click();
    for (let i = 0; i < 4; i++) await flush();
    let root = await screen();
    const rows = [...root.querySelectorAll('.admin-nick-row')];
    expect(rows.map((r) => r.querySelector('b')?.textContent)).toEqual(['운영', '운영자김씨']);
    const bad = rows.find((r) => r.classList.contains('flagged'))!;
    expect(bad.textContent).toContain('예약어');
    [...bad.querySelectorAll('button')].find((b) => b.textContent === '지우기')!.click();
    for (let i = 0; i < 6; i++) await flush();
    root = await screen();
    expect(root.textContent).toContain('"운영자김씨"을(를) 지웠습니다');
    expect([...root.querySelectorAll('.admin-nick-row b')].map((b) => b.textContent)).toEqual(['운영']);
    btn(root, '닉네임 관리 닫기').click();
  });
});

