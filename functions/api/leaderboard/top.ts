import { Env, jsonResponse, checkKv } from '../../_lib/sync';
import { publicEntries } from '../../_lib/leaderboard';
import { LB_KEYS } from './submit';

// ?board=tower면 시련의 탑 판, 아니면 무한 던전 판 (2026-12-02부터 계정 판 v2). uid는 빼고 보낸다.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;

  const board = new URL(request.url).searchParams.get('board');
  const raw = await env.SYNC_KV.get(board === 'tower' ? LB_KEYS.tower : LB_KEYS.endless);
  const entries = raw ? JSON.parse(raw) : [];

  return jsonResponse({ entries: publicEntries(entries) });
};
