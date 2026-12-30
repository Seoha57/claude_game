// 주간 업데이트 일정 (2026-12-04) — 처음엔 직업 셋·등반 A0~A5로 출시하고, 매주 하나씩 연다.
// 앱이 운영 사이트를 그대로 띄우므로(capacitor.config.ts) 날짜만 되면 웹·앱 모두 저절로 열린다. 배포할 필요 없다.
//
//   LAUNCH_AT   출시 시각. 비워 두면(null) 언제나 PRELAUNCH_STAGE 단계 — 출시일이 정해지면 여기만 적는다.
//   RELEASES    주차마다 새로 여는 것. N주차는 LAUNCH_AT + 7×(N-1)일에 열린다.
//
// 모두 같은 단계다(테스터도 예외 없음): 리더보드·오늘의 도전을 공정하게. 진행 중인 런은 막지 않는다.
// 안 나온 직업은 캐릭터 선택에 실루엣과 "?"로, 등반·모드는 "다음 업데이트"로 보인다.
// 나온 뒤에도 원래 해금 조건(직업은 런 N번, 모드는 등반 A3 클리어, 등반은 한 단계씩)은 그대로 걸린다.
//
// 자동 점검(e2e·봇·휴대폰 점검·스토어 그림)은 ALL_CONTENT_KEY를 세워 전부 연다. 단위 테스트는
// test-setup.ts에서 setReleaseOverride('all')로 연다. 시뮬은 화면을 거치지 않아 상관없다.
import type { CharacterClass } from './types';
import { t, getLang } from './i18n';
import type { GameMode } from './mode-unlocks';
import { PATCH_NOTES, type BalanceChange } from './content/patch-notes';

/** 출시 시각 (ISO, 한국 시간이면 +09:00). null이면 출시 전 — PRELAUNCH_STAGE까지만. */
export const LAUNCH_AT: string | null = null;

/** 출시 시각을 정하기 전에 열어 둘 단계(0 = 1주차). 비공개 테스트를 월요일(12-07)부터 돌려서 2주차(총잡이·A6~A7)를
 *  미리 열었다 (2026-12-11). 출시 시각을 정한 뒤에도 이 아래로는 내려가지 않는다 — LAUNCH_AT을 적을 때 이 값을 같이 본다. */
export const PRELAUNCH_STAGE = 1;

/** 출시 시각을 정하기 전이라도 날짜가 되면 여는 단계 (2026-12-15) — 2주차를 12-11에 열었으니 일주일 뒤 12-18에 3주차
 *  (공학자·무한 던전). 정식 출시 전 비공개 테스트에서도 매주 하나씩 열리는 흐름을 이어 간다. LAUNCH_AT을 적은 뒤에도
 *  여기서 연 단계 아래로는 내려가지 않는다. 다음 주차를 미리 정하면 여기에 한 줄 더한다. */
/** 정식 출시(플레이 스토어 프로덕션, 한국 시간). 실제 광고(ads.ts)·별점 부탁(rate-app.ts)이 이때부터.
 *  서버는 따로 적는다 — functions/_lib/leaderboard.ts LB_LAUNCH_AT (같은지 lb-mine.test.ts가 본다) */
export const OFFICIAL_LAUNCH_AT = Date.parse('2026-12-31T00:00:00+09:00');

