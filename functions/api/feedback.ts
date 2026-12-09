import { Env, jsonResponse, errorResponse, checkKv } from '../_lib/sync';
import { sanitizeFeedback, recordFeedback } from '../_lib/feedback';
import { isDevHost } from '../_lib/leaderboard';

// POST /api/feedback {message, info, lang, native} → { ok } — 게임 안 "의견·버그 보내기" (src/ui/feedback.ts).
// 로그인 없이 받는다. 계정·IP는 적지 않는다. 개발 서버에서 온 글은 dev 표시를 붙여 받는다.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > 16_000) return errorResponse('too large', 413);
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 16_000) return errorResponse('too large', 413);
    body = JSON.parse(text);
  } catch {
    return errorResponse('invalid json');
  }
  const item = sanitizeFeedback(body, Date.now(), isDevHost(new URL(request.url).hostname));
  if (!item) return errorResponse('empty');
  const ok = await recordFeedback(env.SYNC_KV, item);
  return ok ? jsonResponse({ ok: true }) : errorResponse('daily limit', 429);
};
