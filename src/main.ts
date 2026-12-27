import './style.css';
import { applyRarityLabels } from './ui/rarity';
import { installErrorReporting, setErrorContext } from './error-report';
// 오류 자동 수집은 가장 먼저 — 시작 중에 난 오류도 잡는다 (error-report.ts)
installErrorReporting();
import { migrateStorage } from './migrate-storage';
migrateStorage();
import { setRenderer } from './state';
import { initSwUpdate, maybeReloadForUpdate, reloadForMissingChunk } from './sw-update';
import { render } from './ui/router';
import { setAchievementNotifier, reconcileAchievements } from './achievements';
import { showAchievementToast } from './ui/achievement-toast';
import { initializeSync } from './sync/sync';
import { loadHeavyArt } from './ui/art-loader';
import { initPwaInstall } from './ui/pwa-install';
import { initTooltips } from './ui/touch-tooltip';
import { installTapHaptics } from './haptics';
import { applyToDOM } from './game-settings';
import { setPendingRunParams } from './ui/title-ui';
import { setScreen, hasSave, getScreen, getRunOrNull } from './state';
import { playBgm } from './audio';
import { refreshAccount, accountSeen } from './account';
import { openAccount } from './ui/account-ui';
import { initBackNav } from './ui/back-nav';
import { initAds } from './ads';
import { t, getLang } from './i18n';
import { isDevChannel } from './release';

setErrorContext(() => {
  const r = getRunOrNull();
  const where = r ? `${r.characterClass} A${r.ascension} ${t('챕터')}${r.chapter} ${t('층')}${r.floor}${r.endless ? ` ${t('무한 던전')} W${r.endless.wave}${r.endless.tower ? ` ${t('시련의 탑')} ${r.endless.tower.level}` : ''}` : ''}` : null;
  return { screen: getScreen(), run: where, lang: getLang() };
});
setAchievementNotifier(showAchievementToast);
applyToDOM();
applyRarityLabels();
// 개발 서버(release.ts isDevChannel)는 전부 열려 있고 리더보드에 안 올라간다 — 운영과 헷갈리지 않게 구석에 표시
if (isDevChannel()) {
  const badge = document.createElement('div');
  badge.className = 'dev-badge';
  badge.textContent = 'DEV';
  document.body.appendChild(badge);
}
setRenderer(() => { render(); maybeReloadForUpdate(); });
reconcileAchievements();
render();
// 첫 화면(제목)은 setScreen을 거치지 않아 배경음악이 안 걸렸다 — 첫 탭에 나오게 여기서 건다 (2026-12-18 기본 켜짐)
if (getScreen() === 'title') playBgm('title');
// 첫 화면을 그린 뒤에 무거운 그림과 동기화(파이어베이스)를 받는다. 예전엔 앱 코드·파이어베이스(와 그때의 광고 스크립트)를
// 한꺼번에 받아 느린 4G 휴대폰에서 제목 화면이 4초 걸렸다 (2026-12-01).
loadHeavyArt().then(() => render());
// 배포 뒤 옛 페이지가 지워진 조각을 받으려다 실패하면 안전한 화면에서 새로 고친다 (sw-update.ts). 오류 기록에는 그대로 남는다.
window.addEventListener('vite:preloadError', () => reloadForMissingChunk());
afterFirstPaint(() => initializeSync());
// 설치한 앱(TWA·홈 화면)에서 안드로이드 뒤로 가기가 앱을 끄지 않고 화면을 되돌린다
initBackNav();
// 안드로이드 앱에서만: AdMob을 켜고(유럽 등은 동의 창) 리워드 광고를 쓸 수 있게 한다. 웹에서는 아무것도 안 한다.
afterFirstPaint(() => { void initAds(); }, 1500);
// 계정 (2026-12-02): 로그인 상태·닉네임을 맞춰 둔다(파이어베이스는 늦게 불러온다).
// 처음 실행이면 계정 화면을 한 번 띄운다 — 게스트·구글·이메일·나중에. 도전 링크로 들어왔으면 띄우지 않는다.
afterFirstPaint(() => { void refreshAccount().catch(() => { /* 오프라인 */ }); }, 800);
window.addEventListener('dod:account-changed', () => { if (getScreen() === 'title') render(); });
window.addEventListener('dod:auth-changed', () => { void refreshAccount().catch(() => { /* 오프라인 */ }); });
// 계정 삭제 웹 주소 (플레이 스토어에 적는다): /?account=delete → 계정 화면의 삭제 칸을 펼쳐 연다
if (new URLSearchParams(window.location.search).get('account') === 'delete') {
  openAccount('title', { deleteOpen: true });
  render();
  history.replaceState(null, '', window.location.pathname);
// 개발 서버는 처음 계정 화면을 띄우지 않는다 — 바로 해 보는 곳이고, 구글 로그인(승인 도메인)·닉네임(KV)이 거기선 안 된다
} else if (!accountSeen() && !isDevChannel() && getScreen() === 'title' && !new URLSearchParams(window.location.search).get('seed')) {
  openAccount('title');
  render();
}

// Handle challenge URL: ?seed=X&char=Y&asc=Z
//
// 파라미터를 sessionStorage에도 남긴다. PWA(autoUpdate)가 새 서비스워커를 잡으면
// 페이지를 한 번 리로드하는데, 그 시점엔 아래 replaceState로 쿼리가 이미 지워져 있어
// 링크가 통째로 사라지고 제목 화면으로 떨어졌다.
const CHALLENGE_KEY = 'dod_pending_challenge';
const urlParams = new URLSearchParams(window.location.search);
let seedParam = urlParams.get('seed');
let ascParam = urlParams.get('asc');
if (!seedParam) {
  try {
    const saved = sessionStorage.getItem(CHALLENGE_KEY);
    if (saved) {
      const p = JSON.parse(saved) as { seed: number; asc: number };
      seedParam = String(p.seed);
      ascParam = String(p.asc);
    }
  } catch { /* ignore */ }
}
// 진행 중인 런이 있으면 도전 링크로 시작하기 전에 묻는다. 묻지 않으면 네오 축복을 고르는 순간
// 기존 저장을 덮어썼다. (서비스워커 리로드로 sessionStorage에서 되살린 경우는 이미 물었다.)
if (seedParam && urlParams.get('seed') && hasSave()
  && !confirm(t('진행 중인 런이 있습니다. 새 게임을 시작하면 기존 진행 상황이 삭제됩니다. 계속할까요?'))) {
  seedParam = null;
  history.replaceState(null, '', window.location.pathname);
}
if (seedParam) {
  const seed = parseInt(seedParam, 10);
  const asc = parseInt(ascParam ?? '0', 10);
  if (!isNaN(seed)) {
    try { sessionStorage.setItem(CHALLENGE_KEY, JSON.stringify({ seed, asc })); } catch { /* ignore */ }
    setPendingRunParams(seed, asc);
    setScreen('character_select');
    render();
    history.replaceState(null, '', window.location.pathname);
  }
}

initPwaInstall();
initTooltips();
installTapHaptics();

// Re-render when sync pulls in remote changes
window.addEventListener('dod:sync-applied', () => {
  try { reconcileAchievements(); } catch { /* ignore */ }
  try { render(); } catch { /* ignore */ }
});

// 새 버전이 오면 안전한 화면에서 새로 고친다 (sw-update.ts)
initSwUpdate();

/** 첫 화면이 그려진 다음(두 번의 그리기 뒤) 조금 쉬었다가 부른다. */
function afterFirstPaint(fn: () => void, wait = 300): void {
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(fn, wait)));
}