export const PRELAUNCH_OPENS: { stage: number; at: string }[] = [
  { stage: 2, at: '2026-12-18T00:00:00+09:00' },
  // 4주차(마법사·A8~A10) — 12-18 공개를 운영 서버에서 확인한 뒤 이어서 (2026-12-18)
  { stage: 3, at: '2026-12-25T00:00:00+09:00' },
  // 5주차(도적·시련의 탑) — 12-25 공개를 운영 서버에서 확인한 뒤 이어서 (2026-12-28, 1-1로 정했다가 같은 날 12-31로 당김). 이날 플레이 스토어 정식 출시도 같이 —
  // 리더보드 새 판(functions/_lib/leaderboard.ts LB_LAUNCH_AT)·실제 광고(ads.ts ADS_LIVE_AT)가 같은 시각에 바뀐다.
  { stage: 4, at: '2026-12-31T00:00:00+09:00' },
  // 6주차(정령술사·새 유물 여덟) — 매주 목요일 흐름대로 (2026-12-28에 정함)
  { stage: 5, at: '2027-01-07T00:00:00+09:00' },
  // 7주차(갬블러·새 이벤트 여섯)
  { stage: 6, at: '2027-01-14T00:00:00+09:00' },
  // 8~10주차(혈술사 · 방패기사 · 새 적과 챕터 2 새 보스) — 같은 목요일 흐름 (2026-12-30에 정함). 다음은 11주차 새 카드
  { stage: 7, at: '2027-01-21T00:00:00+09:00' },
  { stage: 8, at: '2027-01-28T00:00:00+09:00' },
  { stage: 9, at: '2027-02-04T00:00:00+09:00' },
  // 11~16주차(직업별 새 카드 · 오늘의 도전 새 제약 · 음유시인 · 두 번째 시작 · 2챕터 갈림길 · 4챕터 새 적) — 같은 목요일 흐름
  // (2026-12-30에 정함). 만들어 둔 것은 16주차가 마지막이다
  { stage: 10, at: '2027-02-11T00:00:00+09:00' },
  { stage: 11, at: '2027-02-18T00:00:00+09:00' },
  { stage: 12, at: '2027-02-25T00:00:00+09:00' },
  { stage: 13, at: '2027-03-04T00:00:00+09:00' },
  { stage: 14, at: '2027-03-11T00:00:00+09:00' },
  { stage: 15, at: '2027-03-18T00:00:00+09:00' },
];

/** 출시 전 일정만 본 단계: PRELAUNCH_STAGE와 날짜가 지난 PRELAUNCH_OPENS 중 큰 것 */
export function prelaunchStage(now = Date.now()): number {
  return PRELAUNCH_OPENS.reduce((m, o) => (Date.parse(o.at) <= now ? Math.max(m, o.stage) : m), PRELAUNCH_STAGE);
}

export interface ReleaseStep {
  classes?: CharacterClass[];
  /** 이 주차부터 고를 수 있는 가장 높은 등반 */
  maxAscension?: number;
  modes?: GameMode[];
  /** 이 주차부터 조우 표에 나오는 적 (도감에도 이때부터 보인다) */
  enemies?: string[];
  /** 이 주차부터 보상·상점에 나오는 유물. 두 유물이 다 나와야 그 시너지도 나온다 */
  relics?: string[];
  /** 이 주차부터 지도 "?"에 나오는 이벤트 (직업 전용 이벤트는 그 직업이 열리면 같이 나와서 여기 안 적는다) */
  events?: string[];
  /** 이 주차부터 보상·상점에 나오는 카드 (도감에도 이때부터 보인다) */
  cards?: string[];
  /** 이 주차부터 오늘의 도전에 나오는 제약 (daily.ts CONSTRAINTS의 id) */
  dailyRules?: string[];
  /** 이 주차부터 직업마다 두 번째 시작 (content/alt-starts.ts) */
  altStarts?: boolean;
  /** 이 주차부터 2챕터 갈림길 (run/regions.ts) */
  regions?: boolean;
}

