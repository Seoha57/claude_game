// 의견함 (2026-12-10) — 게임 안 "의견·버그 보내기"가 바로 보낸 글을 모아 둔다.
// 그 전에는 메일 앱을 열어 주기만 해서 테스터가 보내졌는지 알 수 없었다(메일 앱에서 한 번 더 보내기를 눌러야 했다).
//
// 글 하나 = 키 하나(feedback:YYYY-MM-DD:<시각>-<무작위>) — 같은 날 여러 글이 한 키를 덮어써 사라지지 않게.
// 하루 MAX_FEEDBACK_PER_DAY를 넘으면 더 적지 않는다(동기화·리더보드가 같은 KV 쓰기 한도를 쓴다). 90일 뒤 저절로 지워진다.
// 계정·IP는 적지 않는다. 적힌 것은 글과, 화면에 미리 보여 준 정보(버전·기기·화면 크기·언어·지금 화면·런·최근 오류)뿐.
// 개발 서버에서 온 글도 받는다(dev 표시) — 테스터 의견은 개발 서버에서도 쓸모 있다.

export const FEEDBACK_TTL_SECONDS = 90 * 86_400;
export const MAX_FEEDBACK_PER_DAY = 300;
export const MAX_MESSAGE = 2000;
export const MAX_INFO = 2000;

export interface FeedbackItem { id: string; at: number; message: string; info: string; lang: string; native: boolean; dev: boolean }

export const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const feedbackPrefix = (date: string) => `feedback:${date}:`;
const countKey = (date: string) => `feedback-count:${date}`;

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '');

/** 받은 몸통을 정리한다. 글이 비었거나 모양이 틀리면 null */
export function sanitizeFeedback(body: any, now: number, dev: boolean, rand = Math.random): FeedbackItem | null {
  if (!body || typeof body !== 'object') return null;
  const message = str(body.message, MAX_MESSAGE).trim();
  if (!message) return null;
  const id = `${now.toString(36)}-${Math.floor(rand() * 36 ** 6).toString(36).padStart(6, '0')}`;
  return {
    id, at: now, message,
    info: str(body.info, MAX_INFO),
    lang: str(body.lang, 5),
    native: body.native === true,
    dev,
  };
}

interface Kv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  list(opts: { prefix: string; cursor?: string }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
}

/** 글 하나를 적는다. 그날 한도를 넘었으면 false. 한도 세기는 대략이다(동시에 온 글은 하나쯤 덜 셀 수 있다). */
export async function recordFeedback(kv: Kv, item: FeedbackItem): Promise<boolean> {
  const date = dayOf(item.at);
  const n = Number(await kv.get(countKey(date))) || 0;
  if (n >= MAX_FEEDBACK_PER_DAY) return false;
  await kv.put(`${feedbackPrefix(date)}${item.id}`, JSON.stringify(item), { expirationTtl: FEEDBACK_TTL_SECONDS });
  await kv.put(countKey(date), String(n + 1), { expirationTtl: 2 * 86_400 });
  return true;
}

/** 최근 days일 글, 새것부터 */
export async function readFeedback(kv: Kv, days: number, now: number): Promise<FeedbackItem[]> {
  const out: FeedbackItem[] = [];
  for (let i = 0; i < days; i++) {
    const prefix = feedbackPrefix(dayOf(now - i * 86_400_000));
    let cursor: string | undefined;
    do {
      const page = await kv.list({ prefix, cursor });
      for (const k of page.keys) {
        const raw = await kv.get(k.name);
        if (raw) out.push(JSON.parse(raw) as FeedbackItem);
      }
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
  }
  return out.sort((a, b) => b.at - a.at);
}
