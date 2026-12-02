// 계정 닉네임 (2026-12-02) — 계정(Firebase uid)마다 한 번 정하면 고정. 겹치지 않는다(대소문자 무시).
// 리더보드는 이 닉네임만 쓴다. 예전처럼 등록할 때마다 아무 이름이나 적는 일은 없다.
//
// KV 키:
//   profile:<uid>   → { nickname, createdAt }
//   nick:<정규화>   → uid        (정규화 = NFC + 소문자)
// KV는 트랜잭션이 없어서, 두 사람이 같은 이름을 거의 동시에 잡으면 쓰고 나서 다시 읽어 확인한다.

export const NICK_MIN = 2;
export const NICK_MAX = 12;
// 한글 완성형·영문·숫자·밑줄. 띄어쓰기와 기호는 받지 않는다(리더보드에서 헷갈리는 이름을 막으려고).
const NICK_RE = /^[0-9A-Za-z가-힣_]+$/;
const RESERVED = ['admin', 'administrator', 'operator', 'system', 'guest', 'anonymous', 'gm', 'dev', 'developer',
  '운영자', '관리자', '시스템', '게스트', '익명', '익명모험가', '개발자'];

export interface Profile { nickname: string; createdAt: number }

interface Kv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export type NickError = 'length' | 'chars' | 'reserved' | 'taken' | 'already_set';

export function nicknameKey(nickname: string): string {
  return nickname.normalize('NFC').toLowerCase();
}

export function checkNickname(raw: unknown): { nickname: string } | { error: NickError } {
  const nickname = String(raw ?? '').normalize('NFC').trim();
  const len = [...nickname].length;
  if (len < NICK_MIN || len > NICK_MAX) return { error: 'length' };
  if (!NICK_RE.test(nickname)) return { error: 'chars' };
  if (RESERVED.includes(nicknameKey(nickname))) return { error: 'reserved' };
  return { nickname };
}

export async function getProfile(kv: Kv, uid: string): Promise<Profile | null> {
  const raw = await kv.get(`profile:${uid}`);
  return raw ? JSON.parse(raw) as Profile : null;
}

/** 닉네임을 정한다. 이미 정했으면 바꿀 수 없다. */
export async function claimNickname(kv: Kv, uid: string, raw: unknown, now: number): Promise<{ profile: Profile } | { error: NickError }> {
  const checked = checkNickname(raw);
  if ('error' in checked) return checked;
  const existing = await getProfile(kv, uid);
  if (existing) return existing.nickname === checked.nickname ? { profile: existing } : { error: 'already_set' };
  const key = `nick:${nicknameKey(checked.nickname)}`;
  const owner = await kv.get(key);
  if (owner && owner !== uid) return { error: 'taken' };
  await kv.put(key, uid);
  // 거의 동시에 같은 이름을 잡은 사람이 있으면 마지막에 쓴 쪽이 남는다 — 다시 읽어 내 것인지 본다
  if ((await kv.get(key)) !== uid) return { error: 'taken' };
  const profile: Profile = { nickname: checked.nickname, createdAt: now };
  await kv.put(`profile:${uid}`, JSON.stringify(profile));
  return { profile };
}
