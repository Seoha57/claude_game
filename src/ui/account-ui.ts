// 계정 화면 (2026-12-02) — 처음 실행할 때 한 번, 그리고 제목 화면의 계정 버튼·리더보드 등록에서 연다.
//   로그인 안 함 → 게스트로 시작 / 구글 / 이메일(로그인·가입·비밀번호 재설정) / 나중에
//   로그인했는데 닉네임 없음 → 닉네임 정하기 (한 번, 고정)
//   다 됨 → 닉네임·로그인 방식, 게스트면 구글·이메일 계정에 잇기, 로그아웃
import { el } from './dom';
import { ic } from './art';
import { setScreen, getScreen } from '../state';
import { t, getLang, setLang } from '../i18n';
import { applyRarityLabels } from './rarity';
import { playSfx } from '../audio';
import {
  cachedAccount, refreshAccount, claimNickname, signOutAccount, fb, markAccountSeen, deleteAccount, checkNicknameAvailable,
  isAdminAccount, adminListNicknames, adminResetNickname, adminListErrors, adminListFeedback, adminFunnel,
} from '../account';
import type { NicknameError, AdminProfile, AdminErrorDay, AdminFeedback, AdminFunnelDay } from '../account';
import { FUNNEL_STEPS, type FunnelStep } from '../funnel';
import type { Screen } from '../types';

let returnTo: Screen = 'title';
let busy = false;
let message = '';
let emailOpen = false;
/** 구글 계정이 이미 다른 계정에 쓰이고 있을 때, 그 계정으로 들어갈 수 있는 자격 */
let pendingCredential: unknown = null;
/** 계정 삭제 칸을 펼쳤나 (웹 주소 /?account=delete로 들어오면 펼친 채) */
let deleteOpen = false;
/** 화면을 다시 그려도 적던 이메일이 지워지지 않게 (비밀번호는 남기지 않는다) */
let emailDraft = '';

/** 새로 만드는 비밀번호의 최소 길이 (2026-12-03, Firebase 기본 6자에서 올렸다). 콘솔 비밀번호 정책도 8자. */
export const PASSWORD_MIN = 8;

// 닉네임 칸 — 적는 동안 쓸 수 있는지 서버에 미리 묻는다 (2026-12-03)
let nickDraft = '';
/** 마지막으로 확인한 이름과 결과. 'checking'은 묻는 중 */
let nickStatus: { name: string; result: 'checking' | 'ok' | NicknameError } | null = null;
let nickTimer: ReturnType<typeof setTimeout> | null = null;
const NICK_CHECK_DELAY = 400;
/** 이름을 바꿔도 풀리지 않는 까닭으로 닉네임을 못 정했다 — 이때만 닉네임 없이 나가는 버튼을 준다 (2026-12-30).
 *  서버 쓰기 한도(KV 하루 1000번)를 다 쓴 날이나 연결이 끊긴 때, 나갈 길이 없어 처음 온 사람이 게임을 시작하지 못했다. */
let nickStuck = false;
/** 다른 이름을 고르면 되는 것들 */
const NICK_RETRY: readonly NicknameError[] = ['length', 'chars', 'reserved', 'banned', 'taken'];
function nickFailed(error: NicknameError): void {
  nickStuck = !NICK_RETRY.includes(error);
  message = error === 'network' ? t('지금은 닉네임을 저장하지 못했습니다. 나중에 제목 화면에서 정할 수 있습니다.') : nicknameErrorText(error);
}

// 닉네임 관리 칸 (관리자 계정에만, 2026-12-03)
let adminOpen = false;
let adminList: AdminProfile[] | 'loading' | null = null;
let adminMsg = '';

/** 계정 화면을 연다. 닫으면 from 화면으로 돌아간다. */
export function openAccount(from: Screen = getScreen(), opts: { deleteOpen?: boolean } = {}): void {
  if (from !== 'account') returnTo = from;
  message = '';
  emailOpen = false;
  pendingCredential = null;
  deleteOpen = !!opts.deleteOpen;
  nickDraft = '';
  nickStatus = null;
  nickStuck = false;
  setScreen('account');
}

