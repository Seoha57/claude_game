import { Env, jsonResponse, errorResponse, checkKv } from '../_lib/sync';
import { sanitizeReport, recordError } from '../_lib/errors';
import { isDevHost } from '../_lib/leaderboard';

// POST /api/errors — 게임이 오류를 알린다 (src/error-report.ts → functions/_lib/errors.ts).
// 로그인 없이 받는다(오류는 로그인 전에도 난다). 계정·IP는 적지 않는다. 개발 서버 주소에서 온 건 버린다.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (isDevHost(new URL(request.url).hostname)) return jsonResponse({ ok: false, ignored: 'dev_channel' });
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > 8_000) return errorResponse('too large', 413);
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 8_000) return errorResponse('too large', 413);
    body = JSON.parse(text);
  } catch {
    return errorResponse('invalid json');
  }
  const now = Date.now();
  const report = sanitizeReport(body, now);
  if (!report) return errorResponse('invalid report');
  const ok = await recordError(env.SYNC_KV, report, now);
  return jsonResponse({ ok });
};
