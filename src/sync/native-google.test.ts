// 앱 구글 로그인: 새 방식(Credential Manager)이 실패하면 예전 방식으로 한 번 더 (2026-12-07 "[16] Account reauth failed")
import { describe, it, expect, vi, beforeEach } from 'vitest';

const signInWithGoogle = vi.fn();
const report = vi.fn();
vi.mock('@capacitor-firebase/authentication', () => ({ FirebaseAuthentication: { signInWithGoogle } }));
vi.mock('../error-report', () => ({ report }));

const { nativeGoogleCredential } = await import('./firebase');

beforeEach(() => { signInWithGoogle.mockReset(); report.mockReset(); });

describe('앱 구글 로그인', () => {
  it('새 방식이 되면 그대로 쓴다', async () => {
    signInWithGoogle.mockResolvedValueOnce({ credential: { idToken: 'tok' } });
    const cred = await nativeGoogleCredential();
    expect(cred.providerId).toBe('google.com');
    expect(signInWithGoogle).toHaveBeenCalledTimes(1);
    expect(report).not.toHaveBeenCalled();
  });

  it('새 방식이 [16]으로 실패하면 기록하고 예전 방식으로 다시', async () => {
    signInWithGoogle
      .mockRejectedValueOnce(new Error('[16] Account reauth failed.'))
      .mockResolvedValueOnce({ credential: { idToken: 'tok' } });
    const cred = await nativeGoogleCredential();
    expect(cred.providerId).toBe('google.com');
    expect(signInWithGoogle).toHaveBeenLastCalledWith({ skipNativeAuth: true, useCredentialManager: false });
    expect(report.mock.calls[0][0]).toContain('[16] Account reauth failed');
  });

  it('사용자가 닫은 건 다시 열지 않고 조용히 끝낸다', async () => {
    signInWithGoogle.mockRejectedValueOnce(new Error('activity is cancelled by the user.'));
    await expect(nativeGoogleCredential()).rejects.toMatchObject({ code: 'auth/popup-closed-by-user' });
    expect(signInWithGoogle).toHaveBeenCalledTimes(1);
    expect(report).not.toHaveBeenCalled();
  });

  it('예전 방식도 실패하면 그 오류도 기록하고, 닫은 거면(12501) 조용히', async () => {
    signInWithGoogle.mockRejectedValueOnce(new Error('[16] Account reauth failed.')).mockRejectedValueOnce(new Error('10: '));
    await expect(nativeGoogleCredential()).rejects.toThrow('10: ');
    expect(report).toHaveBeenCalledTimes(2);

    signInWithGoogle.mockRejectedValueOnce(new Error('[16] Account reauth failed.')).mockRejectedValueOnce(new Error('12501: '));
    await expect(nativeGoogleCredential()).rejects.toMatchObject({ code: 'auth/popup-closed-by-user' });
  });
});