// "본 것"은 화면을 연 순간이 아니라 떠나거나 로그인했을 때 남긴다. 처음 방문하면 서비스워커가 붙으며
// 페이지를 한 번 다시 불러오는데(main.ts), 연 순간 남기면 계정 화면이 잠깐 떴다가 사라졌다 (2026-12-02 e2e).
function close(): void {
  markAccountSeen();
  setScreen(returnTo === 'account' ? 'title' : returnTo);
}

function rerender(): void {
  setScreen('account');
}

/** Firebase 오류 코드 → 사람이 읽을 문장 */
export function authErrorText(e: unknown): string {
  const code = (e as { code?: string; message?: string })?.code ?? (e as Error)?.message ?? '';
  switch (code) {
    case 'auth/popup-closed-by-user': case 'auth/cancelled-popup-request': return '';
    case 'auth/operation-not-allowed': case 'auth/admin-restricted-operation':
      return t('이 로그인 방식은 아직 열려 있지 않습니다. 다른 방식을 써 주세요.');
    case 'auth/email-already-in-use': return t('이미 가입된 이메일입니다. 로그인해 주세요.');
    case 'auth/invalid-credential': case 'auth/wrong-password': case 'auth/user-not-found': case 'auth/invalid-login-credentials':
      return t('이메일 또는 비밀번호가 맞지 않습니다.');
    case 'auth/weak-password': case 'auth/password-does-not-meet-requirements':
      return t('비밀번호는 {n}자 이상이어야 합니다.').replace('{n}', String(PASSWORD_MIN));
    case 'auth/invalid-email': case 'auth/missing-email': return t('이메일 형식이 아닙니다.');
    case 'auth/missing-password': return t('비밀번호를 입력해 주세요.');
    case 'auth/popup-blocked': return t('팝업이 막혔습니다. 브라우저에서 팝업을 허용해 주세요.');
    case 'auth/network-request-failed': return t('네트워크 오류 — 연결을 확인해 주세요.');
    case 'auth/too-many-requests': return t('시도가 너무 많습니다. 잠시 뒤에 다시 해 주세요.');
    case 'auth/provider-already-linked': case 'auth/credential-already-in-use': case 'auth/email-already-linked':
      return t('이미 다른 계정에 연결된 로그인입니다.');
    default: return `${t('로그인에 실패했습니다.')} (${code || 'error'})`;
  }
}

function nicknameErrorText(e: NicknameError): string {
  switch (e) {
    case 'length': return t('닉네임은 2~12자입니다.');
    case 'chars': return t('한글·영문·숫자·밑줄(_)만 쓸 수 있습니다.');
    case 'reserved': return t('쓸 수 없는 닉네임입니다.');
    case 'banned': return t('쓸 수 없는 낱말이 들어 있습니다.');
    case 'taken': return t('이미 쓰는 사람이 있는 닉네임입니다.');
    case 'already_set': return t('닉네임은 이미 정해져 있어 바꿀 수 없습니다.');
    case 'unauthorized': return t('로그인이 풀렸습니다. 다시 로그인해 주세요.');
    default: return t('네트워크 오류 — 연결을 확인해 주세요.');
  }
}

/** 버튼 동작을 감싼다: 한 번에 하나, 끝나면 계정을 다시 읽고 다시 그린다 */
async function run(action: () => Promise<unknown>): Promise<void> {
  if (busy) return;
  busy = true;
  message = '';
  rerender();
  try {
    await action();
    markAccountSeen();
    await refreshAccount();
  } catch (e) {
    const mod = await fb();
    if (e instanceof mod.AccountInUseError) {
      pendingCredential = e.credential;
      message = t('이 구글 계정은 이미 다른 계정에 연결돼 있습니다. 그 계정으로 들어가면 지금 게스트의 닉네임은 버려지고, 이 기기의 진행은 그 계정 세이브와 합쳐집니다.');
    } else {
      message = authErrorText(e);
    }
  } finally {
    busy = false;
    rerender();
  }
}

/**
 * 가입·잇기 전에 비밀번호 길이를 본다. Firebase 콘솔 정책도 8자라 서버에서도 거르지만,
 * 정책을 켜기 전 만든 6~7자 계정의 로그인은 막지 않으려고 로그인에는 쓰지 않는다.
 */
async function signUpWithPassword(email: string, password: string): Promise<unknown> {
  if (password.length < PASSWORD_MIN) throw Object.assign(new Error('weak'), { code: 'auth/weak-password' });
  return (await fb()).emailSignUp(email, password);
}