/** RELEASES[0]이 출시(1주차). 뒤로 갈수록 앞의 것에 더해진다. */
export const RELEASES: ReleaseStep[] = [
  { classes: ['swordmaster', 'fighter', 'priest'], maxAscension: 5, modes: ['daily', 'challenge', 'leaderboard'] },
  { classes: ['gunner'], maxAscension: 7 },
  { classes: ['engineer'], modes: ['endless'] },
  { classes: ['magician'], maxAscension: 10 },
  { classes: ['thief'], modes: ['tower'] },
  // 6주차에 새 유물 여덟과 그것을 잇는 시너지 다섯도 같이 (2026-12-08 추가). 직업 하나만 열던 주라 비어 있었고,
  // 유물은 모든 직업이 같이 쓰니 이미 하던 직업에도 새로 해 볼 게 생긴다.
  { classes: ['summoner'], relics: ['whetstone', 'pocket_watch', 'field_rations', 'vampire_fang', 'chain_link', 'toxic_vial',
    'phoenix_ash', 'temperance_charm'] },
  // 7주차에 새 이벤트 여섯도 같이 (2026-12-08 추가). 직업 하나만 열던 주라 비어 있었다.
  { classes: ['gambler'], events: ['bat_cave', 'blood_moon_altar', 'slime_pool', 'clockmaker', 'herbalist_hut', 'old_veteran'] },
  { classes: ['blood_mage'] },
  // 9주차(2026-12-08 추가): 8주차까지는 출시 전에 만든 것을 여는 일정이고, 방패기사가 첫 새 콘텐츠다.
  { classes: ['knight'] },
  // 10주차(2026-12-08 추가): 직업이 열한 개가 되니 "같은 적을 또 만난다"가 먼저 지겨워진다. 챕터마다 일반 둘·엘리트 하나.
  // 챕터 2 새 보스 시계탑 파수꾼(2026-12-09)도 여기 — 처음엔 12주차에 혼자 두었는데 보스 하나로는 한 주 업데이트로 약했다.
  { enemies: ['bat_swarm', 'powder_goblin', 'bog_witch', 'chain_jailer', 'mimic_chest', 'slime_lord', 'slime_spawn',
    'hex_doll', 'shade_assassin', 'blood_moon_hunter', 'clockwork_warden'] },
  // 11주차(2026-12-09 추가): 직업마다 새 카드 둘(고급 하나·희귀 하나). 새 직업이 더 없으니 이미 하던 직업에 새 조합을.
  { cards: [
    'quick_draw', 'final_flash', 'f_straight_punch', 'f_hundred_fists', 'p_grace_strike', 'p_communion',
    'g_covering_fire', 'g_overload_shot', 'm_flame_veil', 'm_meteor', 't_initiative', 't_blade_flurry',
    's_soul_tribute', 's_spirit_king', 'n_sync_fire', 'n_drone_squadron', 'b_bait_hand', 'b_credit_bet',
    'v_open_veins', 'v_blood_verdict', 'k_immovable', 'k_gatebreaker',
  ] },
  // 12주차(2026-12-09 추가): 오늘의 도전 새 제약 다섯 — 시작 골드·유물·물약, 적 금속화, 매 전투 재생.
  { dailyRules: ['gold_rush', 'treasure_hunt', 'alchemist', 'iron_legion', 'second_wind'] },
  // 다음 주(2026-12-10 추가): 12번째 직업 음유시인 — 일정이 비어 매주 열리는 흐름이 끊기던 자리.
  { classes: ['bard'] },
  // 그 뒤(2026-12-30 추가): 직업마다 두 번째 시작 — 덱과 유물이 다른 시작 열둘
  { altStarts: true, relics: ['riposte_hilt', 'snipers_scope', 'bramble_band', 'undying_ember', 'verdict_scripture', 'shuriken_pouch',
    'offering_altar', 'manual_controller', 'roulette_ball', 'blood_bell', 'cavalry_lance', 'wind_chime'] },
  // 2챕터 갈림길 — 지역 둘, 새 적 일곱(보스 하나), 지역 이벤트 넷
  { regions: true, enemies: ['smelter', 'tunnel_borer', 'press_golem', 'furnace_lord', 'ink_tendril', 'candle_scribe', 'sealed_librarian'],
    events: ['cooling_forge', 'chained_miners', 'forbidden_shelf', 'blank_page'] },
  // 진엔딩 챕터 채우기 — 4챕터 새 적 다섯과 그곳에만 나오는 이벤트 셋
  { enemies: ['memory_eater', 'gravity_shard', 'inverted_pilgrim', 'grave_star_sentry', 'nameless_king'],
    events: ['starlight_well', 'echo_of_self', 'last_campfire'] },
];

