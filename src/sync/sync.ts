// ─────────────────────────────────────────────────────────────────
// 클라우드 동기화 모듈
//
// 페어링: PC에서 "동기화 시작" → /api/sync/create로 코드 받음
//         폰에서 "코드 입력" → /api/sync/pair로 자격증명 + 클라우드 데이터 수령
//
// 페어링 후: localStorage에 credentials({userId, secret}) 저장.
//           앱 시작 시 pull → merge → push.
//           이벤트(코덱·도전과제·통계·세이브 변경) 시 1분에 한 번으로 묶어 push.
//           visibilitychange 'visible' 시 pull.
// ─────────────────────────────────────────────────────────────────
import { isDevChannel } from '../release';

// 개발 서버(release.ts isDevChannel)에서는 클라우드에 올리지도 받지도 않는다 (2026-12-04).
// 개발 서버는 모든 직업·A10이 열려 있어서, 운영 계정으로 로그인해 하면 그 기록(전적·숙련도·업적·도감)이
// 운영 계정의 클라우드 세이브에 섞였다. 개발 서버 진행은 그 브라우저에만 남는다.

const CREDS_KEY = 'dod_sync_creds';
const VERSION_KEY = 'dod_sync_version'; // last known server version
const LAST_SYNC_KEY = 'dod_sync_lastat'; // last successful sync timestamp

// 어느 기기에서든 한 번 봤으면 본 것 (합칠 때 OR)
const SEEN_FLAGS = ['dod_tut_combat', 'dod_tut_knight', 'dod_tut_bard', 'dod_tut_rest', 'dod_tut_reward', 'dod_rebrand_seen', 'dod_hand_swiped', 'dod_map_pin_hint', 'dod_status_intro_off'];

// localStorage keys to sync
const SYNC_KEYS = [
  'dod_stats',
  'dod_audio',
  'dod_codex',
  'dod_ascension',
  'dod_achievements',
  'dod_save',
  'dod_daily',
  'dod_history',
  // 시련의 탑 (src/tower.ts) — 저장한 덱과 깬 단계
  'dod_saved_decks',
  'dod_tower_best',
  // 무한 던전 최고 웨이브 — 칭호·카드 프레임이 본다 (2026-12-30, 전엔 기기를 바꾸면 사라졌다)
  'dod_endless_best',
  // 이룬 첫 모험 과제 (src/first-quests.ts)
  'dod_first_quests',
  // 한 번 본 안내. 예전엔 기기마다 따로 남아서 기종을 바꿔 접속할 때마다 튜토리얼이 다시 떴다.
  ...SEEN_FLAGS,
];

export interface SyncCredentials {
  userId: string;
  secret: string;
}

export interface SyncSnapshot {
  // Map of key → JSON-decoded value (or null if absent)
  // updatedAt holds when this snapshot was captured (client clock)
  store: Record<string, unknown>;
  updatedAt: number;
}

// ── Credentials ─────────────────────────────────────────────────
export function getCredentials(): SyncCredentials | null {
  try {
    const raw = localStorage.getItem(CREDS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SyncCredentials;
  } catch {
    return null;
  }
}

export function setCredentials(creds: SyncCredentials): void {
  try { localStorage.setItem(CREDS_KEY, JSON.stringify(creds)); } catch { /* ignore */ }
}

export function clearCredentials(): void {
  try {
    localStorage.removeItem(CREDS_KEY);
    localStorage.removeItem(VERSION_KEY);
    localStorage.removeItem(LAST_SYNC_KEY);
  } catch { /* ignore */ }
}

export function isLinked(): boolean {
  return getCredentials() !== null;
}

export function getLastSyncAt(): number | null {
  try {
    const raw = localStorage.getItem(LAST_SYNC_KEY);
    return raw ? Number(raw) : null;
  } catch { return null; }
}

function setStoredVersion(v: number): void {
  try { localStorage.setItem(VERSION_KEY, String(v)); } catch { /* ignore */ }
}

function setLastSyncAt(t: number): void {
  try { localStorage.setItem(LAST_SYNC_KEY, String(t)); } catch { /* ignore */ }
}

// ── Snapshot serialization ───────────────────────────────────────
export function captureLocal(): SyncSnapshot {
  const store: Record<string, unknown> = {};
  for (const key of SYNC_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      store[key] = raw ? JSON.parse(raw) : null;
    } catch {
      store[key] = null;
    }
  }
  return { store, updatedAt: Date.now() };
}