function emailForm(mode: 'login' | 'link'): HTMLElement {
  const box = el('div', { class: 'account-email' });
  const email = el('input', { type: 'email', placeholder: t('이메일'), autocomplete: 'email', class: 'account-input' }) as HTMLInputElement;
  email.value = emailDraft;
  email.addEventListener('input', () => { emailDraft = email.value; });
  const pw = el('input', {
    type: 'password', minLength: mode === 'link' ? PASSWORD_MIN : undefined,
    placeholder: (mode === 'login' ? t('비밀번호 (가입은 {n}자 이상)') : t('비밀번호 ({n}자 이상)')).replace('{n}', String(PASSWORD_MIN)),
    autocomplete: mode === 'login' ? 'current-password' : 'new-password', class: 'account-input',
  }) as HTMLInputElement;
  box.appendChild(email);
  box.appendChild(pw);
  const row = el('div', { class: 'account-row' });
  if (mode === 'login') {
    row.appendChild(el('button', { class: 'account-btn', onClick: () => run(async () => (await fb()).emailSignIn(email.value.trim(), pw.value)) }, t('로그인')));
    row.appendChild(el('button', { class: 'account-btn', onClick: () => run(() => signUpWithPassword(email.value.trim(), pw.value)) }, t('가입')));
  } else {
    row.appendChild(el('button', { class: 'account-btn', onClick: () => run(() => signUpWithPassword(email.value.trim(), pw.value)) }, t('이메일 계정으로 잇기')));
  }
  box.appendChild(row);
  if (mode === 'login') {
    box.appendChild(el('button', {
      class: 'account-link-btn',
      onClick: () => run(async () => {
        await (await fb()).resetPassword(email.value.trim());
        message = t('비밀번호 재설정 메일을 보냈습니다.');
      }),
    }, t('비밀번호를 잊었어요')));
  }
  return box;
}

function kindLabel(kind: string, email?: string): string {
  if (kind === 'anonymous') return t('게스트');
  if (kind === 'google.com') return `Google${email ? ` · ${email}` : ''}`;
  if (kind === 'password') return `${t('이메일')}${email ? ` · ${email}` : ''}`;
  return kind;
}

