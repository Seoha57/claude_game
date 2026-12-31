// 계정 (2026-12-02) — 게스트·구글·이메일 로그인과 고정 닉네임.
//
// 로그인은 Firebase Auth(src/sync/firebase.ts, 늦게 불러온다). 닉네임은 서버(functions/api/profile.ts)가
// 계정마다 한 번 정해 고정하고, 리더보드는 그 닉네임으로만 올라간다. 이 파일은 화면이 쓰는 얇은 층:
//   - 제목 화면이 Firebase를 안 불러와도 "누구로 로그인했나"를 그릴 수 있게 마지막 상태를 저장해 둔다
//   - 서버 호출에 로그인 토큰을 붙인다
// 로그인 없이도 게임은 다 된다(오프라인). 리더보드 등록에만 계정과 닉네임이 필요하다.

import { rememberSubmission, keepPending, dropPending } from './lb-mine';

export type AccountKind = 'anonymous' | 'google.com' | 'password' | 'unknown';

export interface AccountInfo {
  uid: string;
  kind: AccountKind;
  email?: string;
  nickname?: string | null;
}

export const CACHE_KEY = 'dod_account';
/** 처음 실행 때 계정 화면을 한 번 보여 줬다 */
export const ACCOUNT_SEEN_KEY = 'dod_account_seen';

type Fb = typeof import('./sync/firebase');
let fbMod: Fb | null = null;
export async function fb(): Promise<Fb> {
  return fbMod ??= await import('./sync/firebase');
}

export function cachedAccount(): AccountInfo | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) as AccountInfo : null;
  } catch {
    return null;
  }
}

function writeCache(info: AccountInfo | null): void {
  // 바뀌었을 때만 알린다 — 제목 화면이 이 신호에 다시 그려져서, 같은 값을 다시 쓸 때마다 알리면 시작 직후
  // 열어 둔 메뉴(☰)가 닫혔다 (2026-12-02 e2e "설정에서 언어를 바꿔도").
  const before = JSON.stringify(cachedAccount());
  try {
    if (info) localStorage.setItem(CACHE_KEY, JSON.stringify(info));
    else localStorage.removeItem(CACHE_KEY);
  } catch { /* ignore */ }
  if (JSON.stringify(info) !== before) window.dispatchEvent(new CustomEvent('dod:account-changed'));
}

export function accountSeen(): boolean {
  try { return !!localStorage.getItem(ACCOUNT_SEEN_KEY); } catch { return true; }
}
export function markAccountSeen(): void {
  try { localStorage.setItem(ACCOUNT_SEEN_KEY, '1'); } catch { /* ignore */ }
}

/** 지금 Firebase 로그인 상태를 읽어 캐시를 맞춘다. 닉네임은 서버에서 다시 받는다(실패하면 예전 값). */
export async function refreshAccount(): Promise<AccountInfo | null> {
  const mod = await fb();
  await mod.waitForAuth();
  const user = mod.getFirebaseUser();
  if (!user) { writeCache(null); return null; }
  const prev = cachedAccount();
  const info: AccountInfo = {
    uid: user.uid,
    kind: (mod.accountProvider(user) ?? 'unknown') as AccountKind,
    ...(user.email ? { email: user.email } : {}),
    nickname: prev?.uid === user.uid ? prev.nickname ?? null : null,
  };
  try {
    const res = await authedFetch('/api/profile');
    if (res.ok) info.nickname = ((await res.json()) as { nickname: string | null }).nickname;
  } catch { /* 오프라인 — 예전 값 */ }
  writeCache(info);
  return info;
}

/** 로그인 토큰을 붙여 부른다 */
export async function authedFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await (await fb()).idToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return fetch(url, { ...init, headers });
}

export type NicknameError = 'length' | 'chars' | 'reserved' | 'banned' | 'taken' | 'already_set' | 'unauthorized' | 'network';

/** 정하기 전에 쓸 수 있는 닉네임인지 서버에 묻는다 (2026-12-03). 아무것도 쓰지 않는다. */
export async function checkNicknameAvailable(nickname: string): Promise<{ ok: true } | { error: NicknameError }> {
  try {
    const res = await authedFetch('/api/profile/check', { method: 'POST', body: JSON.stringify({ nickname }) });
    const body = await res.json() as { ok?: boolean; error?: NicknameError };
    if (res.ok && body.ok) return { ok: true };
    return { error: body.error ?? 'network' };
  } catch {
    return { error: 'network' };
  }
}

/** 닉네임을 정한다 (한 번만, 고정) */
export async function claimNickname(nickname: string): Promise<{ nickname: string } | { error: NicknameError }> {
  try {
    const res = await authedFetch('/api/profile', { method: 'POST', body: JSON.stringify({ nickname }) });
    const body = await res.json() as { nickname?: string; error?: NicknameError };
    if (!res.ok || !body.nickname) return { error: body.error ?? 'network' };
    const cur = cachedAccount();
    if (cur) writeCache({ ...cur, nickname: body.nickname });
    return { nickname: body.nickname };
  } catch {
    return { error: 'network' };
  }
}

/**
 * 계정 삭제 — 로그인 확인 → 클라우드 세이브 → 로그인 계정 → 서버(닉네임·프로필·리더보드 기록).
 * 서버 호출은 로그인 계정을 지운 뒤라 미리 받아 둔 토큰으로 한다(서명만 보므로 한 시간은 유효하다).
 * 이 기기의 진행(로컬 저장)은 남긴다 — 계정이 아니라 기기 데이터다.
 */
