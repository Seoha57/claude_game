import { Env, jsonResponse, errorResponse, checkKv } from '../_lib/sync';
import { userFromRequest } from '../_lib/auth';
import { getProfile, claimNickname, deleteAccountData } from '../_lib/profile';
import { allBoardKeys } from '../_lib/leaderboard';

// GET  /api/profile            → { nickname: string | null }   (로그인 토큰 필요)
// POST /api/profile {nickname} → { nickname } | { error }        한 번 정하면 고정
// DELETE /api/profile          → { ok, removed }                  계정 삭제: 닉네임·프로필·리더보드 기록

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;
  const user = await userFromRequest(request);
  if (!user) return errorResponse('unauthorized', 401);
  const profile = await getProfile(env.SYNC_KV, user.uid);
  return jsonResponse({ nickname: profile?.nickname ?? null });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;
  const user = await userFromRequest(request);
  if (!user) return errorResponse('unauthorized', 401);
  let body: any;
  try { body = await request.json(); } catch { return errorResponse('invalid json'); }
  const res = await claimNickname(env.SYNC_KV, user.uid, body?.nickname, Date.now(), allBoardKeys(Date.now()));
  if ('error' in res) return errorResponse(res.error, res.error === 'taken' || res.error === 'already_set' ? 409 : 400);
  return jsonResponse({ nickname: res.profile.nickname });
};

export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;
  const user = await userFromRequest(request);
  if (!user) return errorResponse('unauthorized', 401);
  const res = await deleteAccountData(env.SYNC_KV, user.uid, allBoardKeys(Date.now()));
  return jsonResponse({ ok: true, removed: res.removed });
};