export function renderAccount(): HTMLElement {
  const acc = cachedAccount();
  const wrapper = el('div', { class: 'end-screen account-screen' });
  const h = el('h1', { style: { color: 'var(--accent)' } });
  h.innerHTML = `${ic('mask')} ${t('계정')}`;
  wrapper.appendChild(h);
  const msg = el('div', { class: 'account-msg' }, busy ? t('잠시만요...') : message);
  const disable = (b: HTMLElement) => { if (busy) b.setAttribute('disabled', ''); return b; };

  if (!acc) {
    wrapper.appendChild(el('div', { class: 'account-intro' },
      t('로그인하면 기기를 바꿔도 진행이 남고, 리더보드에 고정 닉네임으로 올라갑니다. 로그인 없이도 게임은 할 수 있습니다.')));
    const col = el('div', { class: 'account-col' });
    col.appendChild(disable(el('button', { class: 'account-btn primary', onClick: () => run(async () => (await fb()).guestSignIn()) },
      t('게스트로 시작'))));
    const g = disable(el('button', { class: 'account-btn', onClick: () => run(async () => (await fb()).googleSignInOrLink()) }));
    g.innerHTML = `<b>G</b> ${t('Google로 로그인')}`;
    col.appendChild(g);
    col.appendChild(disable(el('button', { class: 'account-btn', onClick: () => { emailOpen = !emailOpen; rerender(); } }, t('이메일로 로그인 / 가입'))));
    if (emailOpen) col.appendChild(emailForm('login'));
    wrapper.appendChild(col);
    wrapper.appendChild(msg);
    wrapper.appendChild(el('div', { class: 'account-note' }, t('게스트는 나중에 구글·이메일 계정에 이을 수 있습니다. 이어도 닉네임과 기록은 그대로입니다.')));
    if (deleteOpen) {
      wrapper.appendChild(el('div', { class: 'account-warn' }, t('계정을 지우려면 먼저 그 계정으로 로그인하세요. 게스트였다면 그 기기·브라우저에서 이 화면을 여세요.')));
    }
    wrapper.appendChild(el('button', { class: 'account-back', onClick: close }, t('나중에')));
    // 처음 켜면 이 화면이 먼저라 설정에 못 간다 — 폰 언어와 다른 말로 하고 싶은 사람이 여기서 바꾼다. 글자는 바뀔 언어로 적는다
    const other = getLang() === 'ko' ? 'en' : 'ko';
    wrapper.appendChild(el('button', { class: 'account-lang', lang: other, onClick: () => { playSfx('click'); setLang(other); applyRarityLabels(); rerender(); } },
      other === 'en' ? '🌐 English' : '🌐 한국어'));
    return wrapper;
  }

  // 로그인함
  const card = el('div', { class: 'account-card' });
  card.appendChild(el('div', { class: 'account-nick' }, acc.nickname ?? t('닉네임 없음')));
  card.appendChild(el('div', { class: 'account-kind' }, kindLabel(acc.kind, acc.email)));
  wrapper.appendChild(card);

  if (!acc.nickname) {
    const box = el('div', { class: 'account-col' });
    box.appendChild(el('div', { class: 'account-intro' },
      t('리더보드에 쓸 닉네임을 정하세요. 2~12자, 한글·영문·숫자·밑줄(_). 한 번 정하면 바꿀 수 없습니다.')));
    const input = el('input', { type: 'text', maxLength: 12, placeholder: t('닉네임'), class: 'account-input' }) as HTMLInputElement;
    input.value = nickDraft;
    const status = el('div', { class: 'account-nick-status' });
    const claimBtn = el('button', {
      class: 'account-btn primary',
      onClick: async () => {
        const name = input.value.trim();
        if (!name || busy) return;
        nickDraft = input.value;
        // 미리 확인이 아직이거나 다른 이름이면 지금 묻는다
        if (nickStatus?.name !== name || nickStatus.result !== 'ok') {
          await checkNick(name);
          if (nickStatus?.name !== name) return;
          const r = nickStatus.result;
          if (r !== 'ok') {
            if (r !== 'checking' && !NICK_RETRY.includes(r)) { nickFailed(r); nickStatus = null; rerender(); }
            return;
          }
        }
        if (!confirm(t('"{n}"(으)로 정할까요? 나중에 바꿀 수 없습니다.').replace('{n}', name))) return;
        busy = true; message = ''; rerender();
        void claimNickname(name).then((r) => {
          busy = false;
          if ('error' in r) {
            nickFailed(r.error);
            nickStatus = nickStuck ? null : { name, result: r.error };
          } else {
            message = ''; nickDraft = ''; nickStatus = null; nickStuck = false; playSfx('upgrade');
            // 정했으면 할 일은 끝났다 — 돌아가기를 한 번 더 누르게 하지 않는다 (2026-12-07 테스터)
            if (getScreen() === 'account') { close(); return; }
          }
          rerender();
        });
      },
    }, t('닉네임 정하기')) as HTMLButtonElement;
    const paint = () => {
      const name = input.value.trim();
      const st = nickStatus?.name === name ? nickStatus.result : null;
      status.textContent = !name || !st ? '' : st === 'checking' ? t('확인하는 중...') : st === 'ok' ? t('쓸 수 있는 닉네임입니다.') : nicknameErrorText(st);
      status.className = `account-nick-status${st === 'ok' ? ' ok' : st && st !== 'checking' ? ' bad' : ''}`;
      // 네트워크 오류면 막지 않는다 — 누르면 다시 묻는다
      const blocked = busy || !name || (!!st && st !== 'ok' && st !== 'checking' && st !== 'network' && st !== 'unauthorized');
      claimBtn.disabled = blocked;
    };
    const checkNick = async (name: string) => {
      nickStatus = { name, result: 'checking' };
      paint();
      const r = await checkNicknameAvailable(name);
      if (nickDraft.trim() !== name) return; // 그새 다른 이름을 적었다
      nickStatus = { name, result: 'ok' in r ? 'ok' : r.error };
      if (status.isConnected) paint();
      else if (getScreen() === 'account') rerender(); // 묻는 사이 화면이 다시 그려졌다
    };
    input.addEventListener('input', () => {
      nickDraft = input.value;
      if (nickTimer) clearTimeout(nickTimer);
      const name = input.value.trim();
      paint();
      if (!name) return;
      nickTimer = setTimeout(() => { nickTimer = null; void checkNick(name); }, NICK_CHECK_DELAY);
    });
    paint();
    box.appendChild(input);
    box.appendChild(status);
    box.appendChild(claimBtn);
    if (nickStuck) {
      box.appendChild(msg); // 왜 못 정했는지는 나가는 버튼 바로 위에
      box.appendChild(el('button', { class: 'account-btn account-back', onClick: close }, t('나중에 정하고 계속하기')));
    }
    wrapper.appendChild(box);
  }

  const showMsg = () => { if (!msg.parentNode) wrapper.appendChild(msg); };
  if (pendingCredential) {
    showMsg();
    wrapper.appendChild(disable(el('button', {
      class: 'account-btn',
      onClick: () => { const c = pendingCredential; pendingCredential = null; void run(async () => (await fb()).signInWithExisting(c as never)); },
    }, t('그 계정으로 들어가기'))));
    wrapper.appendChild(el('button', { class: 'account-link-btn', onClick: () => { pendingCredential = null; message = ''; rerender(); } }, t('취소')));
  } else if (acc.kind === 'anonymous') {
    const link = el('div', { class: 'account-col' });
    link.appendChild(el('div', { class: 'account-warn' },
      t('게스트 계정은 이 기기나 브라우저 데이터를 잃으면 되찾을 수 없습니다. 계정에 이어 두세요 — 닉네임과 기록은 그대로입니다.')));
    const g = disable(el('button', { class: 'account-btn', onClick: () => run(async () => (await fb()).googleSignInOrLink()) }));
    g.innerHTML = `<b>G</b> ${t('Google 계정에 잇기')}`;
    link.appendChild(g);
    link.appendChild(disable(el('button', { class: 'account-btn', onClick: () => { emailOpen = !emailOpen; rerender(); } }, t('이메일 계정에 잇기'))));
    if (emailOpen) link.appendChild(emailForm('link'));
    wrapper.appendChild(link);
    showMsg();
  } else {
    showMsg();
  }

  // 계정 삭제 (플레이 정책: 앱에서 가입하면 앱에서 지울 수 있어야 한다)
  if (deleteOpen) {
    const box = el('div', { class: 'account-col account-delete' });
    box.appendChild(el('div', { class: 'account-warn' },
      t('계정을 지우면 닉네임·클라우드 세이브·리더보드 기록이 영구히 삭제되고 되돌릴 수 없습니다. 이 기기의 진행은 남습니다.')));
    const pw = el('input', { type: 'password', placeholder: t('비밀번호'), autocomplete: 'current-password', class: 'account-input' }) as HTMLInputElement;
    if (acc.kind === 'password') box.appendChild(pw);
    box.appendChild(disable(el('button', {
      class: 'account-btn danger',
      onClick: () => {
        if (busy || !confirm(t('정말 계정을 삭제할까요? 되돌릴 수 없습니다.'))) return;
        busy = true; message = ''; rerender();
        void deleteAccount(acc.kind === 'password' ? pw.value : undefined).then((r) => {
          busy = false;
          if ('ok' in r) { deleteOpen = false; message = t('계정을 삭제했습니다.'); }
          else message = authErrorText(r.error);
          rerender();
        });
      },
    }, t('계정 영구 삭제'))));
    box.appendChild(el('button', { class: 'account-link-btn', onClick: () => { deleteOpen = false; rerender(); } }, t('취소')));
    wrapper.appendChild(box);
  }

  if (isAdminAccount(acc)) { wrapper.appendChild(adminFunnelPanel()); wrapper.appendChild(adminFeedbackPanel()); wrapper.appendChild(adminPanel()); wrapper.appendChild(adminErrorPanel()); }

  wrapper.appendChild(el('button', {
    class: 'account-link-btn danger',
    onClick: () => {
      const warn = acc.kind === 'anonymous'
        ? t('게스트에서 로그아웃하면 이 게스트 계정(닉네임·기록)으로 다시 들어올 수 없습니다. 로그아웃할까요?')
        : t('로그아웃할까요? 이 기기의 진행은 남아 있습니다.');
      if (!confirm(warn)) return;
      void run(() => signOutAccount());
    },
  }, t('로그아웃')));
  if (!deleteOpen) wrapper.appendChild(el('button', { class: 'account-link-btn danger', onClick: () => { deleteOpen = true; rerender(); } }, t('계정 삭제')));
  // 닉네임을 정하기 전에는 돌아가지 않는다 — 정하거나 로그아웃한다 (2026-12-07 테스터: 게스트로 시작하고 닉네임 없이 넘어갔다).
  // 저장이 안 될 때만 위의 "나중에 정하고 계속하기"로 나간다 (nickStuck)
  if (acc.nickname) wrapper.appendChild(el('button', { class: 'account-back', onClick: close }, `← ${t('돌아가기')}`));
  return wrapper;
}