export function applySnapshot(snap: SyncSnapshot): void {
  for (const key of SYNC_KEYS) {
    const val = snap.store[key];
    try {
      if (val === null || val === undefined) {
        // Don't aggressively delete — only set if remote actually has a value.
        // This avoids wiping local on first sync if remote is partial.
        continue;
      }
      localStorage.setItem(key, JSON.stringify(val));
    } catch { /* ignore */ }
  }
  // Notify the rest of the app that on-disk state changed
  window.dispatchEvent(new CustomEvent('dod:sync-applied'));
}

// ── Merge (additive, never destructive) ──────────────────────────
export function mergeSnapshots(local: SyncSnapshot, remote: SyncSnapshot): SyncSnapshot {
  const out: SyncSnapshot = {
    store: { ...local.store },
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
  };
  for (const key of SYNC_KEYS) {
    const l = local.store[key];
    const r = remote.store[key];
    out.store[key] = mergeKey(key, l, r);
  }
  return out;
}

function mergeKey(key: string, local: unknown, remote: unknown): unknown {
  if (SEEN_FLAGS.includes(key)) return local || remote ? 1 : null;
  if (local == null) return remote ?? null;
  if (remote == null) return local;

  switch (key) {
    case 'dod_codex':
      return mergeCodex(local, remote);
    case 'dod_achievements':
      return mergeAchievements(local, remote);
    case 'dod_stats':
      return mergeStats(local, remote);
    case 'dod_saved_decks':
      return mergeSavedDecks(local, remote);
    case 'dod_tower_best':
    case 'dod_endless_best':
    case 'dod_ascension':
      // 가장 높이 간 기록 — 큰 쪽. 탑은 2026-12-30까지 클라우드 쪽이 늘 이겨서, 끊긴 채 깬 단계가 되돌아갔다
      return Math.max(Number(local) || 0, Number(remote) || 0);
    case 'dod_save':
      return mergeSave(local, remote);
    case 'dod_daily':
      return mergeDaily(local, remote);
    case 'dod_history':
      return mergeHistory(local, remote);
    case 'dod_first_quests':
      return Array.isArray(local) && Array.isArray(remote) ? [...new Set([...local, ...remote])] : local;
    case 'dod_audio':
    default:
      // Last-write-wins for prefs — both are recent snapshots, pick remote if
      // it appears newer (we don't track per-key timestamps; this is fine).
      return remote;
  }
}

/**
 * 시련의 탑 저장 덱 — 칸마다 따로 (2026-12-30). 전에는 클라우드 쪽이 통째로 이겨서, 연결이 끊긴 채 저장한 덱이
 * 다시 연결되면 사라졌다. 같은 덱이면 더 자란 쪽, 다른 덱이면 나중에 저장한(지운) 쪽을 남긴다.
 */
function mergeSavedDecks(local: any, remote: any): any {
  if (!Array.isArray(local)) return remote;
  if (!Array.isArray(remote)) return local;
  const at = (d: any) => Number(d?.savedAt ?? d?.deletedAt ?? 0);
  return Array.from({ length: Math.max(local.length, remote.length) }, (_, i) => {
    const l = local[i], r = remote[i];
    if (!l || !r) return l ?? r ?? null;
    if (l.id && l.id === r.id) {
      const more = (r.grown?.length ?? 0) > (l.grown?.length ?? 0) ? r : l;
      const best = Math.max(l.best ?? 0, r.best ?? 0);
      return best > 0 ? { ...more, best } : more;
    }
    return at(r) > at(l) ? r : l;
  });
}