export const ALL_CONTENT_KEY = 'dod_all_content';
const WEEK_MS = 7 * 86_400_000;

let override: 'all' | number | null = null;
/** 테스트용: 'all'이면 전부, 숫자면 그 단계(0부터), null이면 일정대로 */
export function setReleaseOverride(v: 'all' | number | null): void { override = v; }

/** 점검용(tools/release-check.mjs): 내 컴퓨터(localhost)에서만 localStorage로 출시 시각을 바꿔 주차 넘김을 본다.
 *  운영·개발 서버 주소에서는 읽지 않는다 — 플레이어가 미리 열지 못하게. */
const LAUNCH_TEST_KEY = 'dod_launch_at';
function launchOverride(): string | null {
  try {
    const h = typeof location !== 'undefined' ? location.hostname : '';
    if (h !== 'localhost' && h !== '127.0.0.1') return null;
    return localStorage.getItem(LAUNCH_TEST_KEY);
  } catch { return null; }
}

function launchMs(): number | null {
  const at = launchOverride() ?? LAUNCH_AT;
  return at ? Date.parse(at) : null;
}

/** 이 시각에 열려 있는 단계 (0 = 출시). 시계·덮어쓰기 없이 일정만 본다. */
export function scheduledStage(now = Date.now()): number {
  const l = launchMs();
  const pre = Math.min(RELEASES.length - 1, prelaunchStage(now));
  if (l === null || now < l) return pre;
  return Math.min(RELEASES.length - 1, Math.max(pre, Math.floor((now - l) / WEEK_MS)));
}

/** 운영 사이트 주소 — 개발 서버(아래)와 가르는 기준 */
export const PRODUCTION_HOST = 'deck-of-dungeon.pages.dev';

/** 개발 서버(2026-12-04): Cloudflare Pages가 main 말고 다른 가지(dev 등)를 올리는 미리보기 주소
 *  dev.deck-of-dungeon.pages.dev. 코드는 운영과 같고, 주소만 보고 전부 연다. 리더보드에는 올리지 않는다
 *  (서버 functions/_lib/leaderboard.ts isDevHost도 막는다). 앱(Capacitor)은 운영 주소를 띄우므로 해당 없다. */
export function isDevChannel(host: string = typeof location !== 'undefined' ? location.hostname : ''): boolean {
  return host.endsWith(`.${PRODUCTION_HOST}`);
}

/** 전부 열린 상태(테스트 'all'·개발 서버·자동 점검 깃발) — 이때는 "새 업데이트" 알림·NEW를 띄우지 않는다 */
export function isAllContent(): boolean { return allContent(); }

function allContent(): boolean {
  if (override === 'all') return true;
  if (override !== null) return false;
  if (isDevChannel()) return true;
  try { return localStorage.getItem(ALL_CONTENT_KEY) === '1'; } catch { return false; }
}

/** 지금 단계. 전부 열린 상태면 마지막 단계 */
export function currentStage(now = Date.now()): number {
  if (allContent()) return RELEASES.length - 1;
  if (typeof override === 'number') return Math.max(0, Math.min(RELEASES.length - 1, override));
  return scheduledStage(now);
}

function stepsUpTo(stage: number): ReleaseStep[] {
  return RELEASES.slice(0, stage + 1);
}

/** 그 직업·모드가 처음 나오는 단계. 일정에 없으면 0(처음부터) */
function stageOfClass(cls: CharacterClass): number {
  const i = RELEASES.findIndex((r) => r.classes?.includes(cls));
  return i < 0 ? 0 : i;
}
function stageOfMode(mode: GameMode): number {
  const i = RELEASES.findIndex((r) => r.modes?.includes(mode));
  return i < 0 ? 0 : i;
}

