// 닉네임 관리 (2026-12-03) — 이미 정해진 나쁜 닉네임을 운영자가 지운다.
//
// 닉네임 거르기(nickname-words.ts)는 앞으로 정할 이름에만 걸린다. 목록에 없던 말로 정했거나
// 목록을 넓힌 뒤에 남은 이름은 여기서 지운다. 화면은 계정 화면의 "닉네임 관리"(관리자 계정에만 보인다).
//
// 관리자는 Firebase 로그인 uid로 가린다 — 새 비밀 토큰 없이, 서버가 이미 검증하는 로그인 토큰을 쓴다.
// uid는 비밀이 아니다. 토큰 서명이 맞아야 그 uid로 인정된다(auth.ts).
// 관리자를 바꾸면 src/account.ts의 ADMIN_UIDS도 같이 바꾼다(유닛 테스트가 둘을 맞춰 본다).
import { getProfile, nicknameKey, renameBoardEntries, BLOCKED_NICK, type Profile } from './profile';
import { nicknameWordError } from './nickname-words';

export const ADMIN_UIDS: readonly string[] = [
  'WsThF2tS1dfjv6LLMl7L5veKfmE3', // 운영자 구글 계정 (Firebase 콘솔 Authentication → 사용자)
];

/** 닉네임을 지운 기록의 리더보드 이름. 새 닉네임을 정하면 그 이름으로 바뀐다(claimNickname). */
export const RESET_NAME = '—';

export function isAdmin(user: { uid: string; provider: string } | null): boolean {
  // 게스트(익명)는 기기를 잃으면 되찾을 수 없으니 관리자로 받지 않는다
  return !!user && user.provider !== 'anonymous' && ADMIN_UIDS.includes(user.uid);
}

interface ListKv {
  get(key: string): Promise<string | null>;
  list(opts: { prefix: string; cursor?: string }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
}

export interface AdminProfile extends Profile { uid: string; flag: 'reserved' | 'banned' | null }

/** 모든 닉네임. 지금 기준으로 걸리는 이름(flag)이 앞, 그다음 최근 것부터. */
export async function listProfiles(kv: ListKv): Promise<AdminProfile[]> {
  const out: AdminProfile[] = [];
  let cursor: string | undefined;
  do {
    const page = await kv.list({ prefix: 'profile:', cursor });
    for (const { name } of page.keys) {
      const raw = await kv.get(name);
      if (!raw) continue;
      const p = JSON.parse(raw) as Profile;
      out.push({ ...p, uid: name.slice('profile:'.length), flag: nicknameWordError(p.nickname) });
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return out.sort((a, b) => Number(!!b.flag) - Number(!!a.flag) || b.createdAt - a.createdAt);
}

interface Kv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

/**
 * 그 계정의 닉네임을 지운다. 그 사람은 다음에 계정 화면에서 새 닉네임을 정한다(정할 때까지 리더보드 등록 불가).
 * 리더보드 기록은 남기고 이름만 RESET_NAME으로 가린다. block이면 그 이름을 아무도 다시 못 쓰게 막는다.
 */
export async function resetNickname(kv: Kv, uid: string, boards: readonly string[], opts: { block?: boolean } = {}):
  Promise<{ nickname: string; renamed: number } | { error: 'not_found' }> {
  const profile = await getProfile(kv, uid);
  if (!profile) return { error: 'not_found' };
  const key = `nick:${nicknameKey(profile.nickname)}`;
  if (opts.block) await kv.put(key, BLOCKED_NICK);
  else if ((await kv.get(key)) === uid) await kv.delete(key);
  await kv.delete(`profile:${uid}`);
  const renamed = await renameBoardEntries(kv, uid, boards, RESET_NAME);
  return { nickname: profile.nickname, renamed };
}
