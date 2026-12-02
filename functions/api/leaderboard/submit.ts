import { Env, jsonResponse, errorResponse, checkKv } from '../../_lib/sync';
import { validateSubmission, validateTowerSubmission, mergeTowerEntry, type LeaderboardEntry, type TowerEntry } from '../../_lib/leaderboard';

const LB_KEY = 'leaderboard:top';
const TOWER_KEY = 'leaderboard:tower';
const MAX_ENTRIES = 50;

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;

  let body: any;
  try {
    body = await request.json();
  } catch {
    return errorResponse('invalid json');
  }

  // 시련의 탑은 판이 따로다 (board: 'tower'). 점수는 서버가 단계·웨이브로 계산한다.
  if (body?.board === 'tower') {
    const checked = validateTowerSubmission(body, Date.now());
    if ('error' in checked) return errorResponse(checked.error);
    const raw = await env.SYNC_KV.get(TOWER_KEY);
    const entries: TowerEntry[] = raw ? JSON.parse(raw) : [];
    const { list, kept } = mergeTowerEntry(entries, checked.entry, MAX_ENTRIES);
    await env.SYNC_KV.put(TOWER_KEY, JSON.stringify(list));
    return jsonResponse({ ok: true, rank: list.indexOf(kept) + 1, best: kept.score > checked.entry.score ? kept : undefined });
  }

  // 점수 공식으로 나올 수 없는 값, 없는 직업, 숫자가 아닌 값을 거른다.
  const checked = validateSubmission(body, Date.now());
  if ('error' in checked) return errorResponse(checked.error);
  const entry = checked.entry;

  const raw = await env.SYNC_KV.get(LB_KEY);
  const entries: LeaderboardEntry[] = raw ? JSON.parse(raw) : [];
  entries.push(entry);
  entries.sort((a, b) => b.score - a.score);
  const trimmed = entries.slice(0, MAX_ENTRIES);

  await env.SYNC_KV.put(LB_KEY, JSON.stringify(trimmed));

  const rank = trimmed.findIndex((e) => e === entry) + 1;
  return jsonResponse({ ok: true, rank });
};
