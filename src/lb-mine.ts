// 리더보드에서 빠진 내 기록 다시 올리기 (2026-12-28).
// 서버는 판 전체를 읽고 다시 쓴다(functions/api/leaderboard/submit.ts, Cloudflare KV — 잠금이 없고 다른 지역에서는
// 1분쯤 옛 값을 읽는다). 거의 동시에 둘이 올리면 먼저 올린 쪽이 사라질 수 있다. 그래서 올린 최고 기록을 기기에 적어 두고,
// 리더보드를 열었을 때 없으면 한 번 다시 올린다. 서버는 계정마다 가장 좋은 기록 하나만 남기므로 겹쳐 올려도 늘지 않는다.
import { OFFICIAL_LAUNCH_AT, isDevChannel } from './release';

export type LbBoard = 'endless' | 'tower' | 'daily';
interface Mine { uid: string; body: Record<string, unknown>; score: number; at: number }
const KEY = 'dod_lb_mine';
/** 올린 직후에는 목록이 아직 옛 값일 수 있다 — 이만큼 지나고도 없을 때만 빠진 것으로 본다 */
export const SETTLE_MS = 150_000;
/** functions/api/leaderboard/submit.ts MAX_ENTRIES */
const BOARD_SIZE = 50;

function load(): Partial<Record<LbBoard, Mine>> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; }
}
function save(m: Partial<Record<LbBoard, Mine>>): void {
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* ignore */ }
}

// 올리지 못한 기록 (2026-12-30). 서버가 받지 못하면(무료 요금제 KV 하루 쓰기 1000번을 다 썼거나, 같은 판에 1초 안에 둘이
// 썼거나, 연결이 끊겼거나) 결과 화면을 나가는 순간 그 기록은 다시 올릴 길이 없었다. 기기에 두었다가 리더보드를 열 때 올린다.
const PENDING_KEY = 'dod_lb_pending';
const BOARDS: readonly LbBoard[] = ['endless', 'tower', 'daily'];

function loadPending(): Partial<Record<LbBoard, Mine>> {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) ?? '{}') ?? {}; } catch { return {}; }
}
function savePending(m: Partial<Record<LbBoard, Mine>>): boolean {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(m)); return true; } catch { return false; }
}
const boardOf = (body: Record<string, unknown>): LbBoard => (body.board === 'tower' || body.board === 'daily' ? body.board : 'endless');
/** functions/_lib/daily-board.ts dailyScore와 같다 (유닛 테스트가 본다) */
export function dailyScore(body: Record<string, unknown>): number {
  const tier = body.outcome === 'true_won' ? 2 : body.outcome === 'won' ? 1 : 0;
  return tier * 1_000_000_000 + (Number(body.chapter) * 100 + Number(body.floor)) * 100_000 + (tier ? Number(body.hp ?? 0) : 0);
}
/** 오늘의 순위는 날마다 다른 판이다 — 날짜가 다르면 점수를 견주지 않는다. 다른 판은 둘 다 undefined라 늘 같다 */
const sameDay = (a: Record<string, unknown>, b: Record<string, unknown>): boolean => a.date === b.date;
/** 서버는 오늘·어제(UTC) 것만 받는다 */
const dayOpen = (body: Record<string, unknown>, now: number): boolean =>
  boardOf(body) !== 'daily' || [now, now - 86_400_000].some((ms) => new Date(ms).toISOString().slice(0, 10) === body.date);
// 탑 점수는 서버 계산(functions/_lib/leaderboard.ts towerScore)과 같다
const scoreOf = (body: Record<string, unknown>): number =>
  boardOf(body) === 'daily' ? dailyScore(body) : boardOf(body) === 'tower' ? Number(body.level) * 100 + Number(body.wave) : Number(body.score);

/** 올리지 못한 기록을 둔다. 판마다 가장 좋은 것 하나(서버도 하나만 남긴다). 기기에 적혔으면 true */
export function keepPending(uid: string, body: Record<string, unknown>, now = Date.now()): boolean {
  const all = loadPending();
  const board = boardOf(body);
  const prev = all[board];
  if (prev && prev.uid === uid && sameDay(prev.body, body) && prev.score >= scoreOf(body)) return true;
  all[board] = { uid, body, score: scoreOf(body), at: now };
  return savePending(all);
}

/** 서버가 받았거나 받지 않을 기록(점수가 이 아래)이면 치운다 */
export function dropPending(uid: string, body: Record<string, unknown>): void {
  const all = loadPending();
  const board = boardOf(body);
  const p = all[board];
  if (!p || p.uid !== uid || !sameDay(p.body, body) || p.score > scoreOf(body)) return;
  delete all[board];
  savePending(all);
}

/** 다시 올릴 기록들 — 지금 계정 것만. 비공개 테스트 때 것은 정식 출시 뒤 새 판에 넣지 않는다 */
export function pendingSubmissions(acc: { uid: string; nickname?: string | null } | null, now = Date.now()): { board: LbBoard; body: Record<string, unknown> }[] {
  if (!acc?.nickname || isDevChannel()) return [];
  const all = loadPending();
  return BOARDS.flatMap((board) => {
    const p = all[board];
    if (!p || p.uid !== acc.uid || !dayOpen(p.body, now) || (p.at < OFFICIAL_LAUNCH_AT && now >= OFFICIAL_LAUNCH_AT)) return [];
    return [{ board, body: p.body }];
  });
}

/** 서버가 받은 기록을 적어 둔다 — 더 좋은 기록이 이미 판에 있어서 안 바뀌었으면(improved: false) 그대로 둔다 */
export function rememberSubmission(uid: string, body: Record<string, unknown>, improved: boolean, now = Date.now()): void {
  const board = boardOf(body);
  const all = load();
  const prev = all[board];
  const score = scoreOf(body);
  if (improved) all[board] = { uid, body, score, at: now };
  else if (prev && prev.uid === uid && sameDay(prev.body, body)) prev.at = now; // 판에 있다는 걸 방금 확인했다
  save(all);
}

/** 판에 있어야 하는데 없는 내 기록. 다시 올릴 몸통을 준다 */
export function missingMine(board: LbBoard, entries: { nickname: string; score: number }[],
  acc: { uid: string; nickname?: string | null } | null, now = Date.now(), date?: string): Record<string, unknown> | null {
  const m = load()[board];
  if (!m || !acc?.nickname || m.uid !== acc.uid || isDevChannel()) return null;
  if (m.body.date !== date || !dayOpen(m.body, now)) return null;
  if (now - m.at < SETTLE_MS) return null;
  if (m.at < OFFICIAL_LAUNCH_AT && now >= OFFICIAL_LAUNCH_AT) return null; // 비공개 테스트 판의 기록은 새 판에 넣지 않는다
  if (entries.some((e) => e.nickname === acc.nickname && e.score >= m.score)) return null;
  if (entries.length >= BOARD_SIZE && entries[entries.length - 1].score >= m.score) return null; // 밀려난 것이지 빠진 게 아니다
  return m.body;
}