// Run history: union by entry id, sort by timestamp desc, cap at 30
function mergeHistory(local: any, remote: any): any {
  if (!local) return remote;
  if (!remote) return local;
  const byId = new Map<string, any>();
  for (const e of local.entries ?? []) byId.set(e.id, e);
  for (const e of remote.entries ?? []) if (!byId.has(e.id)) byId.set(e.id, e);
  const merged = [...byId.values()].sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0)).slice(0, 30);
  return { version: local.version ?? remote.version ?? 1, entries: merged };
}

// Daily results: union per date, prefer newer per-date timestamp
function mergeDaily(local: any, remote: any): any {
  if (!local) return remote;
  if (!remote) return local;
  const out: any = { version: local.version ?? remote.version ?? 1, results: { ...(local.results ?? {}) } };
  for (const date of Object.keys(remote.results ?? {})) {
    const lr = out.results[date];
    const rr = remote.results[date];
    if (!lr) out.results[date] = rr;
    else if ((rr.timestamp ?? 0) > (lr.timestamp ?? 0)) out.results[date] = rr;
  }
  return out;
}

// Codex: { version, cards: string[], relics: string[] } — union arrays
function mergeCodex(local: any, remote: any): any {
  const cards = new Set<string>();
  const relics = new Set<string>();
  for (const c of local?.cards ?? []) cards.add(c);
  for (const c of remote?.cards ?? []) cards.add(c);
  for (const r of local?.relics ?? []) relics.add(r);
  for (const r of remote?.relics ?? []) relics.add(r);
  // 적 처치 기록과 시너지도 합친다. 예전에는 카드·유물만 돌려줘서 기기를 합칠 때마다
  // 적 도감(처치 횟수)이 통째로 사라졌다 (2026-11-30에 발견).
  const enemies: Record<string, number> = { ...(local?.enemies ?? {}) };
  for (const [id, n] of Object.entries((remote?.enemies ?? {}) as Record<string, number>)) {
    enemies[id] = Math.max(enemies[id] ?? 0, n);
  }
  const synergies = new Set<string>([...(local?.synergies ?? []), ...(remote?.synergies ?? [])]);
  const shiny = new Set<string>([...(local?.shiny ?? []), ...(remote?.shiny ?? [])]);
  const epilogues = new Set<string>([...(local?.epilogues ?? []), ...(remote?.epilogues ?? [])]);
  // 이벤트(고른 선택지 번호)·물약 도감 (2026-12-22)
  const events: Record<string, number[]> = {};
  for (const src of [local?.events ?? {}, remote?.events ?? {}] as Record<string, number[]>[]) {
    for (const [id, picks] of Object.entries(src)) {
      events[id] = [...new Set([...(events[id] ?? []), ...(Array.isArray(picks) ? picks : [])])].sort((a, b) => a - b);
    }
  }
  const potions = new Set<string>([...(local?.potions ?? []), ...(remote?.potions ?? [])]);
  return {
    version: Math.max(local?.version ?? 0, remote?.version ?? 0) || 1,
    cards: [...cards],
    relics: [...relics],
    enemies,
    synergies: [...synergies],
    shiny: [...shiny],
    epilogues: [...epilogues],
    events,
    potions: [...potions],
  };
}

// Achievements: { version, unlocked: string[], perCharClear: {}, perCharTrue: {}, perAltClear: {}, regionClear: {} }
// unlocked는 합집합, perChar*는 캐릭별 OR.
function mergeAchievements(local: any, remote: any): any {
  if (!local) return remote;
  if (!remote) return local;
  const unlocked = new Set<string>();
  for (const id of local.unlocked ?? []) unlocked.add(id);
  for (const id of remote.unlocked ?? []) unlocked.add(id);
  const orMerge = (a: any = {}, b: any = {}) => {
    const out: Record<string, boolean> = { ...a };
    for (const k of Object.keys(b)) out[k] = !!out[k] || !!b[k];
    return out;
  };
  return {
    version: Math.max(local.version ?? 0, remote.version ?? 0) || 1,
    unlocked: [...unlocked],
    perCharClear: orMerge(local.perCharClear, remote.perCharClear),
    perCharTrue: orMerge(local.perCharTrue, remote.perCharTrue),
    perAltClear: orMerge(local.perAltClear, remote.perAltClear),
    regionClear: orMerge(local.regionClear, remote.regionClear),
  };
}

