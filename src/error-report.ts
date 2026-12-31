// 오류 자동 수집 (2026-12-04) — 테스터가 말해 주지 않으면 멈춤·오류를 알 수 없었다.
// 게임에서 잡히지 않은 오류가 나면 오류 문구·화면·빌드·기기 종류를 /api/errors로 보낸다(functions/_lib/errors.ts).
//
// - 계정·닉네임은 보내지 않는다. 서버는 IP도 적지 않고, 30일 뒤 저절로 지운다(개인정보처리방침 1항).
// - 같은 오류는 기기마다 하루 한 번, 하루 다섯 개까지. KV 쓰기 한도를 오류 폭주가 다 먹지 않게.
// - 내 컴퓨터(localhost)·개발 서버·자동 점검(navigator.webdriver)에서는 보내지 않는다 — 운영 기록만 모은다.
// - 최근 오류 셋은 기기에 남겨 의견 메일(ui/feedback.ts)에 붙인다.
import { BUILD_ID } from './build-info';
import { isDevChannel } from './release';
import { isNativeApp } from './native';

export interface ErrorContext { screen: string; run: string | null; lang: string }
export interface RecentError { message: string; screen: string; at: number }

const SENT_KEY = 'dod_err_sent';
const RECENT_KEY = 'dod_err_recent';
const MAX_PER_DAY = 5;

let contextFn: () => ErrorContext = () => ({ screen: '?', run: null, lang: '?' });
/** main.ts가 화면·런 요약을 읽는 함수를 넣는다 (state를 여기서 불러오면 순환한다) */
export function setErrorContext(fn: () => ErrorContext): void { contextFn = fn; }
/** 지금 화면·런 요약 (의견 메일도 쓴다) */
export function currentContext(): ErrorContext {
  try { return contextFn(); } catch { return { screen: '?', run: null, lang: '?' }; }
}

/** 보낼 가치가 없는 것: 다른 출처 스크립트(내용 없음), 브라우저 확장, 알려진 무해한 경고 */
export function isNoise(message: string, stack: string): boolean {
  if (!message) return true;
  if (/^Script error\.?$/i.test(message)) return true;
  if (/ResizeObserver loop/i.test(message)) return true;
  if (/(chrome|moz|safari(-web)?)-extension:\/\//.test(stack + message)) return true;
  // 인터넷이 끊겼을 때의 요청 실패 — 게임 오류가 아니다. (새 배포 뒤 옛 조각을 못 받는 "dynamically imported module"은 남긴다)
  if (/^\(promise\) (TypeError: )?(Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.?)$/i.test(message)) return true;
  if (/^\(promise\) (AbortError: )?The (operation|user) (was )?abort/i.test(message)) return true;
  if (/auth\/network-request-failed|unavailable|deadline-exceeded/i.test(message) && /^\(promise\)/.test(message)) return true;
  return false;
}

/** 같은 오류를 묶는 표시 — 문구(숫자는 뺀다)와 스택 첫 줄 */
export function fingerprint(message: string, stack: string): string {
  const top = stack.split('\n').find((l) => /\bat\b|@/.test(l)) ?? '';
  const src = `${message.replace(/\d+/g, '#')}|${top.replace(/\?[^:)]*/, '').replace(/:\d+:\d+/g, '')}`;
  let h = 5381;
  for (let i = 0; i < src.length; i++) h = ((h << 5) + h + src.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** 스택에서 사이트 주소를 떼어 짧게 (파일 이름과 줄만) */
export function shortStack(stack: string): string {
  return stack.split('\n').slice(0, 8).map((l) => l.replace(/https?:\/\/[^/\s)]+\//g, '/').trim()).join('\n').slice(0, 1500);
}

function today(): string { return new Date().toISOString().slice(0, 10); }

/** 내 컴퓨터·개발 서버·자동 점검이면 서버로 아무것도 보내지 않는다 (funnel.ts도 쓴다) */
export function shouldSkipHost(): boolean {
  try {
    if (navigator.webdriver) return true;
    const h = location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || isDevChannel(h);
  } catch { return true; }
}

/** 하루 한 번·다섯 개까지 — 보내도 되면 표시해 두고 true */
function claim(fp: string): boolean {
  try {
    const raw = JSON.parse(localStorage.getItem(SENT_KEY) ?? 'null') as { day: string; fps: string[] } | null;
    const cur = raw && raw.day === today() ? raw : { day: today(), fps: [] };
    if (cur.fps.includes(fp) || cur.fps.length >= MAX_PER_DAY) return false;
    cur.fps.push(fp);
    localStorage.setItem(SENT_KEY, JSON.stringify(cur));
    return true;
  } catch { return false; }
}

function remember(e: RecentError): void {
  try {
    const list = recentErrors().filter((r) => r.message !== e.message);
    list.unshift(e);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 3)));
  } catch { /* ignore */ }
}

/** 이 기기에서 최근에 난 오류 (의견 메일에 붙인다) */
export function recentErrors(): RecentError[] {
  try { return (JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as RecentError[]).slice(0, 3); } catch { return []; }
}

export function deviceSummary(): string {
  const ua = navigator.userAgent;
  const os = /Android [\d.]+/.exec(ua)?.[0] ?? /iPhone OS [\d_]+/.exec(ua)?.[0]?.replace(/_/g, '.') ?? /iPad|Macintosh|Windows NT [\d.]+|Linux|CrOS/.exec(ua)?.[0] ?? '?';
  const model = /Android [\d.]+; ([^;)]+)/.exec(ua)?.[1]?.trim();
  const browser = /SamsungBrowser\/[\d]+|EdgA?\/[\d]+|Chrome\/[\d]+|Firefox\/[\d]+|Version\/[\d.]+ (Mobile\/\S+ )?Safari/.exec(ua)?.[0]?.replace(/ Mobile\/\S+/, '') ?? '?';
  return [model && model !== 'K' ? model : null, os, browser].filter(Boolean).join(' · ');
}

export function report(message: string, stack: string): void {
  if (isNoise(message, stack)) return;
  const ctx = currentContext();
  remember({ message: message.slice(0, 200), screen: ctx.screen, at: Date.now() });
  if (shouldSkipHost()) return;
  const fp = fingerprint(message, stack);
  if (!claim(fp)) return;
  const body = {
    fp,
    message: message.slice(0, 300),
    stack: shortStack(stack),
    screen: ctx.screen,
    run: ctx.run,
    lang: ctx.lang,
    build: BUILD_ID,
    device: deviceSummary(),
    viewport: `${innerWidth}x${innerHeight}@${devicePixelRatio || 1}`,
    native: isNativeApp(),
  };
  try {
    void fetch('/api/errors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
  } catch { /* ignore */ }
}

let installed = false;
export function installErrorReporting(): void {
  if (installed) return;
  installed = true;
  window.addEventListener('error', (ev) => {
    const err = ev.error as Error | undefined;
    report(err?.message ?? ev.message ?? '', err?.stack ?? `${ev.filename ?? ''}:${ev.lineno ?? ''}:${ev.colno ?? ''}`);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev.reason as Error | string | undefined;
    const msg = typeof r === 'string' ? r : r?.message ?? String(r);
    report(`(promise) ${msg}`, typeof r === 'object' && r?.stack ? r.stack : '');
  });
}