// 처음 온 사람 (관리자 계정에만, 2026-12-31) — 처음 켠 사람이 어디까지 갔나 (src/funnel.ts)
let fnOpen = false;
let fnDays: AdminFunnelDay[] | 'loading' | null = null;
let fnMsg = '';
let fnSpan = 7;
const FN_DAYS = 30;
const FN_LABELS: Record<FunnelStep, () => string> = {
  open: () => t('처음 켬'),
  select: () => t('직업 고르는 화면'),
  battle: () => t('첫 전투 시작'),
  battle_win: () => t('첫 전투 승리'),
  run_end: () => t('첫 판 끝 (승패 모두)'),
  run2: () => t('둘째 판 전투'),
  boss1: () => t('1챕터 보스 처치'),
  clear: () => t('첫 클리어'),
  day2: () => t('다른 날 다시 옴'),
};

function adminFunnelPanel(): HTMLElement {
  const box = el('div', { class: 'account-col account-admin' });
  box.appendChild(el('button', {
    class: 'account-btn',
    onClick: () => {
      fnOpen = !fnOpen; fnMsg = '';
      if (!fnOpen) { rerender(); return; }
      fnDays = 'loading'; rerender();
      void adminFunnel(FN_DAYS).then((r) => {
        if (Array.isArray(r)) fnDays = r;
        else { fnDays = null; fnMsg = r.error === 'forbidden' ? t('관리자 계정이 아닙니다.') : t('네트워크 오류 — 연결을 확인해 주세요.'); }
        rerender();
      });
    },
  }, fnOpen ? t('처음 온 사람 닫기') : t('처음 온 사람')));
  if (!fnOpen) return box;
  if (fnMsg) box.appendChild(el('div', { class: 'account-msg' }, fnMsg));
  if (fnDays === 'loading') { box.appendChild(el('div', { class: 'account-note' }, t('잠시만요...'))); return box; }
  if (!fnDays) return box;
  const tabs = el('div', { class: 'lb-tabs' });
  for (const n of [1, 7, FN_DAYS]) {
    tabs.appendChild(el('button', { class: `lb-tab${fnSpan === n ? ' active' : ''}`, onClick: () => { fnSpan = n; rerender(); } },
      n === 1 ? t('오늘') : t('{n}일').replace('{n}', String(n))));
  }
  box.appendChild(tabs);
  const from = new Date(Date.now() - (fnSpan - 1) * 86_400_000).toISOString().slice(0, 10);
  const span = fnDays.filter((d) => d.date >= from);
  const sum = (k: 'web' | 'app', i: number) => span.reduce((n, d) => n + (d[k][i] ?? 0), 0);
  const total = sum('web', 0) + sum('app', 0);
  if (!total) { box.appendChild(el('div', { class: 'account-note' }, t('아직 기록이 없습니다.'))); return box; }
  const table = el('div', { class: 'admin-funnel' },
    el('div', { class: 'admin-funnel-row head' }, el('span'), el('span', {}, t('모두')), el('span', {}, '%'), el('span', {}, t('앱')), el('span', {}, t('웹'))));
  FUNNEL_STEPS.forEach((step, i) => {
    const web = sum('web', i), app = sum('app', i);
    const pct = Math.round((web + app) / total * 100);
    table.appendChild(el('div', { class: 'admin-funnel-row', style: { background: `linear-gradient(90deg, rgba(212,160,91,0.2) ${pct}%, transparent ${pct}%)` } },
      el('span', {}, FN_LABELS[step]()), el('b', {}, String(web + app)), el('span', {}, `${pct}%`), el('span', {}, String(app)), el('span', {}, String(web))));
  });
  box.appendChild(table);
  box.appendChild(el('div', { class: 'account-note' }, t('그 기간에 처음 켠 사람이 지금까지 간 곳입니다. 날짜는 오전 9시에 바뀌고, 하루 60명까지 셉니다.')));
  return box;
}