// Stats: { totalRuns, totalWins, totalTrueWins, totalLosses, perCharacter: {...} }
// Take MAX of each numeric counter.
function mergeStats(local: any, remote: any): any {
  if (!local) return remote;
  if (!remote) return local;
  const out: any = { ...local };
  for (const k of Object.keys(remote)) {
    if (k === 'perCharacter') continue;
    if (typeof remote[k] === 'number') {
      out[k] = Math.max(Number(local[k] ?? 0), remote[k]);
    } else if (typeof remote[k] !== 'object') {
      out[k] = remote[k] ?? local[k];
    }
  }
  // 최고 한방 — 큰 쪽 (2026-12-21)
  const lb = local.bestHit, rb = remote.bestHit;
  if (lb || rb) out.bestHit = (rb?.n ?? 0) > (lb?.n ?? 0) ? rb : lb;
  // 카드별 기록 — 카드마다 런 수가 많은 쪽 (2026-12-22). 두 기기 기록을 더하면 같은 런을 두 번 셀 수 있다
  if (local.cards || remote.cards) {
    const cards: Record<string, [number, number]> = { ...(local.cards ?? {}) };
    for (const [id, v] of Object.entries((remote.cards ?? {}) as Record<string, [number, number]>)) {
      if (!Array.isArray(v)) continue;
      if (!cards[id] || v[0] > cards[id][0]) cards[id] = v;
    }
    out.cards = cards;
  }
  // perCharacter merge — per-char max
  const lp = local.perCharacter ?? {};
  const rp = remote.perCharacter ?? {};
  const allChars = new Set([...Object.keys(lp), ...Object.keys(rp)]);
  out.perCharacter = {};
  for (const c of allChars) {
    const lc = lp[c] ?? {};
    const rc = rp[c] ?? {};
    const merged: Record<string, any> = { ...lc };
    for (const k of Object.keys(rc)) {
      if (typeof rc[k] === 'number') {
        merged[k] = Math.max(Number(lc[k] ?? 0), rc[k]);
      } else {
        merged[k] = lc[k] ?? rc[k];
      }
    }
    out.perCharacter[c] = merged;
  }
  return out;
}

// Save: prefer the more-progressed run. 챕터를 먼저 비교하고(더 깊은 챕터
// 우선), 같은 챕터면 floor로 비교. 동률이면 local 유지.
// 무한 던전·탑은 챕터·층이 안 바뀌므로 같은 런이면 웨이브로 비교한다 (2026-12-30 — 다른 기기의 옛 웨이브가 이겼다).
function mergeSave(local: any, remote: any): any {
  if (!local) return remote;
  if (!remote) return local;
  // If versions differ, may be incompatible; prefer the newer SAVE_VERSION
  const lv = local?.version ?? 0;
  const rv = remote?.version ?? 0;
  if (lv !== rv) return lv > rv ? local : remote;
  const lc = local?.runState?.chapter ?? 1;
  const rc = remote?.runState?.chapter ?? 1;
  if (lc !== rc) return rc > lc ? remote : local;
  if (local?.runState?.seed === remote?.runState?.seed) {
    const lw = local?.runState?.endless?.wave ?? -1;
    const rw = remote?.runState?.endless?.wave ?? -1;
    if (lw !== rw) return rw > lw ? remote : local;
  }
  const lf = local?.runState?.floor ?? 0;
  const rf = remote?.runState?.floor ?? 0;
  return rf > lf ? remote : local;
}

