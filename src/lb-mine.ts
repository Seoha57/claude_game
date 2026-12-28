// 리더보드에서 빠진 내 기록 다시 올리기 (2026-12-28).
// 서버는 판 전체를 읽고 다시 쓴다(functions/api/leaderboard/submit.ts, Cloudflare KV — 잠금이 없고 다른 지역에서는
// 1분쯤 옛 값을 읽는다). 거의 동시에 둘이 올리면 먼저 올린 쪽이 사라질 수 있다. 그래서 올린 최고 기록을 기기에 적어 두고,
// 리더보드를 열었을 때 없으면 한 번 다시 올린다. 서버는 계정마다 가장 좋은 기록 하나만 남기므로 겹쳐 올려도 늘지 않는다.
import { OFFICIAL_LAUNCH_AT, isDevChannel } from './release';

export type LbBoard = 'endless' | 'tower';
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

/** 서버가 받은 기록을 적어 둔다 — 더 좋은 기록이 이미 판에 있어서 안 바뀌었으면(improved: false) 그대로 둔다 */
export function rememberSubmission(uid: string, body: Record<string, unknown>, improved: boolean, now = Date.now()): void {
  const board: LbBoard = body.board === 'tower' ? 'tower' : 'endless';
  const all = load();
  const prev = all[board];
  // 탑 점수는 서버 계산(functions/_lib/leaderboard.ts towerScore)과 같다
  const score = board === 'tower' ? Number(body.level) * 100 + Number(body.wave) : Number(body.score);
  if (improved) all[board] = { uid, body, score, at: now };
  else if (prev && prev.uid === uid) prev.at = now; // 판에 있다는 걸 방금 확인했다
  save(all);
}

/** 판에 있어야 하는데 없는 내 기록. 다시 올릴 몸통을 준다 */
export function missingMine(board: LbBoard, entries: { nickname: string; score: number }[],
  acc: { uid: string; nickname?: string | null } | null, now = Date.now()): Record<string, unknown> | null {
  const m = load()[board];
  if (!m || !acc?.nickname || m.uid !== acc.uid || isDevChannel()) return null;
  if (now - m.at < SETTLE_MS) return null;
  if (m.at < OFFICIAL_LAUNCH_AT && now >= OFFICIAL_LAUNCH_AT) return null; // 비공개 테스트 판의 기록은 새 판에 넣지 않는다
  if (entries.some((e) => e.nickname === acc.nickname && e.score >= m.score)) return null;
  if (entries.length >= BOARD_SIZE && entries[entries.length - 1].score >= m.score) return null; // 밀려난 것이지 빠진 게 아니다
  return m.body;
}
