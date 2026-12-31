import { Env, jsonResponse, checkKv } from '../../_lib/sync';
import { publicEntries, lbKeys } from '../../_lib/leaderboard';
import { dailyKey, openDailyDates } from '../../_lib/daily-board';

// ?board=daily&date=YYYY-MM-DD면 오늘의 순위(오늘·어제만, daily-board.ts), ?board=tower면 시련의 탑 판, 아니면 무한 던전 판 (2026-12-02부터 계정 판 v2, 정식 출시부터 v3 — lbKeys). uid는 빼고 보낸다.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;

  const params = new URL(request.url).searchParams;
  const board = params.get('board');
  const keys = lbKeys(Date.now());
  let key = board === 'tower' ? keys.tower : keys.endless;
  if (board === 'daily') {
    const date = params.get('date') ?? '';
    if (!openDailyDates(Date.now()).includes(date)) return jsonResponse({ entries: [] });
    key = dailyKey(date);
  }
  const raw = await env.SYNC_KV.get(key);
  const entries = raw ? JSON.parse(raw) : [];

  return jsonResponse({ entries: publicEntries(entries) });
};