// ── API client ───────────────────────────────────────────────────
async function api<T = any>(
  path: string,
  init: RequestInit = {},
  creds?: SyncCredentials,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (creds) headers.Authorization = `Bearer ${creds.userId}:${creds.secret}`;
  const res = await fetch(path, { ...init, headers });
  if (!res.ok) {
    let bodyText = '';
    let parsed: any = null;
    try { bodyText = await res.text(); } catch { /* ignore */ }
    try { parsed = JSON.parse(bodyText); } catch { /* not json */ }
    // Surface server-provided hint if present
    if (parsed?.hint) {
      throw new Error(`${parsed.error || res.status}: ${parsed.hint}`);
    }
    if (parsed?.error) {
      throw new Error(`${res.status} ${parsed.error}`);
    }
    // Cloudflare often returns HTML for 5xx — show short version
    const snippet = bodyText.length > 200
      ? `서버 오류 (${res.status}). KV 바인딩 설정을 확인해보세요. SYNC_SETUP.md 참고.`
      : bodyText || res.statusText;
    throw new Error(`${res.status}: ${snippet}`);
  }
  return (await res.json()) as T;
}

export async function createSync(): Promise<{ code: string; expiresAt: number }> {
  const local = captureLocal();
  const resp = await api<{ userId: string; secret: string; code: string; expiresAt: number }>(
    '/api/sync/create',
    { method: 'POST', body: JSON.stringify({ data: local }) },
  );
  setCredentials({ userId: resp.userId, secret: resp.secret });
  setStoredVersion(1);
  setLastSyncAt(Date.now());
  return { code: resp.code, expiresAt: resp.expiresAt };
}

/**
 * 이미 연결된 계정으로 들어오는 새 코드를 받는다 ("다른 기기 추가").
 * createSync를 부르면 계정이 새로 생겨 이 기기만 다른 계정으로 옮겨 간다.
 */
export async function issuePairingCode(): Promise<{ code: string; expiresAt: number }> {
  const creds = getCredentials();
  if (!creds) throw new Error('not linked');
  return api<{ code: string; expiresAt: number }>('/api/sync/code', { method: 'POST' }, creds);
}

/** 입력한 코드를 서버 형식으로. 공백·소문자를 정리하고 "DNC-"를 빼먹어도 붙인다. (서버와 같은 규칙) */
export function normalizePairingCode(raw: string): string {
  const s = raw.replace(/\s+/g, '').toUpperCase();
  if (s.startsWith('DNC-')) return s;
  // "DNC4F2X9K"처럼 하이픈만 빠진 것. 코드 자체가 DNC로 시작할 수 있어서 길이로 가린다.
  if (/^DNC(?:[A-Z0-9]{6}|[A-Z0-9]{4})$/.test(s)) return `DNC-${s.slice(3)}`;
  return `DNC-${s}`;
}

/** 새 코드는 6글자. 4글자는 배포 전에 받은 코드(최대 1시간)를 위해서만 받는다. */
export const PAIRING_CODE_RE = /^DNC-(?:[A-Z0-9]{6}|[A-Z0-9]{4})$/;

export async function pairSync(code: string): Promise<{ merged: boolean }> {
  const resp = await api<{
    userId: string;
    secret: string;
    data: SyncSnapshot | null;
    version: number;
  }>('/api/sync/pair', { method: 'POST', body: JSON.stringify({ code }) });
  const creds: SyncCredentials = { userId: resp.userId, secret: resp.secret };
  setCredentials(creds);

  const local = captureLocal();
  const remote = resp.data;
  let merged = false;
  if (remote && remote.store) {
    const result = mergeSnapshots(local, remote);
    applySnapshot(result);
    merged = true;
    // Push merged result back so both devices end up identical
    const pushed = await api<{ version: number; updatedAt: number }>(
      '/api/sync/push',
      { method: 'POST', body: JSON.stringify({ data: result, baseVersion: resp.version }) },
      creds,
    );
    setStoredVersion(pushed.version);
  } else {
    // Remote had nothing → push local up
    const pushed = await api<{ version: number; updatedAt: number }>(
      '/api/sync/push',
      { method: 'POST', body: JSON.stringify({ data: local }) },
      creds,
    );
    setStoredVersion(pushed.version);
  }
  setLastSyncAt(Date.now());
  return { merged };
}