// 의견함 (관리자 계정에만, 2026-12-10) — 게임 안 "의견·버그 보내기"로 온 글(src/ui/feedback.ts), 최근 30일 새것부터
let fbOpen = false;
let fbItems: AdminFeedback[] | 'loading' | null = null;
let fbMsg = '';
const FB_DAYS = 30;

function adminFeedbackPanel(): HTMLElement {
  const box = el('div', { class: 'account-col account-admin' });
  box.appendChild(el('button', {
    class: 'account-btn',
    onClick: () => {
      fbOpen = !fbOpen; fbMsg = '';
      if (!fbOpen) { rerender(); return; }
      fbItems = 'loading'; rerender();
      void adminListFeedback(FB_DAYS).then((r) => {
        if (Array.isArray(r)) fbItems = r;
        else { fbItems = null; fbMsg = r.error === 'forbidden' ? t('관리자 계정이 아닙니다.') : t('네트워크 오류 — 연결을 확인해 주세요.'); }
        rerender();
      });
    },
  }, fbOpen ? t('의견함 닫기') : t('의견함')));
  if (!fbOpen) return box;
  if (fbMsg) box.appendChild(el('div', { class: 'account-msg' }, fbMsg));
  if (fbItems === 'loading') { box.appendChild(el('div', { class: 'account-note' }, t('잠시만요...'))); return box; }
  if (!fbItems) return box;
  box.appendChild(el('div', { class: 'account-note' },
    t('최근 {d}일 · 의견 {n}개').replace('{d}', String(FB_DAYS)).replace('{n}', String(fbItems.length))));
  if (!fbItems.length) { box.appendChild(el('div', { class: 'account-note' }, t('의견이 없습니다.'))); return box; }
  for (const f of fbItems) {
    const row = el('div', { class: 'admin-err-row admin-fb-row' },
      el('div', { class: 'admin-err-meta' }, `${new Date(f.at).toLocaleString()} · ${f.lang}${f.native ? ' · app' : ''}${f.dev ? ' · DEV' : ''}`),
      el('div', { class: 'admin-fb-msg' }, f.message),
    );
    if (f.info) row.appendChild(el('pre', {}, f.info));
    box.appendChild(row);
  }
  return box;
}

