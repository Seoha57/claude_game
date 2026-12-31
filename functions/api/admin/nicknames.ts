import { Env, jsonResponse, errorResponse, checkKv } from '../../_lib/sync';
import { userFromRequest } from '../../_lib/auth';
import { isAdmin, listProfiles, resetNickname } from '../../_lib/admin';
import { allBoardKeys } from '../../_lib/leaderboard';

// 닉네임 관리 (관리자 계정 토큰만, functions/_lib/admin.ts)
// GET  /api/admin/nicknames               → { profiles: [{ uid, nickname, createdAt, flag }] }
// POST /api/admin/nicknames {uid, block?} → { nickname, renamed } | { error }   닉네임을 지운다

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;
  if (!isAdmin(await userFromRequest(request))) return errorResponse('forbidden', 403);
  return jsonResponse({ profiles: await listProfiles(env.SYNC_KV) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;
  if (!isAdmin(await userFromRequest(request))) return errorResponse('forbidden', 403);
  let body: any;
  try { body = await request.json(); } catch { return errorResponse('invalid json'); }
  if (typeof body?.uid !== 'string' || !body.uid) return errorResponse('invalid uid');
  const res = await resetNickname(env.SYNC_KV, body.uid, allBoardKeys(Date.now()), { block: !!body.block });
  if ('error' in res) return errorResponse(res.error, 404);
  return jsonResponse(res);
};
