// 동기화 페어링 — 실제 핸들러를 메모리 KV에 붙여 흐름 전체를 본다.

import { describe, it, expect, beforeEach } from 'vitest';
import {
  generatePairingCode, normalizePairingCode, PAIRING_CODE_RE, PAIRING_CODE_TTL_SECONDS,
} from './sync';
import * as client from '../../src/sync/sync';
import { onRequestPost as create } from '../api/sync/create';
import { onRequestPost as pair } from '../api/sync/pair';
import { onRequestPost as issueCode } from '../api/sync/code';

let store: Map<string, string>;
let ttls: Map<string, number | undefined>;
const env = () => ({
  SYNC_KV: {
    get: async (k: string) => store.get(k) ?? null,
    put: async (k: string, v: string, o?: { expirationTtl?: number }) => { store.set(k, v); ttls.set(k, o?.expirationTtl); },
    delete: async (k: string) => { store.delete(k); },
  },
});
type Handler = (ctx: unknown) => Promise<Response>;
async function call(h: unknown, body: unknown, auth?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) headers.Authorization = `Bearer ${auth}`;
  const res = await (h as Handler)({ request: new Request('http://x', { method: 'POST', headers, body: JSON.stringify(body) }), env: env() });
  return { status: res.status, body: await res.json() as Record<string, any> };
}

beforeEach(() => { store = new Map(); ttls = new Map(); });

describe('페어링 코드', () => {
  it('6글자로 만들고 15분 뒤 만료되게 저장한다', async () => {
    const r = await call(create, { data: { x: 1 } });
    expect(r.body.code).toMatch(/^DNC-[A-Z0-9]{6}$/);
    expect(ttls.get(`code:${r.body.code}`)).toBe(15 * 60);
    expect(PAIRING_CODE_TTL_SECONDS).toBe(15 * 60);
    for (let i = 0; i < 200; i++) expect(generatePairingCode()).toMatch(/^DNC-[A-HJ-NP-Z2-9]{6}$/);
  });

  it('한 번 연결하면 코드가 사라진다', async () => {
    const made = await call(create, { data: { x: 1 } });
    const first = await call(pair, { code: made.body.code });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ userId: made.body.userId, secret: made.body.secret, data: { x: 1 } });
    const again = await call(pair, { code: made.body.code });
    expect(again.status).toBe(404);
  });

  it('소문자·공백·접두어 빠뜨림도 받아 준다', async () => {
    const made = await call(create, {});
    const bare = (made.body.code as string).slice(4).toLowerCase();
    const r = await call(pair, { code: ` ${bare.slice(0, 3)} ${bare.slice(3)} ` });
    expect(r.status).toBe(200);
  });

  it('배포 전에 발급된 4글자 코드도 만료 전이면 연결된다', async () => {
    store.set('code:DNC-4F2X', JSON.stringify({ userId: 'u', secret: 's', expiresAt: Date.now() + 60_000 }));
    expect((await call(pair, { code: 'DNC-4F2X' })).body).toMatchObject({ userId: 'u', secret: 's' });
  });

  it('코드가 DNC로 시작해도 접두어 없이 입력하면 그대로 받는다', () => {
    expect(normalizePairingCode('DNCAB2')).toBe('DNC-DNCAB2');
    expect(normalizePairingCode('DNCDNCAB2')).toBe('DNC-DNCAB2');
  });

  it('형식이 틀린 코드는 거른다', async () => {
    for (const code of ['DNC-12345', 'DNC-1234567', 'ABC-123456', '']) {
      expect((await call(pair, { code })).status, code).toBe(400);
    }
  });
});

describe('다른 기기 추가', () => {
  it('같은 계정으로 들어오는 새 코드를 준다 (계정을 새로 만들지 않는다)', async () => {
    const made = await call(create, {});
    const auth = `${made.body.userId}:${made.body.secret}`;
    const issued = await call(issueCode, {}, auth);
    expect(issued.status).toBe(200);
    expect(issued.body.code).not.toBe(made.body.code);
    const joined = await call(pair, { code: issued.body.code });
    expect(joined.body).toMatchObject({ userId: made.body.userId, secret: made.body.secret });
    expect([...store.keys()].filter((k) => k.startsWith('secret:'))).toHaveLength(1);
  });

  it('인증 없이는 코드를 못 받는다', async () => {
    const made = await call(create, {});
    expect((await call(issueCode, {})).status).toBe(401);
    expect((await call(issueCode, {}, `${made.body.userId}:wrong`)).status).toBe(401);
  });
});

describe('클라이언트와 서버 규칙이 같다', () => {
  it('정규화와 형식 검사', () => {
    for (const raw of ['dnc-4f2x9k', ' 4F2X9K ', 'DNC4F2X9K', 'DNC-4F2X', '4f2x', 'DNC-12', '', 'DNCAB2', 'dncab2']) {
      expect(client.normalizePairingCode(raw), raw).toBe(normalizePairingCode(raw));
      const n = normalizePairingCode(raw);
      expect(client.PAIRING_CODE_RE.test(n), raw).toBe(PAIRING_CODE_RE.test(n));
    }
  });
});
