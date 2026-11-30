// Shared helpers for sync API. Pages Functions are deployed as part of
// the dist build by Cloudflare Pages.

export interface Env {
  SYNC_KV: KVNamespace;
}

export interface UserRecord {
  data: unknown;
  version: number;
  updatedAt: number;
}

export interface CodeRecord {
  userId: string;
  secret: string;
  expiresAt: number;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}

// Verify the KV binding exists. Helpful error if dashboard setup wasn't done.
export function checkKv(env: Env): Response | null {
  if (!env || !env.SYNC_KV) {
    return jsonResponse(
      {
        error: 'SYNC_KV binding not configured',
        hint: 'Cloudflare Dashboard → Pages 프로젝트 → Settings → Bindings에서 SYNC_KV (정확한 이름) KV namespace를 추가하세요. SYNC_SETUP.md 참고.',
      },
      503,
    );
  }
  return null;
}

// Random ID generator (UUID-ish, hex)
export function randomId(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// ── 페어링 코드 ───────────────────────────────────────────────────
// 코드를 맞히면 그 계정의 userId·secret을 통째로 받는다. 그래서 (2026-11-30)
//  - 4글자(32^4 ≈ 100만) → 6글자(32^6 ≈ 10억)
//  - 유효 1시간 → 15분
//  - 한 번 연결에 성공하면 바로 지운다 (예전엔 1시간 동안 몇 번이고 쓸 수 있었다)
// 4글자 형식은 배포 전에 발급된 코드(최대 1시간)를 위해서만 받아 준다. 새로 만들지
// 않으니 그 뒤로는 맞힐 대상이 없다.

export const PAIRING_CODE_TTL_SECONDS = 15 * 60;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 0/O, 1/I 헷갈림 없음
export const PAIRING_CODE_RE = /^DNC-(?:[A-Z0-9]{6}|[A-Z0-9]{4})$/;

/** "DNC-4F2X9K" 같은 코드. 32는 256의 약수라 b % 32는 치우치지 않는다. */
export function generatePairingCode(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let code = '';
  for (const b of bytes) code += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return `DNC-${code}`;
}

/** 입력을 서버 형식으로. 공백·소문자를 정리하고, "4F2X9K"처럼 접두어를 빼먹어도 붙여 준다. */
export function normalizePairingCode(raw: string): string {
  const s = raw.replace(/\s+/g, '').toUpperCase();
  if (s.startsWith('DNC-')) return s;
  // "DNC4F2X9K"처럼 하이픈만 빠진 것. 코드 자체가 DNC로 시작할 수 있어서 길이로 가린다.
  if (/^DNC(?:[A-Z0-9]{6}|[A-Z0-9]{4})$/.test(s)) return `DNC-${s.slice(3)}`;
  return `DNC-${s}`;
}

/** 이 계정으로 들어오는 새 코드를 발급한다. create와 "다른 기기 추가"가 같이 쓴다. */
export async function issuePairingCode(
  env: Env, userId: string, secret: string,
): Promise<{ code: string; expiresAt: number }> {
  let code = generatePairingCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    if (!(await env.SYNC_KV.get(`code:${code}`))) break;
    code = generatePairingCode();
  }
  const expiresAt = Date.now() + PAIRING_CODE_TTL_SECONDS * 1000;
  await env.SYNC_KV.put(`code:${code}`, JSON.stringify({ userId, secret, expiresAt }), {
    expirationTtl: PAIRING_CODE_TTL_SECONDS,
  });
  return { code, expiresAt };
}

// Authenticate request via Authorization: Bearer <userId>:<secret>
export async function authenticate(
  request: Request,
  env: Env,
): Promise<{ userId: string } | { error: Response }> {
  const auth = request.headers.get('Authorization');
  if (!auth || !auth.startsWith('Bearer ')) {
    return { error: errorResponse('missing authorization', 401) };
  }
  const token = auth.slice('Bearer '.length).trim();
  const parts = token.split(':');
  if (parts.length !== 2) {
    return { error: errorResponse('malformed token', 401) };
  }
  const [userId, secret] = parts;
  if (!userId || !secret) {
    return { error: errorResponse('malformed token', 401) };
  }
  const stored = await env.SYNC_KV.get(`secret:${userId}`);
  if (!stored) {
    return { error: errorResponse('unknown user', 401) };
  }
  if (!constantTimeEqual(stored, secret)) {
    return { error: errorResponse('bad secret', 401) };
  }
  return { userId };
}

// Timing-safe string equality
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}
