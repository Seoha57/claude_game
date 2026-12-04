import { Env, jsonResponse, errorResponse, checkKv } from '../../_lib/sync';
import { userFromRequest } from '../../_lib/auth';
import { isAdmin } from '../../_lib/admin';
import { readErrorDays } from '../../_lib/errors';

// GET /api/admin/errors?days=7 → { days: [{ date, total, groups }] }  (관리자 계정 토큰만)
// 화면은 계정 화면의 "오류 기록"(관리자에게만 보인다, src/ui/account-ui.ts).
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;
  if (!isAdmin(await userFromRequest(request))) return errorResponse('forbidden', 403);
  const days = Math.max(1, Math.min(30, Number(new URL(request.url).searchParams.get('days') ?? 7) || 7));
  return jsonResponse({ days: await readErrorDays(env.SYNC_KV, days, Date.now()) });
};
