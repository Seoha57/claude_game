// 무한 던전 리더보드 제출 검사.
//
// 점수는 클라이언트가 계산해 보낸다 (src/run/rules.ts의 calcEndlessScore):
//   floor((웨이브 × 100 + HP + 골드 + 유물 수 × 25) × (1 + 등반 × 0.1))
// 서버는 게임을 다시 돌려 볼 수 없어서, 그 공식으로 나올 수 없는 값만 거른다.
// 그럴듯한 범위 안의 조작까지는 못 막는다.
//
// 상한을 정한 근거 (2026-11-30):
// - 시뮬 봇 270판(직업당 60판 중 진엔딩까지 간 런)으로 무한 던전을 200웨이브까지
//   돌리면 최고 49웨이브, "웨이브 외 점수"(HP+골드+유물×25) 최댓값 1804였다.
// - 사람은 봇보다 골드를 훨씬 많이 모은다. 실제 리더보드 기록 중에는 A0이라면
//   21웨이브에 3950이 필요한 것도 있다 (높은 등반 단계였을 수도 있다).
// - 무한 던전은 본편에서 모은 골드·유물을 들고 시작하므로 1웨이브에서도 웨이브 외
//   점수가 클 수 있다.
// - 그래서 웨이브 외 점수를 5000 + 웨이브 × 200까지 넉넉하게 허용한다. 21웨이브면
//   9200으로 실제 기록의 두 배를 넘고, 봇 최댓값의 몇 배다. 9조 같은 값만 걸러진다.

import { liveDailyKeys } from './daily-board';

/** 서버가 받는 직업 id. src/sim/simulator.ts의 ALL_CLASSES와 같아야 한다 (유닛 테스트가 본다). */
export const LB_CLASSES = [
  'swordmaster', 'gunner', 'fighter', 'magician', 'priest',
  'thief', 'summoner', 'engineer', 'gambler', 'blood_mage', 'knight', 'bard',
] as const;

export const MAX_WAVE = 500;

/** 판을 담는 KV 키. 2026-12-02 계정 판 v2(비공개 테스트)를 시작했고, 정식 출시(2026-12-31 0시, 한국 시간)부터는 새 판 v3에
 *  쌓는다 — 출시 전에 테스트 기록을 비우기로 했는데(2026-12-04), 지우는 대신 키를 옮겨 테스트 판은 그대로 남긴다.
 *  닉네임 바꾸기·계정 삭제는 두 판 모두에 적용한다(ALL_LB_KEYS). 그 전 자유 닉네임 판(leaderboard:top 등)도 지우지 않고 두었다. */
export const LB_LAUNCH_AT = Date.parse('2026-12-31T00:00:00+09:00');
const LB_TEST_KEYS = { endless: 'leaderboard:v2:endless', tower: 'leaderboard:v2:tower' } as const;
const LB_LAUNCH_KEYS = { endless: 'leaderboard:v3:endless', tower: 'leaderboard:v3:tower' } as const;
export function lbKeys(now: number): { endless: string; tower: string } {
  return now >= LB_LAUNCH_AT ? LB_LAUNCH_KEYS : LB_TEST_KEYS;
}
export const ALL_LB_KEYS: string[] = [...Object.values(LB_TEST_KEYS), ...Object.values(LB_LAUNCH_KEYS)];
/** 닉네임 바꾸기·계정 삭제가 훑는 판 — 위의 판들과 아직 남아 있는 오늘의 순위(daily-board.ts) */
export const allBoardKeys = (now: number): string[] => [...ALL_LB_KEYS, ...liveDailyKeys(now)];

/** 개발 서버(main 말고 다른 가지의 미리보기 주소, 예: dev.deck-of-dungeon.pages.dev)에서는 리더보드에 못 올린다.
 *  개발 서버는 모든 직업·등반이 열려 있어서 운영 판과 섞이면 안 된다 (src/release.ts isDevChannel과 같은 기준). */
export function isDevHost(host: string): boolean {
  return host.endsWith('.deck-of-dungeon.pages.dev');
}
export const MAX_ASCENSION = 10;

/** 이 웨이브·등반 단계에서 받아 줄 최고 점수. */
export function maxPlausibleScore(wave: number, ascension: number): number {
  const extra = 5000 + wave * 200;
  return Math.floor((wave * 100 + extra) * (1 + ascension * 0.1));
}

export interface LeaderboardEntry {
  nickname: string;
  score: number;
  wave: number;
  characterClass: string;
  title?: string;
  /** 등반 단계. 점수에 (1 + 0.1 × 단계) 배율이 붙으므로 화면에 같이 보여준다. 예전 기록에는 없다. */
  ascension?: number;
  timestamp: number;
  /** 계정 uid (2026-12-02 계정 리더보드부터). 저장만 하고 목록 응답에서는 뺀다. */
  uid?: string;
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);

