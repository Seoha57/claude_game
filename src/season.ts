// 기간 한정 계절 장식 (2026-12-22) — 날짜만 보고 저절로 켜지고 꺼진다. 배포할 필요 없다.
// 지금은 겨울 축제(크리스마스~새해) 하나: 제목 화면 눈, 보물 고블린 산타 모자, 런마다 한 번 "선물 상자" 이벤트.
// 날짜는 한국 시간으로 본다(release.ts 출시 일정과 같다) — 오늘의 도전이 모두에게 같아야 한다.
import { t } from './i18n';
import { isDevChannel } from './release';

export type SeasonId = 'winter';

export interface SeasonDef {
  id: SeasonId;
  /** 켜지는 날(포함)·꺼지는 날(포함), 한국 시간 월·일. 해를 넘기면 끝이 시작보다 앞선다 */
  from: [number, number];
  to: [number, number];
  /** 런마다 첫 이벤트 칸에 한 번 나오는 이벤트 (content/events.ts) */
  eventId: string;
  readonly name: string;
}

export const SEASONS: SeasonDef[] = [
  { id: 'winter', from: [12, 22], to: [1, 1], eventId: 'winter_gift', get name() { return t('겨울 축제'); } },
];

const KST_MS = 9 * 3600 * 1000;

function kstMonthDay(now: number): [number, number] {
  const d = new Date(now + KST_MS);
  return [d.getUTCMonth() + 1, d.getUTCDate()];
}

function inRange(md: [number, number], from: [number, number], to: [number, number]): boolean {
  const v = md[0] * 100 + md[1];
  const a = from[0] * 100 + from[1];
  const b = to[0] * 100 + to[1];
  return a <= b ? v >= a && v <= b : v >= a || v <= b;
}

let override: SeasonId | 'off' | null = null;
/** 테스트·시뮬용 — 날짜와 상관없이 켜거나 끈다. null이면 날짜를 본다 */
export function setSeasonOverride(v: SeasonId | 'off' | null): void { override = v; }

const PREVIEW_KEY = 'dod_season';
/** localhost·개발 서버에서만 — 기간이 아니어도 미리 보려고 localStorage dod_season=winter|off */
function previewOverride(): string | null {
  try {
    const h = typeof location !== 'undefined' ? location.hostname : '';
    if (h !== 'localhost' && h !== '127.0.0.1' && !isDevChannel(h)) return null;
    return localStorage.getItem(PREVIEW_KEY);
  } catch { return null; }
}

export function activeSeason(now = Date.now()): SeasonDef | null {
  const o = override ?? previewOverride();
  if (o === 'off') return null;
  if (o) return SEASONS.find((s) => s.id === o) ?? null;
  const md = kstMonthDay(now);
  return SEASONS.find((s) => inRange(md, s.from, s.to)) ?? null;
}

/** "1월 1일까지" — 제목 화면 배지 */
export function seasonUntilText(s: SeasonDef): string {
  return t('{m}월 {d}일까지').replace('{m}', String(s.to[0])).replace('{d}', String(s.to[1]));
}

/** 계절 이벤트 id 전부 — 평소 이벤트 뽑기에서 뺀다 */
export const SEASON_EVENT_IDS = new Set(SEASONS.map((s) => s.eventId));
