// 도전 링크를 앱으로 열기 (2026-12-31). 공유한 링크(https://deck-of-dungeon.pages.dev/?seed=…)를 안드로이드가 앱으로 넘긴다.
// 앱 쪽 등록은 android/app/src/main/AndroidManifest.xml의 intent-filter, 사이트가 앱을 인정하는 파일은 public/.well-known/assetlinks.json.
//
// 앱은 늘 첫 주소('/')로 게임을 띄우므로 링크 주소는 App 플러그인이 따로 알려 준다: 꺼져 있던 앱이 링크로 켜졌으면
// getLaunchUrl, 켜져 있던 앱이면 appUrlOpen. 앱 1.0.4부터 온다 — 그 전 앱에서는 아무 일도 없다.
import { isNativeApp } from './native';

export const CHALLENGE_KEY = 'dod_pending_challenge';
const HANDLED_KEY = 'dod_launch_url';
const HOST = 'deck-of-dungeon.pages.dev';

export interface ChallengeLink { seed: number; asc: number }

export function parseChallenge(params: URLSearchParams): ChallengeLink | null {
  const seed = parseInt(params.get('seed') ?? '', 10);
  if (isNaN(seed)) return null;
  return { seed, asc: parseInt(params.get('asc') ?? '0', 10) || 0 };
}

/** 앱이 받은 주소 → 도전 링크·계정 삭제. 우리 첫 화면 주소가 아니면 null */
export function parseAppUrl(url: string): { challenge: ChallengeLink } | { deleteAccount: true } | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'https:' || u.host !== HOST || u.pathname !== '/') return null;
  if (u.searchParams.get('account') === 'delete') return { deleteAccount: true };
  const challenge = parseChallenge(u.searchParams);
  return challenge && { challenge };
}

export function initAppLinks(open: (link: NonNullable<ReturnType<typeof parseAppUrl>>) => void): void {
  if (!isNativeApp()) return;
  const handle = (url: string) => { const link = parseAppUrl(url); if (link) open(link); };
  void import('@capacitor/app').then(async ({ App }) => {
    void App.addListener('appUrlOpen', ({ url }) => handle(url));
    const launch = await App.getLaunchUrl();
    if (!launch?.url) return;
    // 새 버전을 받아 페이지가 다시 열려도 getLaunchUrl은 같은 주소를 또 준다 — 앱을 켠 동안 한 번만
    try {
      if (sessionStorage.getItem(HANDLED_KEY) === launch.url) return;
      sessionStorage.setItem(HANDLED_KEY, launch.url);
    } catch { /* ignore */ }
    handle(launch.url);
  }).catch(() => { /* 앱 플러그인이 없는 옛 껍데기 */ });
}

/** 안드로이드 브라우저에서 앱으로 넘기는 주소. 앱이 없거나 링크를 모르는 옛 앱이면 스토어로 간다.
 *  메신저 안의 브라우저는 링크를 눌러도 앱으로 넘기지 않는 일이 많아 버튼이 따로 있어야 한다. */
export function openInAppUrl(link: ChallengeLink, storeUrl: string): string {
  return `intent://${HOST}/?seed=${link.seed}&asc=${link.asc}#Intent;scheme=https;package=com.deckofdungeon.game;`
    + `S.browser_fallback_url=${encodeURIComponent(storeUrl)};end`;
}
