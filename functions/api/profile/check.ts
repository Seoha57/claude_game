import { Env, jsonResponse, errorResponse, checkKv } from '../../_lib/sync';
import { userFromRequest } from '../../_lib/auth';
import { previewNickname } from '../../_lib/profile';

// POST /api/profile/check {nickname} → { ok, nickname } | { error }   (로그인 토큰 필요)
// 닉네임 칸에 적는 동안 쓸 수 있는지 미리 알려 준다. 아무것도 쓰지 않는다.
// 이름을 주소(쿼리)에 싣지 않으려고 GET 대신 POST로 받는다.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;
  const user = await userFromRequest(request);
  if (!user) return errorResponse('unauthorized', 401);
  let body: any;
  try { body = await request.json(); } catch { return errorResponse('invalid json'); }
  const res = await previewNickname(env.SYNC_KV, user.uid, body?.nickname);
  if ('error' in res) return jsonResponse({ error: res.error });
  return jsonResponse({ ok: true, nickname: res.nickname });
};
