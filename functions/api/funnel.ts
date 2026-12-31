import { Env, jsonResponse, errorResponse, checkKv } from '../_lib/sync';
import { sanitizeFunnel, recordFunnel } from '../_lib/funnel';
import { isDevHost } from '../_lib/leaderboard';

// POST /api/funnel — 처음 온 기기가 어디까지 갔는지 (src/funnel.ts → functions/_lib/funnel.ts). 로그인 없이 받고 계정·IP는 적지 않는다.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (isDevHost(new URL(request.url).hostname)) return jsonResponse({ ok: false, ignored: 'dev_channel' });
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 500) return errorResponse('too large', 413);
    body = JSON.parse(text);
  } catch {
    return errorResponse('invalid json');
  }
  const report = sanitizeFunnel(body);
  if (!report) return errorResponse('invalid report');
  return jsonResponse({ ok: await recordFunnel(env.SYNC_KV, report, Date.now()) });
};
