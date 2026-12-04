import { Env, jsonResponse, errorResponse, checkKv } from '../../_lib/sync';
import { validateSubmission, validateTowerSubmission, mergeBest, isDevHost, type LeaderboardEntry, type TowerEntry } from '../../_lib/leaderboard';
import { userFromRequest } from '../../_lib/auth';
import { getProfile } from '../../_lib/profile';

// 2026-12-02 계정 리더보드: 로그인(게스트 포함) 토큰이 있어야 올릴 수 있고, 닉네임은 계정에 고정된 것을
// 서버가 붙인다 — 보낸 nickname은 무시한다. 계정마다 최고 기록 하나.
// 판은 새로 시작했다(v2). 예전 자유 닉네임 판(leaderboard:top, leaderboard:tower)은 지우지 않고 그대로 둔다.
export const LB_KEYS = { endless: 'leaderboard:v2:endless', tower: 'leaderboard:v2:tower' } as const;
const MAX_ENTRIES = 50;

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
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

  // 시련의 탑 (board: 'tower'). 점수는 서버가 단계·웨이브로 계산한다.
  if (body?.board === 'tower') {
    const checked = validateTowerSubmission(signed, Date.now());
    if ('error' in checked) return errorResponse(checked.error);
    const raw = await env.SYNC_KV.get(LB_KEYS.tower);
    const entries: TowerEntry[] = raw ? JSON.parse(raw) : [];
    const { list, kept } = mergeBest(entries, { ...checked.entry, uid: user.uid }, MAX_ENTRIES);
    await env.SYNC_KV.put(LB_KEYS.tower, JSON.stringify(list));
    return jsonResponse({ ok: true, rank: list.indexOf(kept) + 1, nickname: profile.nickname, improved: kept.uid === user.uid && kept.timestamp === checked.entry.timestamp });
  }

  // 무한 던전. 점수 공식으로 나올 수 없는 값, 없는 직업, 숫자가 아닌 값을 거른다.
  const checked = validateSubmission(signed, Date.now());
  if ('error' in checked) return errorResponse(checked.error);
  const raw = await env.SYNC_KV.get(LB_KEYS.endless);
  const entries: LeaderboardEntry[] = raw ? JSON.parse(raw) : [];
  const { list, kept } = mergeBest(entries, { ...checked.entry, uid: user.uid }, MAX_ENTRIES);
  await env.SYNC_KV.put(LB_KEYS.endless, JSON.stringify(list));
  return jsonResponse({ ok: true, rank: list.indexOf(kept) + 1, nickname: profile.nickname, improved: kept.timestamp === checked.entry.timestamp });
};
