// 처음 온 사람이 어디까지 갔나 (2026-12-31) — 의견·오류만으로는 말없이 그만둔 사람이 어디서 나갔는지 알 수 없었다.
// 보내는 쪽은 src/funnel.ts, 보는 곳은 관리자 계정 화면의 "처음 온 사람".
//
// 기기 하나 = 키 하나(funnel:<처음 켠 날>:<무작위 번호>). 숫자를 한 키에 더하면 거의 동시에 온 둘 중 하나가 사라지지만
// (KV는 잠금이 없다) 이렇게 하면 겹치지 않고, 다시 보내도 두 번 세지 않는다. 내용은 메타데이터에 넣어 목록 한 번으로 읽는다.
// 적는 것은 도달한 단계·앱인지·언어뿐. 계정·닉네임·IP·기기 종류는 적지 않고, 45일 뒤 저절로 지워진다.
//
// KV 쓰기 한도(무료 하루 1000번): 새 기기는 하루 MAX_NEW, 기기마다 MAX_SENDS번까지 — 최악에도 하루 300번쯤.

export const FUNNEL_TTL_SECONDS = 45 * 86_400;
export const MAX_NEW = 60;
export const MAX_SENDS = 5;
/** 단계 수. src/funnel.ts FUNNEL_STEPS와 같아야 한다 (유닛 테스트가 본다) */
export const STEP_COUNT = 9;
const DAY = 86_400_000;

interface Meta { s: number; c: number; a?: 1; l?: string; x?: 1 }
export interface FunnelReport { id: string; day: string; steps: number; native: boolean; lang: string; exclude: boolean }
/** 그날 처음 켠 사람 — web·app마다 단계별 인원 (0번이 켠 사람 수) */
export interface FunnelDay { date: string; web: number[]; app: number[] }

interface Kv {
  getWithMetadata<M>(key: string): Promise<{ value: string | null; metadata: M | null }>;
  put(key: string, value: string, opts?: { expirationTtl?: number; metadata?: unknown }): Promise<void>;
  list<M>(opts: { prefix: string; cursor?: string }): Promise<{ keys: { name: string; metadata?: M }[]; list_complete: boolean; cursor?: string }>;
}

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const funnelKey = (day: string, id: string) => `funnel:${day}:${id}`;

export function sanitizeFunnel(body: any): FunnelReport | null {
  if (!body || typeof body !== 'object') return null;
  const { id, day, steps } = body;
  if (typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id)) return null;
  if (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)) return null;
  if (!Number.isInteger(steps) || steps < 1 || steps >= 2 ** STEP_COUNT) return null;
  return { id, day, steps: steps | 1, native: body.native === true, lang: body.lang === 'en' ? 'en' : 'ko', exclude: body.exclude === true };
}

/** 그날 새 기기가 꽉 찼으면 목록을 다시 세지 않는다 (목록 읽기도 하루 1000번) */
let fullDay = '';

export async function recordFunnel(kv: Kv, r: FunnelReport, now: number): Promise<boolean> {
  const key = funnelKey(r.day, r.id);
  const { metadata: prev } = await kv.getWithMetadata<Meta>(key);
  if (prev) {
    if (prev.c >= MAX_SENDS) return false;
  } else {
    if (r.day !== dayOf(now) && r.day !== dayOf(now - DAY)) return false;
    if (fullDay === r.day) return false;
    if ((await kv.list({ prefix: `funnel:${r.day}:` })).keys.length >= MAX_NEW) { fullDay = r.day; return false; }
  }
  const meta: Meta = {
    s: (prev?.s ?? 0) | r.steps, c: (prev?.c ?? 0) + 1, l: r.lang,
    ...(r.native && { a: 1 as const }), ...((r.exclude || prev?.x) && { x: 1 as const }),
  };
  await kv.put(key, '1', { expirationTtl: FUNNEL_TTL_SECONDS, metadata: meta });
  return true;
}

/** 최근 days일에 처음 켠 사람, 새 날짜부터 */
export async function readFunnel(kv: Pick<Kv, 'list'>, days: number, now: number): Promise<FunnelDay[]> {
  const from = dayOf(now - (days - 1) * DAY);
  const out = new Map<string, FunnelDay>();
  let cursor: string | undefined;
  do {
    const page = await kv.list<Meta>({ prefix: 'funnel:', cursor });
    for (const { name, metadata: m } of page.keys) {
      const date = name.slice(7, 17);
      if (!m || m.x || date < from) continue;
      let d = out.get(date);
      if (!d) out.set(date, d = { date, web: Array(STEP_COUNT).fill(0), app: Array(STEP_COUNT).fill(0) });
      const row = m.a ? d.app : d.web;
      for (let i = 0; i < STEP_COUNT; i++) if (m.s & (1 << i)) row[i]++;
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return [...out.values()].sort((a, b) => b.date.localeCompare(a.date));
}
