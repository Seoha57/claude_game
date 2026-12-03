// 백업·동기화 화면 (2026-12-03 정리) — 로그인은 계정 화면으로 모았다.
// 예전엔 이 화면에 따로 구글 로그인·로그아웃이 있어서 게스트·이메일 계정도 "Google 로그인"으로 보였고,
// 로그아웃은 게스트 경고 없이 나가며 제목 화면의 계정 표시를 남겼다.
import { describe, it, expect, beforeEach, vi } from 'vitest';

const fake = vi.hoisted(() => ({ user: null as null | { uid: string; isAnonymous: boolean } }));
vi.mock('../sync/firebase', () => ({
  isFirebaseConfigured: () => true,
  isFirebaseLinked: () => !!fake.user,
  getFirebaseUser: () => fake.user,
  waitForAuth: async () => {},
  googleSignIn: vi.fn(), googleSignOut: vi.fn(),
}));

const btn = (root: HTMLElement, text: string) => [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text));

beforeEach(() => {
  localStorage.clear();
  fake.user = null;
});

async function render() {
  const { renderSync } = await import('./sync-ui');
  return renderSync();
}

describe('백업·동기화 화면', () => {
  it('로그인 안 함: 로그인은 계정 화면으로, 이 화면엔 구글 로그인 버튼이 없다. 백업은 늘 있다', async () => {
    const root = await render();
    expect(btn(root, 'Google')).toBeUndefined();
    expect(btn(root, '코드로 새 동기화')).toBeUndefined();
    expect(btn(root, '백업 내보내기')).toBeTruthy();
    btn(root, '로그인 / 가입')!.click();
    const { getScreen } = await import('../state');
    expect(getScreen()).toBe('account');
  });

  it('예전 코드 동기화는 접혀 있다가 펼치면 코드 입력·복구 키', async () => {
    let root = await render();
    expect(btn(root, '코드 입력해서 연결')).toBeUndefined();
    btn(root, '예전 코드 동기화')!.click();
    root = await render();
    expect(btn(root, '코드 입력해서 연결')).toBeTruthy();
    expect(btn(root, '복구 키로 복원')).toBeTruthy();
    btn(root, '예전 코드 동기화 닫기')!.click();
  });

  it('게스트로 로그인: "Google 로그인"이 아니라 계정 동기화로 보이고, 로그아웃은 계정 화면에서만', async () => {
    fake.user = { uid: 'g1', isAnonymous: true };
    localStorage.setItem('dod_account', JSON.stringify({ uid: 'g1', kind: 'anonymous', nickname: '손님' }));
    const root = await render();
    expect(root.textContent).toContain('계정으로 자동 동기화 중');
    expect(root.querySelector('.sync-account-line')?.textContent).toBe('손님 · 게스트');
    expect(root.textContent).not.toContain('Google');
    expect(btn(root, '로그아웃')).toBeUndefined();
    expect(btn(root, '지금 받기')).toBeTruthy();
    expect(btn(root, '백업 내보내기')).toBeTruthy();
    btn(root, '계정 관리')!.click();
    const { getScreen } = await import('../state');
    expect(getScreen()).toBe('account');
  });

  it('예전 코드 동기화를 켜 둔 기기(로그인 안 함)는 그 화면이 그대로 나온다', async () => {
    localStorage.setItem('dod_sync_creds', JSON.stringify({ userId: 'u', secret: 's' }));
    const root = await render();
    expect(root.textContent).toContain('코드 동기화 켜짐');
  });
});
