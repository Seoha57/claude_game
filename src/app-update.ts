// 앱 새 버전 안내 (2026-12-08). 앱은 운영 사이트를 띄우므로 웹 고친 건 바로 가지만, 앱 껍데기(시스템 줄·플러그인)를
// 바꾼 버전은 플레이 스토어에서 받아야 한다. 테스터가 업데이트하려면 처음 받은 링크를 다시 찾아가야 해서,
// 앱의 versionCode가 LATEST_APP_BUILD보다 낮으면 제목 화면에 안내를 띄우고 "업데이트"로 스토어 앱 화면을 연다.
// 웹 코드라 이미 깔린 옛 앱(1.0)에도 뜬다 — @capacitor/app은 1.0부터 들어 있다.
//
// 새 AAB를 올리면: 구글 검토가 끝나 스토어에 보인 뒤에 이 숫자를 그 versionCode로 올린다.
// 검토 전에 올리면 스토어에 "업데이트"가 없어서 안내만 뜨고 받을 게 없다.
import { isNativeApp } from './native';

export const LATEST_APP_BUILD = 5; // 1.0.4 — 도전 링크를 앱으로 열기, 2026-12-31 프로덕션 게시
export const STORE_URL = 'https://play.google.com/store/apps/details?id=com.deckofdungeon.game';

let build: number | null = null;
let asked = false;
let dismissed = false;

/** 설치된 앱의 versionCode. 브라우저거나 아직 모르면 null */
export function knownAppBuild(): number | null { return build; }

/** 앱 버전을 한 번 읽어 둔다. 다 읽으면 onReady (제목 화면을 다시 그리려고) */
export function loadAppBuild(onReady: () => void): void {
  if (asked || !isNativeApp()) return;
  asked = true;
  void import('@capacitor/app')
    .then(({ App }) => App.getInfo())
    .then((info) => { const n = parseInt(info.build, 10); if (Number.isFinite(n)) { build = n; onReady(); } })
    .catch(() => { /* 못 읽으면 안내 안 함 */ });
}

export function needsAppUpdate(installed: number | null = build, latest = LATEST_APP_BUILD): boolean {
  return !dismissed && installed !== null && installed < latest;
}

export function dismissAppUpdate(): void { dismissed = true; }

/** 플레이 스토어 앱 화면을 연다. Capacitor는 사이트 밖 주소를 시스템에 넘기고, 스토어 앱이 이 주소를 받는다 */
export function openStore(): void {
  window.location.href = STORE_URL;
}

/** 테스트용 */
export function _setAppBuildForTest(n: number | null): void { build = n; asked = n !== null; dismissed = false; }