export function isClassReleased(cls: CharacterClass, now = Date.now()): boolean {
  return currentStage(now) >= stageOfClass(cls);
}

export function isModeReleased(mode: GameMode, now = Date.now()): boolean {
  return currentStage(now) >= stageOfMode(mode);
}

/** 주차 일정으로 지금까지 열린 적 (출시 때부터 있던 적은 빼고) */
export function releasedScheduledEnemies(now = Date.now()): string[] {
  return stepsUpTo(currentStage(now)).flatMap((r) => r.enemies ?? []);
}

/** 일정에 없는 유물은 처음부터 나온다 */
export function isRelicReleased(id: string, now = Date.now()): boolean {
  const i = RELEASES.findIndex((r) => r.relics?.includes(id));
  return i < 0 || currentStage(now) >= i;
}

/** 그날 오늘의 도전에 나올 수 있는 제약인가. 오늘의 도전은 모두에게 같아야 해서 덮어쓰기(다 열기·테스트)를
 *  보지 않고 일정만 본다 — scheduledClasses와 같다. 일정에 없는 제약은 처음부터 나온다. */
export function isDailyRuleReleased(id: string, now: number): boolean {
  const i = RELEASES.findIndex((r) => r.dailyRules?.includes(id));
  return i < 0 || scheduledStage(now) >= i;
}

/** 일정으로만 본 유물 출시 — 오늘의 도전 시작 유물처럼 모두에게 같아야 하는 곳에서 쓴다 */
export function isRelicScheduled(id: string, now: number): boolean {
  const i = RELEASES.findIndex((r) => r.relics?.includes(id));
  return i < 0 || scheduledStage(now) >= i;
}

/** 일정에 없는 카드는 처음부터 나온다 */
export function isCardReleased(id: string, now = Date.now()): boolean {
  const i = RELEASES.findIndex((r) => r.cards?.includes(id));
  return i < 0 || currentStage(now) >= i;
}

/** 직업마다 두 번째 시작이 나왔나 */
export function isAltStartReleased(now = Date.now()): boolean {
  const i = RELEASES.findIndex((r) => r.altStarts);
  return i < 0 || currentStage(now) >= i;
}

/** 2챕터 갈림길이 나왔나 */
export function isRegionReleased(now = Date.now()): boolean {
  const i = RELEASES.findIndex((r) => r.regions);
  return i < 0 || currentStage(now) >= i;
}

/** 일정에 없는 이벤트는 처음부터 나온다 */
export function isEventReleased(id: string, now = Date.now()): boolean {
  const i = RELEASES.findIndex((r) => r.events?.includes(id));
  return i < 0 || currentStage(now) >= i;
}

/** 일정에 없는 적은 처음부터 나온다 */
export function isEnemyReleased(id: string, now = Date.now()): boolean {
  const i = RELEASES.findIndex((r) => r.enemies?.includes(id));
  return i < 0 || currentStage(now) >= i;
}

/** 조우 표에서 아직 안 나온 적이 낀 조합을 뺀다. 안 나온 적이 없으면 표를 그대로 돌려준다 —
 *  그래야 출시 전 단계에서 같은 시드가 예전과 같은 전투를 낸다. */
export function releasedEncounters(table: string[][], now = Date.now()): string[][] {
  const out = table.filter((ids) => ids.every((id) => isEnemyReleased(id, now)));
  return out.length === table.length ? table : out;
}

/** 지금 고를 수 있는 가장 높은 등반 */
export function releasedMaxAscension(now = Date.now()): number {
  let m = 0;
  for (const r of stepsUpTo(currentStage(now))) if (r.maxAscension !== undefined) m = r.maxAscension;
  return m;
}

/** 오늘의 도전처럼 모두에게 같아야 하는 곳 — 덮어쓰기 없이 그 시각의 일정만 본다 */
export function scheduledClasses(now: number): CharacterClass[] {
  return stepsUpTo(scheduledStage(now)).flatMap((r) => r.classes ?? []);
}

