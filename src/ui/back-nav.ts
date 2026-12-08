// 안드로이드 뒤로 가기 (2026-12-02) — 설치한 앱(TWA·홈 화면 PWA)에서 뒤로 가기를 누르면 화면 하나를
// 되돌아가게 한다. 이게 없으면 한 화면짜리 웹앱이라 뒤로 가기 한 번에 앱이 꺼졌다.
//
// 방법: 기록(history)에 한 칸을 늘 깔아 두고, 뒤로 가기(popstate)가 오면 다시 깔면서 다음 순서로 처리한다.
//   1. 열린 창(덱 보기·카드 프레임 고르기·지도 칸 설명)이 있으면 그 창의 "닫기"
//   2. 화면에 "← …" 버튼(돌아가기·뒤로·제목으로·맵으로·전투로·취소)이 있으면 그 버튼 — 화면마다 제 뒤로 가기를 쓴다
//   3. 지도·무한 던전 웨이브 사이: 제목으로 (런은 그때 저장돼 있다)
//   4. 끝난 런(승리·패배·진엔딩): "제목 화면으로"
//   5. 제목 화면: 2초 안에 한 번 더 누르면 종료. 처음 켜서 뜨는 계정 화면도 앱의 첫 화면이라 같다
//      (2026-12-07 테스터: 앱을 처음 켠 화면에서 뒤로 가기로 나갈 수 없었다)
//   계정 화면에서 로그인했는데 닉네임이 없으면 나가지 않는다 — 닉네임을 정하거나 로그아웃해야 한다
//      (2026-12-07 테스터: 게스트로 시작 → 뒤로 가기로 닉네임 없이 게임에 들어갔다)
//   6. 그 밖(전투·보상·상점·모닥불·이벤트·탑 성장 고르기 중): 나가지 않고 짧게 알린다 — 고르던 게 사라지지 않게
// 브라우저 탭에서는 켜지 않는다(뒤로 가기로 사이트를 떠나는 게 맞다).
import { getScreen, setScreen } from '../state';
import { t } from '../i18n';
import { isNativeApp } from '../native';
import { cachedAccount, ACCOUNT_SEEN_KEY } from '../account';

export function isInstalledApp(): boolean {
  try {
    return isNativeApp()
      || window.matchMedia?.('(display-mode: standalone)').matches
      || document.referrer.startsWith('android-app://')
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

let lastTitleBack = 0;

function toast(text: string): void {
  document.querySelector('.back-toast')?.remove();
  const el = document.createElement('div');
  el.className = 'back-toast';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1800);
}

const visible = (el: Element) => !el.closest('[hidden]') && getComputedStyle(el).display !== 'none';

function accountSeen(): boolean {
  try { return localStorage.getItem(ACCOUNT_SEEN_KEY) === '1'; } catch { return true; }
}

function pressTwiceToExit(now: number): 'handled' | 'exit' {
  if (now - lastTitleBack < 2000) return 'exit';
  lastTitleBack = now;
  toast(t('한 번 더 누르면 종료합니다'));
  return 'handled';
}

/** 뒤로 가기 한 번을 처리한다. 'exit'면 앱을 나간다. (테스트가 직접 부른다) */
export function handleBack(now = Date.now()): 'handled' | 'exit' {
  // 1. 열린 창
  const overlay = [...document.querySelectorAll('.card-list-overlay, .frame-picker-overlay, .map-node-sheet')].pop();
  if (overlay) {
    const close = [...overlay.querySelectorAll('button')].find((b) => /^(닫기|Close)/.test(b.textContent?.trim() ?? ''));
    if (close) close.click(); else overlay.remove();
    return 'handled';
  }
  const screen = getScreen();
  // 계정 화면: 닉네임 없이는 못 나가고, 처음 켜서 뜬 거면 제목 화면처럼 두 번 눌러 종료
  if (screen === 'account') {
    const acc = cachedAccount();
    if (acc && !acc.nickname) { toast(t('닉네임을 먼저 정해 주세요')); return 'handled'; }
    if (!acc && !accountSeen()) return pressTwiceToExit(now);
    // 로그인 안 한 계정 화면의 닫기는 "← …"가 아니라 "나중에"라 아래 2번에 안 걸린다
    const later = document.querySelector<HTMLButtonElement>('#app .account-back');
    if (later) { later.click(); return 'handled'; }
  }
  // 2. 화면의 "← …" 버튼
  const app = document.getElementById('app');
  const back = app && [...app.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim().startsWith('←') && visible(b) && !b.hasAttribute('disabled'));
  if (back) { back.click(); return 'handled'; }
  // 3. 저장된 자리
  if (screen === 'map' || screen === 'endless_wave_clear') { setScreen('title'); return 'handled'; }
  // 4. 끝난 런
  if (screen === 'win' || screen === 'lose' || screen === 'true_win') {
    const toTitle = app && [...app.querySelectorAll('button')].find((b) => /^(제목 화면으로|Title Screen)/.test(b.textContent?.trim() ?? ''));
    if (toTitle) { toTitle.click(); return 'handled'; }
  }
  // 5. 제목 화면 — 두 번 눌러 종료
  if (screen === 'title') return pressTwiceToExit(now);
  // 6. 진행 중
  toast(t('진행 중에는 뒤로 가기로 나갈 수 없습니다'));
  return 'handled';
}

export function initBackNav(): void {
  if (!isInstalledApp()) return;
  // 안드로이드 앱(Capacitor): 뒤로 가기 키는 기록(popstate)이 아니라 App 플러그인의 backButton으로만 온다
  // (2026-12-02 에뮬레이터에서 확인 — 기록을 깔아 둬도 popstate가 안 왔다).
  if (isNativeApp()) {
    void import('@capacitor/app').then(({ App }) => App.addListener('backButton', () => {
      if (handleBack() === 'exit') void App.exitApp();
    }));
    return;
  }
  history.pushState({ dodBack: true }, '');
  window.addEventListener('popstate', () => {
    // 홈 화면 PWA는 기록을 하나 더 빼면 운영체제가 닫는다
    if (handleBack() === 'exit') { history.back(); return; }
    history.pushState({ dodBack: true }, '');
  });
}
