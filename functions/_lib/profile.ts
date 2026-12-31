// 계정 닉네임 (2026-12-02) — 계정(Firebase uid)마다 한 번 정하면 고정. 겹치지 않는다(대소문자 무시).
// 리더보드는 이 닉네임만 쓴다. 예전처럼 등록할 때마다 아무 이름이나 적는 일은 없다.
//
// KV 키:
//   profile:<uid>   → { nickname, createdAt }
//   nick:<정규화>   → uid        (정규화 = NFC + 소문자)
// KV는 트랜잭션이 없어서, 두 사람이 같은 이름을 거의 동시에 잡으면 쓰고 나서 다시 읽어 확인한다.

import { nicknameWordError } from './nickname-words';
import { isDailyKey, DAILY_TTL_SECONDS } from './daily-board';

export const NICK_MIN = 2;
export const NICK_MAX = 12;
// 한글 완성형·영문·숫자·밑줄. 띄어쓰기와 기호는 받지 않는다(리더보드에서 헷갈리는 이름을 막으려고).
const NICK_RE = /^[0-9A-Za-z가-힣_]+$/;

export interface Profile { nickname: string; createdAt: number }

/** nick:<이름>에 이 값이 있으면 운영자가 막은 이름이다 — 아무도 못 쓴다 (admin.ts resetNickname) */
export const BLOCKED_NICK = '!blocked';

interface Kv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export type NickError = 'length' | 'chars' | 'reserved' | 'banned' | 'taken' | 'already_set';

export function nicknameKey(nickname: string): string {
  return nickname.normalize('NFC').toLowerCase();
}

export function checkNickname(raw: unknown): { nickname: string } | { error: NickError } {
  const nickname = String(raw ?? '').normalize('NFC').trim();
  const len = [...nickname].length;
  if (len < NICK_MIN || len > NICK_MAX) return { error: 'length' };
  if (!NICK_RE.test(nickname)) return { error: 'chars' };
  // 예약어·욕설은 nickname-words.ts (2026-12-03: 정확히 같은 이름만 막던 것을 "들어 있으면"으로 넓혔다)
  const word = nicknameWordError(nickname);
  if (word) return { error: word };
  return { nickname };
}

/**
 * 정하기 전에 미리 본다 (2026-12-03). 쓸 수 있으면 { ok: true }.
 * 확인과 정하기 사이에 다른 사람이 잡을 수 있으니, 정할 때(claimNickname) 다시 본다.
 */
export async function previewNickname(kv: Kv, uid: string, raw: unknown): Promise<{ ok: true; nickname: string } | { error: NickError }> {
  const checked = checkNickname(raw);
  if ('error' in checked) return checked;
  const existing = await getProfile(kv, uid);
  if (existing) return { error: 'already_set' };
  const owner = await kv.get(`nick:${nicknameKey(checked.nickname)}`);
  if (owner === BLOCKED_NICK) return { error: 'reserved' };
  if (owner && owner !== uid) return { error: 'taken' };
  return { ok: true, nickname: checked.nickname };
}

export async function getProfile(kv: Kv, uid: string): Promise<Profile | null> {
  const raw = await kv.get(`profile:${uid}`);
  return raw ? JSON.parse(raw) as Profile : null;
}

/**
 * 닉네임을 정한다. 이미 정했으면 바꿀 수 없다.
 * boards를 주면 그 계정의 리더보드 기록 이름도 새 닉네임으로 바꾼다 — 운영자가 닉네임을 지운 뒤
 * 새로 정하는 경우다(그동안 기록 이름은 가려져 있었다).
 */
export async function claimNickname(kv: Kv, uid: string, raw: unknown, now: number, boards: readonly string[] = []): Promise<{ profile: Profile } | { error: NickError }> {
  const checked = checkNickname(raw);
  if ('error' in checked) return checked;
  const existing = await getProfile(kv, uid);
  if (existing) return existing.nickname === checked.nickname ? { profile: existing } : { error: 'already_set' };
  const key = `nick:${nicknameKey(checked.nickname)}`;
  const owner = await kv.get(key);
  if (owner === BLOCKED_NICK) return { error: 'reserved' };
  if (owner && owner !== uid) return { error: 'taken' };
  await kv.put(key, uid);
  // 거의 동시에 같은 이름을 잡은 사람이 있으면 마지막에 쓴 쪽이 남는다 — 다시 읽어 내 것인지 본다
  if ((await kv.get(key)) !== uid) return { error: 'taken' };
  const profile: Profile = { nickname: checked.nickname, createdAt: now };
  await kv.put(`profile:${uid}`, JSON.stringify(profile));
  if (boards.length) await renameBoardEntries(kv, uid, boards, profile.nickname);
  return { profile };
}

/** 오늘의 순위는 다시 쓸 때마다 지워질 날을 함께 적어야 한다 — 안 적으면 영영 남는다 */
const ttlOf = (board: string) => (isDailyKey(board) ? { expirationTtl: DAILY_TTL_SECONDS } : undefined);

/** 리더보드에서 그 계정 기록의 이름을 바꾼다. 바꾼 개수. */
export async function renameBoardEntries(kv: Kv, uid: string, boards: readonly string[], nickname: string): Promise<number> {
  let n = 0;
  for (const board of boards) {
    const raw = await kv.get(board);
    if (!raw) continue;
    const list = JSON.parse(raw) as { uid?: string; nickname: string }[];
    let changed = false;
    for (const e of list) if (e.uid === uid && e.nickname !== nickname) { e.nickname = nickname; changed = true; n++; }
    if (changed) await kv.put(board, JSON.stringify(list), ttlOf(board));
  }
  return n;
}

/**
 * 계정 삭제 (2026-12-02, 플레이 정책: 앱에서 가입하면 앱에서 지울 수 있어야 한다).
 * 닉네임·프로필과 리더보드의 그 계정 기록을 지운다. 닉네임은 다시 비어 다른 사람이 쓸 수 있다.
 * Firebase 로그인 계정과 클라우드 세이브는 클라이언트가 지운다(src/account.ts deleteAccount).
 */
export async function deleteAccountData(kv: Kv, uid: string, boards: readonly string[]): Promise<{ nickname: string | null; removed: number }> {
  const profile = await getProfile(kv, uid);
  if (profile) {
    const key = `nick:${nicknameKey(profile.nickname)}`;
    if ((await kv.get(key)) === uid) await kv.delete(key);
    await kv.delete(`profile:${uid}`);
  }
  let removed = 0;
  for (const board of boards) {
    const raw = await kv.get(board);
    if (!raw) continue;
    const list = JSON.parse(raw) as { uid?: string }[];
    const kept = list.filter((e) => e.uid !== uid);
    if (kept.length !== list.length) { removed += list.length - kept.length; await kv.put(board, JSON.stringify(kept), ttlOf(board)); }
  }
  return { nickname: profile?.nickname ?? null, removed };
}