/** 그 단계가 열리는 시각. 출시 전 날짜(PRELAUNCH_OPENS)가 있으면 그 날짜, 없으면 출시일 기준. 둘 다 없으면 null */
export function stageOpensAt(stage: number): Date | null {
  const pre = PRELAUNCH_OPENS.find((o) => o.stage === stage);
  const l = launchMs();
  const fromLaunch = l === null ? null : l + stage * WEEK_MS;
  if (pre) { const p = Date.parse(pre.at); return new Date(fromLaunch === null ? p : Math.min(p, fromLaunch)); }
  return fromLaunch === null ? null : new Date(fromLaunch);
}
export function classOpensAt(cls: CharacterClass): Date | null { return stageOpensAt(stageOfClass(cls)); }
export function modeOpensAt(mode: GameMode): Date | null { return stageOpensAt(stageOfMode(mode)); }
/** 이 등반이 처음 열리는 단계가 여는 시각 */
export function ascensionOpensAt(level: number): Date | null {
  const i = RELEASES.findIndex((r) => (r.maxAscension ?? -1) >= level);
  return i < 0 ? null : stageOpensAt(i);
}

/** 안 나온 직업·모드를 나오는 순서대로 */
export function upcomingClasses(now = Date.now()): CharacterClass[] {
  const s = currentStage(now);
  return RELEASES.slice(s + 1).flatMap((r) => r.classes ?? []);
}

