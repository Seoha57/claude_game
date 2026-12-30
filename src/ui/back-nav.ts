// 안드로이드 뒤로 가기 (2026-12-02) — 설치한 앱(TWA·홈 화면 PWA)에서 뒤로 가기를 누르면 화면 하나를
// 되돌아가게 한다. 이게 없으면 한 화면짜리 웹앱이라 뒤로 가기 한 번에 앱이 꺼졌다.
//
// 방법: 기록(history)에 한 칸을 늘 깔아 두고, 뒤로 가기(popstate)가 오면 다시 깔면서 다음 순서로 처리한다.
//   1. 열린 창(덱 보기·카드 프레임 고르기·지도 칸 설명·적 상세)이 있으면 그 창의 "닫기"
//   2. 화면에 "← …" 버튼(돌아가기·뒤로·제목으로·맵으로·전투로·취소)이 있으면 그 버튼 — 화면마다 제 뒤로 가기를 쓴다
//   3. 지도·무한 던전 웨이브 사이: 제목으로 (런은 그때 저장돼 있다)
//   4. 끝난 런(승리·패배·진엔딩): "제목 화면으로"
//   5. 제목 화면: "게임을 종료할까요?" 창을 띄워 "종료"를 눌러야 나간다 (2026-12-10 테스터 요청 — 그 전에는
//      2초 안에 한 번 더 누르면 종료하는 알림이었다). 창이 떠 있을 때 뒤로 가기는 창을 닫는다.
//      처음 켜서 뜨는 계정 화면도 앱의 첫 화면이라 같다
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

/** 종료 확인 창의 "종료" — initBackNav가 앱 종료(네이티브)나 기록 되감기(홈 화면 PWA)로 바꿔 둔다 */
let exitApp: () => void = () => {};
export function setExitAction(fn: () => void): void { exitApp = fn; }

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

const EXIT_OVERLAY = 'exit-confirm-overlay';

function askExit(): 'handled' {
  if (document.querySelector(`.${EXIT_OVERLAY}`)) return 'handled';
  const overlay = document.createElement('div');
  overlay.className = EXIT_OVERLAY;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  const panel = document.createElement('div');
  panel.className = 'exit-confirm';
  const msg = document.createElement('p');
  msg.textContent = t('게임을 종료할까요?');
  const row = document.createElement('div');
  row.className = 'exit-confirm-buttons';
  const cancel = document.createElement('button');
  cancel.className = 'exit-cancel';
  cancel.textContent = t('취소');
  cancel.addEventListener('click', () => overlay.remove());
  const quit = document.createElement('button');
  quit.className = 'exit-quit';
  quit.textContent = t('종료');
  quit.addEventListener('click', () => { overlay.remove(); exitApp(); });
  row.append(cancel, quit);
  panel.append(msg, row);
  overlay.appendChild(panel);
  // 창 바깥을 누르면 취소
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  document.body.appendChild(overlay);
  cancel.focus();
  return 'handled';
}

/** 뒤로 가기 한 번을 처리한다. 나가는 건 종료 확인 창의 "종료"가 한다. (테스트가 직접 부른다) */
export function handleBack(): 'handled' {
  // 종료 확인 창이 떠 있으면 닫기만 한다
  const exitBox = document.querySelector(`.${EXIT_OVERLAY}`);
  if (exitBox) { exitBox.remove(); return 'handled'; }
  // 1. 열린 창
  const overlay = [...document.querySelectorAll('.card-list-overlay, .frame-picker-overlay, .map-node-sheet, .enemy-detail-overlay')].pop();
  if (overlay) {
    const close = [...overlay.querySelectorAll('button')].find((b) => /^(닫기|Close)/.test(b.getAttribute('aria-label') ?? b.textContent?.trim() ?? ''));
    if (close) close.click(); else overlay.remove();
    return 'handled';
  }
  const screen = getScreen();
  // 계정 화면: 닉네임 없이는 못 나가고, 처음 켜서 뜬 거면 제목 화면처럼 두 번 눌러 종료
  if (screen === 'account') {
    const acc = cachedAccount();
    // 저장이 안 돼서 못 정했으면 "나중에 정하고 계속하기"(.account-back)가 있다 — 그걸 누른다
    if (acc && !acc.nickname && !document.querySelector('#app .account-back')) { toast(t('닉네임을 먼저 정해 주세요')); return 'handled'; }
    if (!acc && !accountSeen()) return askExit();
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
  // 5. 제목 화면 — 종료 확인 창
  if (screen === 'title') return askExit();
  // 6. 진행 중
  toast(t('진행 중에는 뒤로 가기로 나갈 수 없습니다'));
  return 'handled';
}

export function initBackNav(): void {
  if (!isInstalledApp()) return;
  // 안드로이드 앱(Capacitor): 뒤로 가기 키는 기록(popstate)이 아니라 App 플러그인의 backButton으로만 온다
  // (2026-12-02 에뮬레이터에서 확인 — 기록을 깔아 둬도 popstate가 안 왔다).
  if (isNativeApp()) {
    void import('@capacitor/app').then(({ App }) => {
      setExitAction(() => { void App.exitApp(); });
      void App.addListener('backButton', () => { handleBack(); });
    });
    return;
  }
  history.pushState({ dodBack: true }, '');
  // 홈 화면 PWA는 첫 칸에서 기록을 하나 더 빼면 운영체제가 닫는다. "종료"는 깔아 둔 칸을 빼고(→ popstate),
  // 그 popstate에서 다시 깔지 않고 한 칸 더 뺀다
  let exiting = false;
  setExitAction(() => { exiting = true; history.back(); });
  window.addEventListener('popstate', () => {
    if (exiting) { history.back(); return; }
    handleBack();
    history.pushState({ dodBack: true }, '');
  });
}
