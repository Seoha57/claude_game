// 오류 기록 (2026-12-04) — 게임이 보낸 오류(src/error-report.ts)를 날짜별로 묶어 둔다.
//
// 키 errors:YYYY-MM-DD 하나에 그날 오류를 같은 표시(fp)끼리 묶어 횟수와 예시 셋만 남긴다.
// 보고 하나 = KV 읽기 1 + 쓰기 1. KV 무료 한도는 하루 쓰기 1000번이고 닉네임·리더보드가 같이 쓴다 — 오류 폭주가 다 먹지 않게
// 하루 MAX_REPORTS, 같은 오류는 MAX_PER_GROUP까지만 적는다(2026-12-28, 전에는 하루 1000건이라 한도 전부였다. 2026-12-31 300 → 200, 처음 온 사람 집계 몫).
// 30일 뒤 저절로 지워진다.
// 계정·IP는 적지 않는다(개인정보처리방침 1항). 동시에 들어온 보고는 횟수가 하나쯤 빠질 수 있다 — 대략이면 된다.

export const ERROR_TTL_SECONDS = 30 * 86_400;
export const MAX_REPORTS = 200;
/** 같은 오류는 이만큼이면 흔한 줄 안다. 나머지 자리는 다른 오류에 남긴다 */
export const MAX_PER_GROUP = 50;
export const MAX_GROUPS = 100;
const MAX_SAMPLES = 3;

export interface ErrorSample { screen: string; run: string | null; lang: string; build: string; device: string; viewport: string; native: boolean; at: number }
export interface ErrorGroup { fp: string; message: string; stack: string; count: number; first: number; last: number; samples: ErrorSample[] }
export interface ErrorDay { date: string; total: number; groups: ErrorGroup[] }
export interface ErrorReport { fp: string; message: string; stack: string; sample: ErrorSample }

export const errorKey = (date: string) => `errors:${date}`;
export const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

/** 받은 몸통을 정리한다. 모양이 틀리면 null */
export function sanitizeReport(body: any, now: number): ErrorReport | null {
  if (!body || typeof body !== 'object') return null;
  const fp = str(body.fp, 16);
  const message = str(body.message, 300);
  if (!/^[0-9a-z]{1,16}$/.test(fp) || !message) return null;
  return {
    fp,
    message,
    stack: str(body.stack, 1500),
    sample: {
      screen: str(body.screen, 40),
      run: typeof body.run === 'string' ? body.run.slice(0, 120) : null,
      lang: str(body.lang, 5),
      build: str(body.build, 40),
      device: str(body.device, 120),
      viewport: str(body.viewport, 30),
      native: body.native === true,
      at: now,
    },
  };
}

/** 그날 기록에 보고 하나를 더한다. 한도를 넘었으면 null(적지 않는다) */
export function mergeReport(day: ErrorDay | null, r: ErrorReport, now: number): ErrorDay | null {
  const cur: ErrorDay = day ?? { date: dayOf(now), total: 0, groups: [] };
  if (cur.total >= MAX_REPORTS) return null;
  let g = cur.groups.find((x) => x.fp === r.fp);
  if (g && g.count >= MAX_PER_GROUP) return null;
  cur.total += 1;
  if (!g) {
    if (cur.groups.length >= MAX_GROUPS) {
      // 묶음이 꽉 찼으면 가장 적게 난 것을 밀어낸다
      cur.groups.sort((a, b) => b.count - a.count);
      cur.groups.pop();
    }
    g = { fp: r.fp, message: r.message, stack: r.stack, count: 0, first: now, last: now, samples: [] };
    cur.groups.push(g);
  }
  g.count += 1;
  g.last = now;
  g.samples = [r.sample, ...g.samples].slice(0, MAX_SAMPLES);
  cur.groups.sort((a, b) => b.count - a.count || b.last - a.last);
  return cur;
}

interface Kv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
}

export async function recordError(kv: Kv, r: ErrorReport, now: number): Promise<boolean> {
  const key = errorKey(dayOf(now));
  const raw = await kv.get(key);
  const next = mergeReport(raw ? JSON.parse(raw) as ErrorDay : null, r, now);
  if (!next) return false;
  await kv.put(key, JSON.stringify(next), { expirationTtl: ERROR_TTL_SECONDS });
  return true;
}

/** 최근 days일 (오늘부터 거꾸로) */
export async function readErrorDays(kv: Pick<Kv, 'get'>, days: number, now: number): Promise<ErrorDay[]> {
  const out: ErrorDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = dayOf(now - i * 86_400_000);
    const raw = await kv.get(errorKey(date));
    if (raw) out.push(JSON.parse(raw) as ErrorDay);
  }
  return out;
}