/** 안 나온 것에 붙이는 말: 날짜가 정해졌으면 "12월 18일 추가", 아니면 바로 다음 단계는 "다음 업데이트에 추가", 그 뒤는 "곧 추가" */
function releaseLabel(stage: number, now: number): string {
  const at = stageOpensAt(stage);
  if (at) {
    if (getLang() === 'en') return `${t('추가 예정')} ${at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'Asia/Seoul' })}`;
    const kst = new Date(at.getTime() + 9 * 3_600_000);
    return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일 추가`;
  }
  return stage === currentStage(now) + 1 ? t('다음 업데이트에 추가') : t('곧 추가');
}
export function classReleaseLabel(cls: CharacterClass, now = Date.now()): string { return releaseLabel(stageOfClass(cls), now); }
export function modeReleaseLabel(mode: GameMode, now = Date.now()): string { return releaseLabel(stageOfMode(mode), now); }
export function ascensionReleaseLabel(level: number, now = Date.now()): string {
  const i = RELEASES.findIndex((r) => (r.maxAscension ?? -1) >= level);
  return releaseLabel(i < 0 ? RELEASES.length : i, now);
}

/** 그 직업이 나오는 단계 (0 = 출시 때부터) */
export function classReleaseStage(cls: CharacterClass): number { return stageOfClass(cls); }

// ── 새 업데이트 알림 (2026-12-04) ──
// 날짜가 되면 소리 없이 열려서, 캐릭터 선택에 들어가 봐야 새 직업을 알았다. 지난번에 본 단계를 적어 두고,
// 그 뒤로 열린 것을 제목 화면에 한 번 알린다. 처음 켠 사람은 지금 단계를 적기만 한다(전부 새것이라 알릴 게 없다).
export const SEEN_STAGE_KEY = 'dod_seen_stage';

export interface UpdateNews {
  classes: CharacterClass[];
  modes: GameMode[];
  /** 이번에 새로 열린 등반 범위 (없으면 null) */
  ascension: { from: number; to: number } | null;
  enemies: string[];
  relics: string[];
  events: string[];
  cards: string[];
  dailyRules: string[];
  /** 두 번째 시작이 새로 열렸나 */
  altStarts: boolean;
  /** 2챕터 갈림길이 새로 열렸나 */
  regions: boolean;
  /** 지난번에 본 뒤로 바뀐 카드·유물 숫자 (content/patch-notes.ts) */
  balance: BalanceChange[];
}

/** 마지막으로 본 밸런스 조정 묶음 id (PATCH_NOTES[].id) */
export const SEEN_PATCH_KEY = 'dod_seen_patch';

function readSeen(): number | null {
  try {
    const v = localStorage.getItem(SEEN_STAGE_KEY);
    return v === null ? null : Number(v);
  } catch { return null; }
}

/** 지난번에 본 뒤로 새로 열린 것. 알릴 게 없으면 null */
export function pendingUpdateNews(now = Date.now()): UpdateNews | null {
  if (allContent()) return null;
  const cur = currentStage(now);
  const seen = readSeen();
  if (seen === null || !Number.isFinite(seen)) { markUpdateSeen(now); return null; }
  const balance = pendingBalance(seen, now);
  if (cur <= seen && balance.length === 0) return null;
  const before = stepsUpTo(seen);
  const added = RELEASES.slice(seen + 1, Math.max(seen, cur) + 1);
  let prevAsc = 0;
  for (const r of before) if (r.maxAscension !== undefined) prevAsc = r.maxAscension;
  let newAsc = prevAsc;
  for (const r of added) if (r.maxAscension !== undefined) newAsc = r.maxAscension;
  return {
    classes: added.flatMap((r) => r.classes ?? []),
    modes: added.flatMap((r) => r.modes ?? []),
    ascension: newAsc > prevAsc ? { from: prevAsc + 1, to: newAsc } : null,
    enemies: added.flatMap((r) => r.enemies ?? []),
    relics: added.flatMap((r) => r.relics ?? []),
    events: added.flatMap((r) => r.events ?? []),
    cards: added.flatMap((r) => r.cards ?? []),
    dailyRules: added.flatMap((r) => r.dailyRules ?? []),
    altStarts: added.some((r) => r.altStarts),
    regions: added.some((r) => r.regions),
    balance,
  };
}

/** 아직 안 본 밸런스 조정. 지난번에 이미 나와 있던 직업의 카드·지금 나와 있는 유물만 — 처음 나온 직업은 바뀌기 전을 모른다 */
function pendingBalance(seenStage: number, now: number): BalanceChange[] {
  let lastSeen: string | null = null;
  try { lastSeen = localStorage.getItem(SEEN_PATCH_KEY); } catch { /* ignore */ }
  const from = lastSeen === null ? 0 : PATCH_NOTES.findIndex((p) => p.id === lastSeen) + 1;
  // 오래 안 들어온 사람에게는 같은 카드·직업이 여러 묶음에 걸쳐 나온다(검사 HP 76→80, 다시 80→85). 지금 값은 정의에서
  // 읽으니 가장 오래된 "바뀌기 전"만 남겨 한 줄로 76 → 85를 보인다. 방향은 마지막 묶음 것을 쓴다.
  const seen = new Map<string, BalanceChange>();
  for (const c of PATCH_NOTES.slice(from).flatMap((p) => p.balance)) {
    if (!(c.kind === 'class' ? stageOfClass(c.id as CharacterClass) <= seenStage
      : c.kind === 'card' ? (c.cls ? stageOfClass(c.cls) <= seenStage : true) && isCardReleased(c.id, now) : isRelicReleased(c.id, now))) continue;
    const key = `${c.kind}:${c.id}`;
    const first = seen.get(key);
    seen.set(key, first ? { ...first, dir: first.dir === c.dir ? c.dir : 'change' } : c);
  }
  return [...seen.values()];
}

export function markUpdateSeen(now = Date.now()): void {
  if (allContent()) return;
  try {
    localStorage.setItem(SEEN_STAGE_KEY, String(currentStage(now)));
    if (PATCH_NOTES.length) localStorage.setItem(SEEN_PATCH_KEY, PATCH_NOTES[PATCH_NOTES.length - 1].id);
  } catch { /* ignore */ }
}
