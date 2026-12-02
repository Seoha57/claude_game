import { Env, jsonResponse, checkKv } from '../../_lib/sync';

const LB_KEY = 'leaderboard:top';
const TOWER_KEY = 'leaderboard:tower';

// ?board=tower면 시련의 탑 판, 아니면 무한 던전 판
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;

  const board = new URL(request.url).searchParams.get('board');
  const raw = await env.SYNC_KV.get(board === 'tower' ? TOWER_KEY : LB_KEY);
  const entries = raw ? JSON.parse(raw) : [];

  return jsonResponse({ entries });
};
