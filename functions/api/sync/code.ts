// POST /api/sync/code
// Authorization: Bearer <userId>:<secret>
// 이미 연결된 기기에서 "다른 기기 추가"를 누르면 같은 계정으로 들어오는 새 코드를
// 받는다. 예전에는 여기서 /api/sync/create를 불러 계정을 새로 만들어 버려서, 세 번째
// 기기를 붙이면 이 기기만 새 계정으로 옮겨 가고 기존 기기와 갈라졌다.
// Response: { code, expiresAt }

import { authenticate, checkKv, Env, issuePairingCode, jsonResponse } from '../../_lib/sync';

export const onRequestPost: PagesFunction<Env> = async (ctx) => {
  const kvCheck = checkKv(ctx.env);
  if (kvCheck) return kvCheck;
  const auth = await authenticate(ctx.request, ctx.env);
  if ('error' in auth) return auth.error;
  const secret = await ctx.env.SYNC_KV.get(`secret:${auth.userId}`);
  return jsonResponse(await issuePairingCode(ctx.env, auth.userId, secret!));
};