export async function deleteAccount(password?: string): Promise<{ ok: true } | { error: unknown }> {
  const mod = await fb();
  try {
    await mod.reauthForDelete(password);
    const token = await mod.idToken();
    const { cancelPendingPush } = await import('./sync/sync');
    cancelPendingPush();
    await mod.deleteCloudSave();
    await mod.deleteFirebaseUser();
    if (token) {
      const res = await fetch('/api/profile', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`server ${res.status}`);
    }
    writeCache(null);
    return { ok: true };
  } catch (e) {
    return { error: e };
  }
}

export async function signOutAccount(): Promise<void> {
  await (await fb()).googleSignOut();
  writeCache(null);
}

/**
 * 리더보드 등록 — 닉네임은 서버가 계정에서 붙인다.
 * 서버가 붐비거나(5xx·429, KV 한도를 넘으면 JSON이 아닌 오류 화면이 온다) 연결이 끊겨 못 올렸으면 기록을 기기에 두고
 * kept: true를 준다. 리더보드를 열 때 다시 올린다(lb-mine.ts).
 */
export async function submitLeaderboard(body: Record<string, unknown>): Promise<{ rank?: number; nickname?: string } | { error: string; kept?: boolean }> {
  const uid = cachedAccount()?.uid;
  const failed = (error: string) => ({ error, kept: !!uid && keepPending(uid, body) });
  try {
    const res = await authedFetch('/api/leaderboard/submit', { method: 'POST', body: JSON.stringify(body) });
    const data = await res.json() as { rank?: number; nickname?: string; improved?: boolean; error?: string };
    if (!res.ok) {
      const error = data.error ?? `http ${res.status}`;
      if (res.status >= 500 || res.status === 429) return failed(error);
      if (uid && res.status === 400) dropPending(uid, body); // 서버가 받지 않는 값 — 다시 올려도 같다
      return { error };
    }
    if (uid) { rememberSubmission(uid, body, data.improved !== false); dropPending(uid, body); }
    return data;
  } catch {
    return failed('network');
  }
}

// ── 닉네임 관리 (2026-12-03, 서버 functions/_lib/admin.ts) ──
/** 관리자 계정 uid. 서버 functions/_lib/admin.ts의 ADMIN_UIDS와 같아야 한다(유닛 테스트가 본다). 화면에 칸을 보일지만 정한다 — 막는 건 서버다. */
export const ADMIN_UIDS: readonly string[] = ['WsThF2tS1dfjv6LLMl7L5veKfmE3'];

export function isAdminAccount(acc: AccountInfo | null): boolean {
  return !!acc && acc.kind !== 'anonymous' && ADMIN_UIDS.includes(acc.uid);
}

export interface AdminProfile { uid: string; nickname: string; createdAt: number; flag: 'reserved' | 'banned' | null }

export async function adminListNicknames(): Promise<AdminProfile[] | { error: string }> {
  try {
    const res = await authedFetch('/api/admin/nicknames');
    const body = await res.json() as { profiles?: AdminProfile[]; error?: string };
    return res.ok && body.profiles ? body.profiles : { error: body.error ?? 'network' };
  } catch {
    return { error: 'network' };
  }
}

/** 오류 기록 (functions/_lib/errors.ts ErrorDay와 같은 모양) */
export interface AdminErrorGroup { fp: string; message: string; stack: string; count: number; first: number; last: number;
  samples: { screen: string; run: string | null; lang: string; build: string; device: string; viewport: string; native: boolean; at: number }[] }
export interface AdminErrorDay { date: string; total: number; groups: AdminErrorGroup[] }

export async function adminListErrors(days = 7): Promise<AdminErrorDay[] | { error: string }> {
  try {
    const res = await authedFetch(`/api/admin/errors?days=${days}`);
    const body = await res.json() as { days?: AdminErrorDay[]; error?: string };
    return res.ok && body.days ? body.days : { error: body.error ?? 'network' };
  } catch {
    return { error: 'network' };
  }
}

export interface AdminFeedback { id: string; at: number; message: string; info: string; lang: string; native: boolean; dev: boolean }

/** 의견함 (functions/api/admin/feedback.ts) — 새것부터 */
export async function adminListFeedback(days = 30): Promise<AdminFeedback[] | { error: string }> {
  try {
    const res = await authedFetch(`/api/admin/feedback?days=${days}`);
    const body = await res.json() as { items?: AdminFeedback[]; error?: string };
    return res.ok && body.items ? body.items : { error: body.error ?? 'network' };
  } catch {
    return { error: 'network' };
  }
}

/** 처음 온 사람 (functions/_lib/funnel.ts FunnelDay와 같은 모양) — 단계 순서는 src/funnel.ts FUNNEL_STEPS */
export interface AdminFunnelDay { date: string; web: number[]; app: number[] }

export async function adminFunnel(days = 30): Promise<AdminFunnelDay[] | { error: string }> {
  try {
    const res = await authedFetch(`/api/admin/funnel?days=${days}`);
    const body = await res.json() as { days?: AdminFunnelDay[]; error?: string };
    return res.ok && body.days ? body.days : { error: body.error ?? 'network' };
  } catch {
    return { error: 'network' };
  }
}

export async function adminResetNickname(uid: string, block: boolean): Promise<{ nickname: string; renamed: number } | { error: string }> {
  try {
    const res = await authedFetch('/api/admin/nicknames', { method: 'POST', body: JSON.stringify({ uid, block }) });
    const body = await res.json() as { nickname?: string; renamed?: number; error?: string };
    return res.ok && body.nickname ? { nickname: body.nickname, renamed: body.renamed ?? 0 } : { error: body.error ?? 'network' };
  } catch {
    return { error: 'network' };
  }
}