// 오류 기록 칸 (관리자 계정에만, 2026-12-04) — 게임이 보낸 오류(src/error-report.ts)를 최근 7일치 묶어서
let errOpen = false;
let errDays: AdminErrorDay[] | 'loading' | null = null;
let errMsg = '';
const ERR_DAYS = 7;

function adminErrorPanel(): HTMLElement {
  const box = el('div', { class: 'account-col account-admin' });
  box.appendChild(el('button', {
    class: 'account-btn',
    onClick: () => {
      errOpen = !errOpen; errMsg = '';
      if (!errOpen) { rerender(); return; }
      errDays = 'loading'; rerender();
      void adminListErrors(ERR_DAYS).then((r) => {
        if (Array.isArray(r)) errDays = r;
        else { errDays = null; errMsg = r.error === 'forbidden' ? t('관리자 계정이 아닙니다.') : t('네트워크 오류 — 연결을 확인해 주세요.'); }
        rerender();
      });
    },
  }, errOpen ? t('오류 기록 닫기') : t('오류 기록')));
  if (!errOpen) return box;
  if (errMsg) box.appendChild(el('div', { class: 'account-msg' }, errMsg));
  if (errDays === 'loading') { box.appendChild(el('div', { class: 'account-note' }, t('잠시만요...'))); return box; }
  if (!errDays) return box;
  // 여러 날에 걸친 같은 오류는 합친다
  const merged = new Map<string, AdminErrorDay['groups'][number]>();
  for (const d of errDays) for (const g of d.groups) {
    const m = merged.get(g.fp);
    if (!m) merged.set(g.fp, { ...g, samples: [...g.samples] });
    else { m.count += g.count; m.first = Math.min(m.first, g.first); m.last = Math.max(m.last, g.last); m.samples = [...m.samples, ...g.samples].sort((a, b) => b.at - a.at).slice(0, 3); }
  }
  const groups = [...merged.values()].sort((a, b) => b.count - a.count || b.last - a.last);
  const total = groups.reduce((n, g) => n + g.count, 0);
  box.appendChild(el('div', { class: 'account-note' },
    t('최근 {d}일 · 오류 {n}종 · {m}번').replace('{d}', String(ERR_DAYS)).replace('{n}', String(groups.length)).replace('{m}', String(total))));
  if (!groups.length) { box.appendChild(el('div', { class: 'account-note' }, t('오류가 없습니다.'))); return box; }
  for (const g of groups.slice(0, 30)) {
    const s = g.samples[0];
    const row = el('div', { class: 'admin-err-row' },
      el('div', { class: 'admin-err-head' }, el('span', { class: 'admin-err-msg' }, g.message), el('span', { class: 'admin-err-count' }, `×${g.count}`)),
      el('div', { class: 'admin-err-meta' }, `${new Date(g.last).toLocaleString()} · ${s ? `${s.screen}${s.run ? ` · ${s.run}` : ''} · ${s.build} · ${s.device} · ${s.viewport}${s.native ? ' · app' : ''}` : ''}`),
    );
    if (g.stack) row.appendChild(el('pre', {}, g.stack));
    box.appendChild(row);
  }
  return box;
}

