// 새 버전 받기 (2026-12-11). 서비스워커가 새 버전으로 바뀌면(controllerchange) 페이지를 새로 고쳐 새 코드를 쓴다.
//
// 예전엔 (1) 페이지를 새로 열 때만 새 버전을 확인했고 (2) 바뀌면 화면과 상관없이 바로, 그것도 세션당 한 번만 새로 고쳤다.
// 안드로이드 앱(웹뷰)은 백그라운드에 몇 시간씩 살아 있어서, 테스터가 오전 배포 두 번 뒤의 버전을 계속 쓰고 있었다
// (의견 메일의 버전 7cb9232). 이제
//  - 앱·탭이 다시 보일 때 새 버전이 있는지 확인하고(5분에 한 번까지),
//  - 새 버전이 오면 제목·지도 같은 안전한 화면에서만 새로 고친다. 전투·보상·상점은 저장되지 않은 상태가 있어
//    그 화면을 벗어날 때까지 기다린다(화면을 그릴 때마다 maybeReloadForUpdate를 부른다).
//  - 같은 세션에서도 여러 번 받을 수 있게, "한 번만" 대신 마지막으로 새로 고친 지 30초 안이면 건너뛴다(무한 새로 고침 방지).
import { getScreen } from './state';
import type { Screen } from './types';

const SAFE_SCREENS: Screen[] = ['title', 'map', 'character_select', 'codex', 'achievements', 'stats', 'history', 'help',
  'settings', 'account', 'leaderboard', 'sync'];
const RELOADED_AT_KEY = 'sw_reloaded_at';
const CHECK_EVERY_MS = 5 * 60_000;

let pending = false;
let reload = () => location.reload();

export function initSwUpdate(): void {
  if (!('serviceWorker' in navigator)) return;
  // 처음 들어온 기기는 서비스워커가 처음 자리 잡을 때도 controllerchange가 온다(clientsClaim). 그건 새 버전이 아니다 —
  // 예전엔 이것도 새 버전으로 보고 첫 실행 직후 제목·계정 화면에서 한 번 새로 고쳤다(2026-12-13 휴대폰 점검에서
  // 화면을 찍는 도중 페이지가 바뀌어 잡혔다). 처음부터 컨트롤러가 있던 페이지에서만 새 버전으로 본다.
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }
    pending = true;
    maybeReloadForUpdate();
  });
  let lastCheck = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || Date.now() - lastCheck < CHECK_EVERY_MS) return;
    lastCheck = Date.now();
    void navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => { /* 오프라인 등 */ });
  });
}

/** 나중에 나눠 받는 조각(그림·파이어베이스)을 못 받았을 때 (main.ts의 vite:preloadError). 배포 뒤 옛 페이지가 열려 있으면
 *  옛 조각 파일이 서버에서 사라져 이렇게 된다 — 2026-12-23 아이폰에서 그림 묶음(art-heavy)을 못 받아 그 세션 내내 그림이 없었다.
 *  새 버전이 온 것과 같게 보고 안전한 화면에서 새로 고친다(30초 안 재시도는 막혀 있어 오프라인에서 돌지 않는다). */
export function reloadForMissingChunk(): void {
  pending = true;
  maybeReloadForUpdate();
}

/** 새 버전이 기다리고 있고 지금 화면이 안전하면 새로 고친다. 화면을 그릴 때마다 부른다. */
export function maybeReloadForUpdate(): boolean {
  if (!pending || !SAFE_SCREENS.includes(getScreen())) return false;
  let last = 0;
  try { last = Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0); } catch { /* ignore */ }
  if (Date.now() - last < 30_000) return false;
  try { sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now())); } catch { /* ignore */ }
  pending = false;
  reload();
  return true;
}

/** 테스트용 */
export function _setUpdatePendingForTest(v: boolean, fakeReload?: () => void): void {
  pending = v;
  if (fakeReload) reload = fakeReload;
}
