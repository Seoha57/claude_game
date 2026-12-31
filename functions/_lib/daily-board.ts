// 오늘의 순위 (2026-12-31) — 오늘의 도전은 모두 같은 시드·직업·제약인데 결과가 본인에게만 보였다.
//
// 날짜마다 판 하나(leaderboard:daily:YYYY-MM-DD, UTC 날짜 — src/daily.ts todayDateString과 같다). 며칠 지나면 저절로 지워진다.
// 한 사람이 하루에 한 번 올리므로 KV 쓰기는 도전한 사람 수만큼이다(CLAUDE.md "서버 저장 한도").
// 순서는 멀리 간 쪽 → 남은 HP가 많은 쪽 → 먼저 낸 쪽. 점수는 서버가 계산한다 — 보낸 점수는 안 믿는다.

export const DAILY_TTL_SECONDS = 4 * 86_400;
/** 올릴 수 있는 날: 오늘과 어제 (자정 전에 시작해 넘겨서 끝낸 판) */
const OPEN_DAYS = 2;
export const DAILY_MAX_FLOOR = 40;
const DAY = 86_400_000;

export type DailyRankOutcome = 'true_won' | 'won' | 'lost';
export interface DailyEntry {
  nickname: string;
  score: number;
  outcome: DailyRankOutcome;
  chapter: number;
  floor: number;
  hp: number;
  title?: string;
  timestamp: number;
  uid?: string;
}

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const dailyKey = (date: string) => `leaderboard:daily:${date}`;
export const isDailyKey = (key: string) => key.startsWith('leaderboard:daily:');
export const openDailyDates = (now: number): string[] => Array.from({ length: OPEN_DAYS }, (_, i) => dayOf(now - i * DAY));

/** 아직 지워지지 않았을 수 있는 판 모두 — 닉네임 바꾸기·계정 삭제가 훑는다 */
export function liveDailyKeys(now: number): string[] {
  const days = OPEN_DAYS + DAILY_TTL_SECONDS / 86_400;
  return Array.from({ length: days }, (_, i) => dailyKey(dayOf(now - i * DAY)));
}

/** src/lb-mine.ts dailyScore와 같아야 한다 (유닛 테스트가 본다) */
export function dailyScore(outcome: DailyRankOutcome, chapter: number, floor: number, hp: number): number {
  const tier = outcome === 'true_won' ? 2 : outcome === 'won' ? 1 : 0;
  return tier * 1_000_000_000 + (chapter * 100 + floor) * 100_000 + (outcome === 'lost' ? 0 : hp);
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);

export function validateDailySubmission(body: unknown, now: number): { entry: DailyEntry; date: string } | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'invalid body' };
  const b = body as Record<string, unknown>;
  const date = String(b.date ?? '');
  if (!openDailyDates(now).includes(date)) return { error: 'closed_date' };
  const outcome = b.outcome as DailyRankOutcome;
  if (outcome !== 'true_won' && outcome !== 'won' && outcome !== 'lost') return { error: 'invalid outcome' };
  const { chapter, floor } = b;
  if (!isInt(chapter) || chapter < 1 || chapter > 4) return { error: 'invalid chapter' };
  if (outcome === 'true_won' ? chapter !== 4 : outcome === 'won' && chapter !== 3) return { error: 'invalid chapter' };
  if (!isInt(floor) || floor < 0 || floor > DAILY_MAX_FLOOR) return { error: 'invalid floor' };
  const hp = b.hp ?? 0;
  if (!isInt(hp) || hp < 0 || hp > 999) return { error: 'invalid hp' };
  const nickname = String(b.nickname ?? '').trim().slice(0, 12) || '익명 모험가';
  const title = String(b.title ?? '').trim().slice(0, 20);
  return {
    date,
    entry: {
      nickname, score: dailyScore(outcome, chapter, floor, hp), outcome, chapter, floor, hp,
      ...(title && { title }), timestamp: now,
    },
  };
}

/** 하루에 한 판이므로 먼저 낸 기록이 남는다. 바뀌는 건 깬 판에서 이어 진엔딩까지 간 때뿐 —
 *  저장소를 비우고 같은 판을 다시 해서 순위를 올리지 못하게. */
export function mergeDaily(entries: DailyEntry[], entry: DailyEntry, max: number): { list: DailyEntry[]; kept: DailyEntry } {
  const prev = entries.find((e) => e.uid === entry.uid);
  const kept = prev && !(prev.outcome === 'won' && entry.outcome === 'true_won') ? prev : entry;
  const list = entries.filter((e) => e.uid !== entry.uid).concat(kept);
  list.sort((a, b) => b.score - a.score || a.timestamp - b.timestamp);
  return { list: list.slice(0, max), kept };
}