/** 제출 본문을 검사해 저장할 항목을 만든다. 거를 때는 이유를 돌려준다. */
export function validateSubmission(
  body: unknown,
  now: number,
): { entry: LeaderboardEntry } | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'invalid body' };
  const b = body as Record<string, unknown>;

  if (!isInt(b.wave) || b.wave < 1 || b.wave > MAX_WAVE) return { error: 'invalid wave' };
  if (!isInt(b.score) || b.score < 1) return { error: 'invalid score' };
  // 예전 클라이언트가 등반 단계를 안 보내면 상한은 가장 너그러운 값으로 보고, 저장은 안 한다.
  const sentAscension = b.ascension !== undefined;
  const ascension = sentAscension ? b.ascension : MAX_ASCENSION;
  if (!isInt(ascension) || ascension < 0 || ascension > MAX_ASCENSION) return { error: 'invalid ascension' };
  if (b.score > maxPlausibleScore(b.wave, ascension)) return { error: 'implausible score' };

  const characterClass = String(b.characterClass ?? '');
  if (!(LB_CLASSES as readonly string[]).includes(characterClass)) return { error: 'invalid class' };

  const nickname = String(b.nickname ?? '').trim().slice(0, 12) || '익명 모험가';
  const title = String(b.title ?? '').trim().slice(0, 20);

  return {
    entry: {
      nickname, score: b.score, wave: b.wave, characterClass,
      ...(title && { title }),
      // 화면(endless-ui의 리더보드)은 예전부터 이 값을 "W50 · A10"으로 그리게 돼 있었는데,
      // 서버가 저장할 때 버려서 한 번도 나온 적이 없다 (2026-11-30에 고침).
      ...(sentAscension && { ascension: ascension as number }),
      timestamp: now,
    },
  };
}

// ── 시련의 탑 리더보드 (2026-12-02) ──
// 점수는 서버가 계산한다: 단계 × 100 + 도달 웨이브(깨면 30). 클라이언트가 보낸 점수는 안 믿는다.
// 더 높은 단계에서 웨이브 17까지 간 기록이 낮은 단계 클리어보다 위다 — 그 단계에 서려면 아래를 깨야 했다.
// 닉네임마다 가장 좋은 기록 하나만 남긴다.
export const TOWER_MAX_LEVEL = 20;
export const TOWER_MAX_WAVE = 30;

export interface TowerEntry {
  nickname: string;
  score: number;
  level: number;
  wave: number;
  characterClass: string;
  title?: string;
  timestamp: number;
  uid?: string;
}

export function towerScore(level: number, wave: number): number {
  return level * 100 + wave;
}

export function validateTowerSubmission(body: unknown, now: number): { entry: TowerEntry } | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'invalid body' };
  const b = body as Record<string, unknown>;
  if (!isInt(b.level) || b.level < 1 || b.level > TOWER_MAX_LEVEL) return { error: 'invalid level' };
  if (!isInt(b.wave) || b.wave < 1 || b.wave > TOWER_MAX_WAVE) return { error: 'invalid wave' };
  const characterClass = String(b.characterClass ?? '');
  if (!(LB_CLASSES as readonly string[]).includes(characterClass)) return { error: 'invalid class' };
  const nickname = String(b.nickname ?? '').trim().slice(0, 12) || '익명 모험가';
  const title = String(b.title ?? '').trim().slice(0, 20);
  return {
    entry: {
      nickname, score: towerScore(b.level, b.wave), level: b.level, wave: b.wave, characterClass,
      ...(title && { title }), timestamp: now,
    },
  };
}

/**
 * 계정마다 최고 기록 하나 — 새 기록이 더 낮으면 예전 것을 둔다. 점수 내림차순, 같으면 먼저 낸 쪽.
 * 계정은 uid로 가린다(닉네임도 계정마다 고정이지만 uid가 확실하다). uid가 없던 예전 기록은 닉네임으로.
 */
export function mergeBest<T extends { score: number; timestamp: number; nickname: string; uid?: string }>(
  entries: T[], entry: T, max: number,
): { list: T[]; kept: T } {
  const who = (e: T) => e.uid ?? `nick:${e.nickname}`;
  const prev = entries.find((e) => who(e) === who(entry));
  const kept = prev && prev.score >= entry.score ? prev : entry;
  const list = entries.filter((e) => who(e) !== who(entry)).concat(kept);
  list.sort((a, b) => b.score - a.score || a.timestamp - b.timestamp);
  return { list: list.slice(0, max), kept };
}
export const mergeTowerEntry = mergeBest<TowerEntry>;

/** 목록 응답에서 uid를 뺀다 */
export function publicEntries<T extends { uid?: string }>(entries: T[]): Omit<T, 'uid'>[] {
  return entries.map(({ uid: _uid, ...rest }) => rest);
}