function loadAdminList(): void {
  adminList = 'loading';
  rerender();
  void adminListNicknames().then((r) => {
    if (Array.isArray(r)) { adminList = r; }
    else { adminList = null; adminMsg = r.error === 'forbidden' ? t('관리자 계정이 아닙니다.') : t('네트워크 오류 — 연결을 확인해 주세요.'); }
    rerender();
  });
}

/** 닉네임 관리 — 걸리는 이름이 위에. 지우면 그 사람은 다음에 새로 정한다. 리더보드 기록은 남고 이름만 가린다. */
function adminPanel(): HTMLElement {
  const box = el('div', { class: 'account-col account-admin' });
  box.appendChild(el('button', {
    class: 'account-btn',
    onClick: () => { adminOpen = !adminOpen; adminMsg = ''; if (adminOpen) loadAdminList(); else rerender(); },
  }, adminOpen ? t('닉네임 관리 닫기') : t('닉네임 관리')));
  if (!adminOpen) return box;
  if (adminMsg) box.appendChild(el('div', { class: 'account-msg' }, adminMsg));
  if (adminList === 'loading') { box.appendChild(el('div', { class: 'account-note' }, t('잠시만요...'))); return box; }
  if (!adminList) return box;
  const flagged = adminList.filter((p) => p.flag).length;
  box.appendChild(el('div', { class: 'account-note' },
    t('닉네임 {n}개 · 지금 기준으로 걸리는 이름 {m}개').replace('{n}', String(adminList.length)).replace('{m}', String(flagged))));
  const list = el('div', { class: 'admin-nick-list' });
  for (const p of adminList) {
    const row = el('div', { class: `admin-nick-row${p.flag ? ' flagged' : ''}` });
    const info = el('div', { class: 'admin-nick-info' });
    info.appendChild(el('b', {}, p.nickname));
    if (p.flag) info.appendChild(el('span', { class: 'admin-nick-flag' }, p.flag === 'banned' ? t('욕설') : t('예약어')));
    info.appendChild(el('span', { class: 'admin-nick-date' }, new Date(p.createdAt).toLocaleDateString()));
    row.appendChild(info);
    const act = (block: boolean) => () => {
      const q = block
        ? t('"{n}"을(를) 지우고 이 이름을 아무도 못 쓰게 막을까요?')
        : t('"{n}"을(를) 지울까요? 그 사람은 다음에 새 닉네임을 정합니다.');
      if (!confirm(q.replace('{n}', p.nickname))) return;
      void adminResetNickname(p.uid, block).then((r) => {
        adminMsg = 'error' in r ? `${t('지우지 못했습니다.')} (${r.error})`
          : t('"{n}"을(를) 지웠습니다. 리더보드 기록 {m}개의 이름을 가렸습니다.').replace('{n}', r.nickname).replace('{m}', String(r.renamed));
        loadAdminList();
      });
    };
    const btns = el('div', { class: 'admin-nick-btns' });
    btns.appendChild(el('button', { class: 'account-link-btn danger', onClick: act(false) }, t('지우기')));
    btns.appendChild(el('button', { class: 'account-link-btn danger', onClick: act(true) }, t('지우고 막기')));
    row.appendChild(btns);
    list.appendChild(row);
  }
  box.appendChild(list);
  return box;
}