// Pull from server and merge into local
export async function pullSync(): Promise<{ changed: boolean } | { error: string }> {
  if (isDevChannel()) return { changed: false };
  const creds = getCredentials();
  if (!creds) return { error: 'not linked' };
  let resp: { data: SyncSnapshot | null; version: number };
  try {
    resp = await api<{ data: SyncSnapshot | null; version: number }>('/api/sync/pull', { method: 'GET' }, creds);
  } catch (e) {
    return { error: String(e) };
  }
  if (!resp.data) return { changed: false };
  const local = captureLocal();
  const merged = mergeSnapshots(local, resp.data);
  // Apply locally regardless — merge is idempotent
  applySnapshot(merged);
  setStoredVersion(resp.version);
  setLastSyncAt(Date.now());
  return { changed: true };
}

// Push current local state up
export async function pushSync(): Promise<{ version?: number; error?: string }> {
  if (isDevChannel()) return { error: 'dev_channel' };
  const creds = getCredentials();
  if (!creds) return { error: 'not linked' };
  const local = captureLocal();
  try {
    const resp = await api<{ version: number; updatedAt: number }>(
      '/api/sync/push',
      { method: 'POST', body: JSON.stringify({ data: local }) },
      creds,
    );
    setStoredVersion(resp.version);
    setLastSyncAt(Date.now());
    return { version: resp.version };
  } catch (e) {
    return { error: String(e) };
  }
}

// ── Firebase integration (lazy-loaded) ───────────────────────────
type FirebaseModule = typeof import('./firebase');
let _fb: FirebaseModule | null = null;
let _fbLinked = false;

async function fb(): Promise<FirebaseModule> {
  return _fb ??= await import('./firebase');
}

export async function pullFirebase(): Promise<{ changed: boolean } | { error: string }> {
  if (isDevChannel()) return { changed: false };
  try {
    const mod = await fb();
    const remote = await mod.firebasePull();
    if (!remote) return { changed: false };
    const local = captureLocal();
    const merged = mergeSnapshots(local, remote);
    applySnapshot(merged);
    return { changed: true };
  } catch (e) {
    return { error: String(e) };
  }
}

export async function pushFirebase(): Promise<{ error?: string }> {
  if (isDevChannel()) return { error: 'dev_channel' };
  try {
    const mod = await fb();
    const local = captureLocal();
    await mod.firebasePush(local);
    return {};
  } catch (e) {
    return { error: String(e) };
  }
}

// ── Auto-sync ─────────────────────────────────────────────────────
let pushTimer: number | null = null;
let initialized = false;

function isAnyLinked(): boolean {
  return isLinked() || _fbLinked;
}

/** 올리려고 기다리던 세이브를 버린다 — 계정을 지운 뒤 예전 세이브가 다시 올라가지 않게 */
export function cancelPendingPush(): void {
  if (pushTimer != null) { clearTimeout(pushTimer); pushTimer = null; }
}

/** 클라우드에 올리는 사이 (2026-12-28). 전에는 바뀔 때마다 3초 뒤에 올려서 첫 패배까지 한 판(15~25분)에 30~37번이었다 —
 *  Firebase 무료 한도가 하루 2만 번이라 550판쯤이면 찬다. 1분에 한 번으로 묶으면 9~11번이다.
 *  화면을 내리거나 닫을 때, 판이 끝났을 때는 기다리지 않는다 — 다른 기기에서 옛 판이 되살아나지 않게. */
export const PUSH_GAP_MS = 60_000;
const PUSH_SOON_MS = 3000;
let pushDueAt = 0;
let lastPushAt = -PUSH_GAP_MS;
let pushing: Promise<unknown> = Promise.resolve();

function pushNow(): Promise<unknown> {
  cancelPendingPush();
  lastPushAt = Date.now();
  pushing = _fbLinked ? pushFirebase() : isLinked() ? pushSync() : Promise.resolve();
  return pushing;
}

export function markDirty(soon = false): void {
  if (!isAnyLinked() || isDevChannel()) return;
  const now = Date.now();
  // lastPushAt이 앞날이면(기기 시계를 뒤로 돌림) 지금부터 센다
  const due = soon ? now + PUSH_SOON_MS : Math.max(now + PUSH_SOON_MS, Math.min(lastPushAt, now) + PUSH_GAP_MS);
  if (pushTimer != null) {
    if (pushDueAt <= due) return; // 이미 그 전에 올릴 참이다
    clearTimeout(pushTimer);
  }
  pushDueAt = due;
  pushTimer = window.setTimeout(() => { void pushNow(); }, due - now);
}

