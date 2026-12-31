import { Env, jsonResponse, errorResponse, checkKv } from '../../_lib/sync';
import { validateSubmission, validateTowerSubmission, mergeBest, isDevHost, lbKeys, type LeaderboardEntry, type TowerEntry } from '../../_lib/leaderboard';
import { validateDailySubmission, mergeDaily, dailyKey, DAILY_TTL_SECONDS, type DailyEntry } from '../../_lib/daily-board';
import { userFromRequest } from '../../_lib/auth';
import { getProfile } from '../../_lib/profile';

// 2026-12-02 계정 리더보드: 로그인(게스트 포함) 토큰이 있어야 올릴 수 있고, 닉네임은 계정에 고정된 것을
// 서버가 붙인다 — 보낸 nickname은 무시한다. 계정마다 최고 기록 하나.
// 판(KV 키)은 날짜로 고른다 — 정식 출시부터 새 판 (_lib/leaderboard.ts lbKeys).
const MAX_ENTRIES = 50;

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const keys = lbKeys(Date.now());
  if (isDevHost(new URL(request.url).hostname)) return errorResponse('dev_channel', 403);
  const kvErr = checkKv(env);
  if (kvErr) return kvErr;

  const user = await userFromRequest(request);
  if (!user) return errorResponse('unauthorized', 401);
  const profile = await getProfile(env.SYNC_KV, user.uid);
  if (!profile) return errorResponse('no_nickname', 403);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return errorResponse('invalid json');
  }
  const signed = { ...body, nickname: profile.nickname };

  // 오늘의 순위 (board: 'daily', 2026-12-31). 날짜마다 판 하나, 하루에 한 번.
  if (body?.board === 'daily') {
    const checked = validateDailySubmission(signed, Date.now());
    if ('error' in checked) return errorResponse(checked.error);
    const key = dailyKey(checked.date);
    const raw = await env.SYNC_KV.get(key);
    const mine = { ...checked.entry, uid: user.uid };
    const { list, kept } = mergeDaily(raw ? JSON.parse(raw) as DailyEntry[] : [], mine, MAX_ENTRIES);
    if (list.includes(mine)) await env.SYNC_KV.put(key, JSON.stringify(list), { expirationTtl: DAILY_TTL_SECONDS });
    return jsonResponse({ ok: true, rank: list.indexOf(kept) + 1, nickname: profile.nickname, improved: kept === mine });
  }

  // 시련의 탑 (board: 'tower'). 점수는 서버가 단계·웨이브로 계산한다.
  if (body?.board === 'tower') {
    const checked = validateTowerSubmission(signed, Date.now());
    if ('error' in checked) return errorResponse(checked.error);
    const raw = await env.SYNC_KV.get(keys.tower);
    const entries: TowerEntry[] = raw ? JSON.parse(raw) : [];
    const mine = { ...checked.entry, uid: user.uid };
    const { list, kept } = mergeBest(entries, mine, MAX_ENTRIES);
    if (list.includes(mine)) await env.SYNC_KV.put(keys.tower, JSON.stringify(list)); // 기록이 안 바뀌었으면 쓰지 않는다 (KV 쓰기 한도)
    return jsonResponse({ ok: true, rank: list.indexOf(kept) + 1, nickname: profile.nickname, improved: kept.uid === user.uid && kept.timestamp === checked.entry.timestamp });
  }

  // 무한 던전. 점수 공식으로 나올 수 없는 값, 없는 직업, 숫자가 아닌 값을 거른다.
  const checked = validateSubmission(signed, Date.now());
  if ('error' in checked) return errorResponse(checked.error);
  const raw = await env.SYNC_KV.get(keys.endless);
  const entries: LeaderboardEntry[] = raw ? JSON.parse(raw) : [];
  const mine = { ...checked.entry, uid: user.uid };
  const { list, kept } = mergeBest(entries, mine, MAX_ENTRIES);
  if (list.includes(mine)) await env.SYNC_KV.put(keys.endless, JSON.stringify(list));
  return jsonResponse({ ok: true, rank: list.indexOf(kept) + 1, nickname: profile.nickname, improved: kept.timestamp === checked.entry.timestamp });
};
