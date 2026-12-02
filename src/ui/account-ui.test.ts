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

const server = { nick: new Map<string, string>() };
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
    root.querySelector<HTMLInputElement>('.account-input')!.value = '탑꾼';
    btn(root, '닉네임 정하기').click();
    await flush(); await flush();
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

  it('이미 쓰는 닉네임이면 알린다', async () => {
    server.nick.set('someone', '용사');
    fake.state.user = { uid: 'g2', isAnonymous: true, kind: 'anonymous' };
    const { refreshAccount } = await import('../account');
    await refreshAccount();
    const root = await screen();
    root.querySelector<HTMLInputElement>('.account-input')!.value = '용사';
    btn(root, '닉네임 정하기').click();
    await flush(); await flush();
    expect((await screen()).querySelector('.account-msg')?.textContent).toContain('이미 쓰는 사람이');
  });

  it('구글 계정이 이미 다른 계정이면 그 계정으로 들어갈지 묻는다', async () => {
    fake.state.user = { uid: 'g3', isAnonymous: true, kind: 'anonymous' };
    server.nick.set('g3', '손님');
    const { refreshAccount } = await import('../account');
    await refreshAccount();
    fake.mod.googleSignInOrLink.mockImplementationOnce(async () => { throw new fake.AccountInUseError({ c: 1 }); });
    let root = await screen();
    btn(root, 'Google 계정에 잇기').click();
    await flush(); await flush();
    root = await screen();
    expect(root.querySelector('.account-msg')?.textContent).toContain('이미 다른 계정에 연결');
    btn(root, '그 계정으로 들어가기').click();
    await flush(); await flush();
    expect(fake.mod.signInWithExisting).toHaveBeenCalledWith({ c: 1 });
  });

  it('콘솔에서 안 켠 로그인 방식이면 알아듣게 말한다', async () => {
    const { authErrorText } = await import('./account-ui');
    expect(authErrorText({ code: 'auth/operation-not-allowed' })).toContain('열려 있지 않습니다');
    expect(authErrorText({ code: 'auth/popup-closed-by-user' })).toBe('');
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

