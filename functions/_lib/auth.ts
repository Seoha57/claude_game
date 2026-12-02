// Firebase 로그인 토큰(ID 토큰) 검증 — 계정 닉네임·리더보드가 "누가 보냈나"를 믿을 수 있게 (2026-12-02).
//
// 클라이언트는 Firebase Auth(게스트·구글·이메일)로 로그인하고 getIdToken()으로 받은 JWT를
// Authorization: Bearer 로 보낸다. 서버는 Firebase Admin SDK 없이 Google 공개키로 직접 검증한다:
//   - 서명 RS256, kid에 맞는 공개키 (https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com)
//   - aud = 프로젝트 id, iss = https://securetoken.google.com/<프로젝트 id>
//   - exp가 지나지 않았고 iat가 미래가 아니며, sub(= uid)가 비어 있지 않다
// 근거: https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library

export const FIREBASE_PROJECT_ID = 'deck-of-dungeon';
export const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export interface VerifiedUser {
  uid: string;
  /** 'anonymous' | 'google.com' | 'password' … */
  provider: string;
}

interface Jwk { kid: string; kty: string; n: string; e: string; alg?: string }

let keyCache: { keys: Map<string, CryptoKey>; expiresAt: number } | null = null;

/** 테스트에서 키 캐시를 비운다 */
export function resetKeyCache(): void {
  keyCache = null;
}

function b64urlToBytes(s: string): Uint8Array {
  const pad = s.length % 4 === 2 ? '==' : s.length % 4 === 3 ? '=' : '';
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64urlJson(s: string): Record<string, unknown> {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));
}

async function publicKeys(fetchImpl: typeof fetch, now: number): Promise<Map<string, CryptoKey>> {
  if (keyCache && keyCache.expiresAt > now) return keyCache.keys;
  const res = await fetchImpl(JWKS_URL);
  if (!res.ok) throw new Error(`jwks ${res.status}`);
  const body = await res.json() as { keys: Jwk[] };
  const keys = new Map<string, CryptoKey>();
  for (const k of body.keys ?? []) {
    keys.set(k.kid, await crypto.subtle.importKey(
      'jwk', { kty: k.kty, n: k.n, e: k.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'],
    ));
  }
  // Cache-Control max-age를 따른다 (보통 몇 시간). 없으면 1시간.
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600);
  keyCache = { keys, expiresAt: now + maxAge * 1000 };
  return keys;
}

/**
 * 토큰이 맞으면 uid와 로그인 방식을, 아니면 null. now는 밀리초.
 * fetchImpl은 테스트가 공개키 응답을 바꿔 끼우려고 받는다.
 */
export async function verifyIdToken(
  token: string,
  opts: { projectId?: string; now?: number; fetchImpl?: typeof fetch } = {},
): Promise<VerifiedUser | null> {
  const projectId = opts.projectId ?? FIREBASE_PROJECT_ID;
  const now = opts.now ?? Date.now();
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  let header: Record<string, unknown>, payload: Record<string, unknown>;
  try {
    header = b64urlJson(parts[0]);
    payload = b64urlJson(parts[1]);
  } catch {
    return null;
  }
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;
  const sec = Math.floor(now / 1000);
  if (payload.aud !== projectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= sec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > sec + 60) return null;
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;

  let keys: Map<string, CryptoKey>;
  try {
    keys = await publicKeys(opts.fetchImpl ?? fetch, now);
  } catch {
    return null;
  }
  let key = keys.get(header.kid);
  if (!key) {
    // 키가 돌았을 수 있다 — 한 번만 새로 받는다
    keyCache = null;
    try { keys = await publicKeys(opts.fetchImpl ?? fetch, now); } catch { return null; }
    key = keys.get(header.kid);
    if (!key) return null;
  }
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  );
  if (!ok) return null;
  const firebase = (payload.firebase ?? {}) as Record<string, unknown>;
  return { uid: payload.sub, provider: String(firebase.sign_in_provider ?? '') };
}

/** Authorization: Bearer <토큰> 을 검증한다 */
export async function userFromRequest(request: Request, opts: Parameters<typeof verifyIdToken>[1] = {}): Promise<VerifiedUser | null> {
  const m = /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') ?? '');
  return m ? verifyIdToken(m[1].trim(), opts) : null;
}