/** 올리려고 기다리던 것이 있으면 지금 올린다 */
export async function flushDirty(): Promise<void> {
  if (pushTimer != null) await pushNow();
}

export function initializeSync(): void {
  if (initialized) return;
  initialized = true;

  fb().then(mod => {
    if (!mod.isFirebaseConfigured()) return;
    mod.waitForAuth().then(() => {
      _fbLinked = mod.isFirebaseLinked();
      if (_fbLinked) void pullFirebase();
    });
    window.addEventListener('dod:auth-changed', () => {
      _fbLinked = mod.isFirebaseLinked();
      // 받아서 합친 뒤 한 번 올린다 — 이 기기에만 있던 기록도 로그인하면 올라가게
      if (_fbLinked) void pullFirebase().then((r) => { if (!('error' in r)) markDirty(); });
    });
  });

  if (isLinked()) void pullSync();

  document.addEventListener('visibilitychange', () => {
    // 앱은 닫힐 때 pagehide가 안 오기도 한다 — 화면을 내릴 때 올려 둔다
    if (document.visibilityState !== 'visible') { void flushDirty(); return; }
    // 내리면서 올리던 것이 끝난 뒤에 받는다. 먼저 받으면 방금 끝낸 판이 옛 저장에서 되살아난다
    void pushing.then(() => {
      if (_fbLinked) void pullFirebase();
      else if (isLinked()) void pullSync();
    });
  });
  window.addEventListener('pagehide', () => { void flushDirty(); });
}

// ── 복구 키 / 백업 ───────────────────────────────────────────────
// 페어링 코드(DNC-XXXXXX)는 15분이면 만료되고 한 번 쓰면 사라지므로 복구 수단이 못 된다.
// 실제 신원인 userId:secret을 사용자가 보관할 수 있게 노출한다.

export function getRecoveryKey(): string | null {
  const creds = getCredentials();
  return creds ? `${creds.userId}:${creds.secret}` : null;
}

/** 복구 키로 기존 클라우드 계정에 다시 연결하고 데이터를 받아온다. */
export async function restoreWithKey(key: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const trimmed = key.trim();
  const sep = trimmed.indexOf(':');
  if (sep <= 0 || sep === trimmed.length - 1) {
    return { ok: false, error: '복구 키 형식이 올바르지 않습니다 (userId:secret)' };
  }
  const userId = trimmed.slice(0, sep).trim();
  const secret = trimmed.slice(sep + 1).trim();
  const previous = getCredentials();
  setCredentials({ userId, secret });
  const res = await pullSync();
  if ('error' in res) {
    // 복구 실패 — 원래 상태로 되돌린다
    if (previous) setCredentials(previous);
    else clearCredentials();
    return { ok: false, error: res.error };
  }
  return { ok: true };
}

export interface BackupFile {
  kind: 'dod-backup';
  version: number;
  store: Record<string, unknown>;
  updatedAt: number;
}

export function exportBackup(): string {
  const snap = captureLocal();
  const file: BackupFile = { kind: 'dod-backup', version: 1, store: snap.store, updatedAt: snap.updatedAt };
  return JSON.stringify(file, null, 2);
}

/** 백업 파일을 현재 기록과 합친다 (merge는 추가만 하고 지우지 않는다). */
export function importBackup(text: string): { ok: true } | { ok: false; error: string } {
  let parsed: BackupFile;
  try {
    parsed = JSON.parse(text) as BackupFile;
  } catch {
    return { ok: false, error: '백업 파일을 읽을 수 없습니다' };
  }
  if (parsed?.kind !== 'dod-backup' || !parsed.store || typeof parsed.store !== 'object') {
    return { ok: false, error: '덱 오브 던전 백업 파일이 아닙니다' };
  }
  const merged = mergeSnapshots(captureLocal(), { store: parsed.store, updatedAt: parsed.updatedAt ?? Date.now() });
  applySnapshot(merged);
  markDirty();
  return { ok: true };
}
