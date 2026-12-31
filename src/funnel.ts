// 처음 온 사람이 어디까지 갔나 (2026-12-31). 서버와 보관은 functions/_lib/funnel.ts, 보는 곳은 관리자 계정 화면의 "처음 온 사람".
//
// - 이 기능이 생긴 뒤 처음 켠 기기만 센다. 하던 사람, 다른 기기 기록을 받아 온 사람은 뺀다.
// - 화면을 내릴 때(앱을 끄거나 다른 앱으로 갈 때) 새로 도달한 단계가 있으면 보낸다. 기기마다 다섯 번까지이고 첫날은 세 번 —
//   나머지는 다른 날 다시 왔을 때 몫이다. KV 쓰기 한도 때문이다(CLAUDE.md "서버 저장 한도").
// - 무작위 번호는 같은 사람을 두 번 세지 않으려는 것뿐이다. 계정·닉네임과 잇지 않고, 보낼 만큼 보냈거나 30일이 지나면 지운다.
//   그래서 dod_funnel은 클라우드 저장(SYNC_KEYS)에도 넣지 않는다 — 기기마다 따로다.
import { shouldSkipHost } from './error-report';
import { isNativeApp } from './native';
import { getLang } from './i18n';
import { doneQuests } from './first-quests';
import { finishedRuns } from './class-unlocks';
import type { Screen } from './types';

const KEY = 'dod_funnel';
const MAX_SENDS = 5;
const FIRST_DAY_SENDS = 3;
const KEEP_MS = 30 * 86_400_000;

/** 순서가 곧 비트 자리다 — 바꾸거나 끼워 넣지 말고 끝에만 더한다 (서버 STEP_COUNT도) */
export const FUNNEL_STEPS = ['open', 'select', 'battle', 'battle_win', 'run_end', 'run2', 'boss1', 'clear', 'day2'] as const;
export type FunnelStep = typeof FUNNEL_STEPS[number];

interface State { id: string; day: string; steps: number; sent: number; n: number }
type Stored = State | { off: 1 };

const today = () => new Date().toISOString().slice(0, 10);

function load(): Stored | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Stored | null; } catch { return { off: 1 }; }
}
function save(s: Stored): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
function active(): State | null {
  const s = load();
  return s && !('off' in s) ? s : null;
}

function mark(step: FunnelStep): void {
  const s = active();
  const bit = 1 << FUNNEL_STEPS.indexOf(step);
  if (!s || s.steps & bit) return;
  save({ ...s, steps: s.steps | bit });
}

/** 전에 하던 기기인지 — 한 번이라도 켜서 계정 화면을 지났거나 기록이 있으면 */
const PLAYED_KEYS = ['dod_account_seen', 'dod_stats', 'dod_save', 'dod_codex', 'dod_history'];

/** 앱을 켤 때 한 번. 첫 화면을 그리기 전에 불러야 처음 온 사람을 가릴 수 있다 */
export function initFunnel(): void {
  let s = load();
  if (!s) {
    let played = true;
    try { played = PLAYED_KEYS.some((k) => localStorage.getItem(k) !== null); } catch { /* 저장소를 못 쓰면 세지 않는다 */ }
    if (played) s = { off: 1 };
    else {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
      s = { id, day: today(), steps: 1, sent: 0, n: 0 };
    }
    save(s);
  }
  if ('off' in s) return;
  if (Date.now() - Date.parse(s.day) > KEEP_MS) { save({ off: 1 }); return; }
  if (s.day !== today()) mark('day2');
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushFunnel(); });
  window.addEventListener('pagehide', () => flushFunnel());
  // 다른 기기의 기록을 받아 왔으면 처음 온 사람이 아니다. 이미 보냈으면 빼 달라고 알린다
  window.addEventListener('dod:sync-applied', () => {
    const cur = active();
    if (!cur || cur.steps & (1 << FUNNEL_STEPS.indexOf('battle')) || finishedRuns() === 0) return;
    if (cur.n > 0) post(cur, true);
    save({ off: 1 });
  });
}

/** 화면이 바뀔 때마다 (state.ts setScreen — 첫 모험 과제를 적은 다음) */
export function funnelScreen(screen: Screen): void {
  if (!active()) return;
  if (screen === 'character_select') mark('select');
  else if (screen === 'combat') { mark('battle'); if (finishedRuns() > 0) mark('run2'); }
  else if (screen === 'lose' || screen === 'win' || screen === 'true_ending_choice') {
    mark('run_end');
    if (screen !== 'lose') mark('clear');
  }
  const done = doneQuests();
  if (done.has('fight')) mark('battle_win');
  if (done.has('boss1')) mark('boss1');
}

function post(s: State, exclude = false): Promise<boolean> {
  if (shouldSkipHost()) return Promise.resolve(true);
  const body = { id: s.id, day: s.day, steps: s.steps, native: isNativeApp(), lang: getLang(), ...(exclude && { exclude }) };
  try {
    return fetch('/api/funnel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true })
      .then((r) => r.status < 500, () => false);
  } catch { return Promise.resolve(false); }
}

/** 새로 도달한 단계가 있으면 보낸다. 못 보냈으면 다음에 다시 */
export function flushFunnel(): void {
  const s = active();
  if (!s || s.steps === s.sent) return;
  if (s.day === today() && s.n >= FIRST_DAY_SENDS) return;
  const n = s.n + 1;
  save({ ...s, sent: s.steps, n });
  void post(s).then((ok) => {
    const cur = active();
    if (!cur) return;
    if (!ok) save({ ...cur, sent: s.sent, n: s.n });
    else if (n >= MAX_SENDS) save({ off: 1 });
  });
}
