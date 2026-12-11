// 의견·버그 보내기 (2026-12-04) — 게임 안에 테스터가 의견을 보낼 길이 없었다.
// "보내기"는 서버 의견함(/api/feedback, functions/_lib/feedback.ts)으로 바로 보내고 "전달되었습니다" 창을 띄운다
// (2026-12-10 테스터: 메일 앱을 열어 주기만 해서 보내졌는지 알 수 없었다). 관리자는 계정 화면 → "의견함"에서 본다.
// 글에는 버전·기기·화면 크기·언어·지금 화면·진행 중인 런·최근 오류가 같이 들어가고, 무엇이 가는지 화면에 보여 준다.
// 계정·IP는 보내지 않는다. 메일로 보내기·내용 복사는 아래 작은 버튼으로 남겨 둔다(답장을 받고 싶은 사람용).
// 내 컴퓨터(localhost)·자동 점검(navigator.webdriver)에서는 보내지 않고 보낸 것처럼 창만 띄운다 — 운영 의견함에 섞이지 않게.
// 받는 주소는 스토어·개인정보처리방침에 공개한 연락처다.
import { el } from './dom';
import { t, getLang } from '../i18n';
import { ic } from './art';
import { BUILD_ID } from '../build-info';
import { currentContext, deviceSummary, recentErrors } from '../error-report';
import { isNativeApp } from '../native';

export const FEEDBACK_EMAIL = 'ksh1994kr@gmail.com';

/** 메일에 붙는 정보 — 화면에도 그대로 보여 준다(무엇이 같이 가는지 알게) */
export function feedbackInfo(): string {
  const ctx = currentContext();
  const lines = [
    `${t('버전')}: ${BUILD_ID}${isNativeApp() ? ` (${t('앱')})` : ` (${t('웹')})`}`,
    `${t('기기')}: ${deviceSummary()}`,
    `${t('화면 크기')}: ${innerWidth}×${innerHeight} @${Math.round((devicePixelRatio || 1) * 100) / 100}`,
    `${t('언어')}: ${getLang()}`,
    `${t('지금 화면')}: ${ctx.screen}`,
  ];
  if (ctx.run) lines.push(`${t('진행 중인 런')}: ${ctx.run}`);
  for (const e of recentErrors()) {
    lines.push(`${t('최근 오류')}: ${e.message} (${e.screen}, ${new Date(e.at).toISOString().slice(0, 16).replace('T', ' ')})`);
  }
  return lines.join('\n');
}

export function feedbackMailto(message: string, info: string): string {
  const subject = `[${t('덱 오브 던전')}] ${t('의견')}`;
  const body = `${message.trim() || t('(여기에 적어 주세요)')}\n\n---\n${info}`;
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

let forceSend = false;
/** 테스트가 진짜 보내는 길(fetch)을 보려고 켠다 */
export function setFeedbackForceSend(v: boolean): void { forceSend = v; }

function skipSend(): boolean {
  if (forceSend) return false;
  try {
    if (navigator.webdriver) return true;
    const h = location.hostname;
    return h === 'localhost' || h === '127.0.0.1';
  } catch { return true; }
}

/** 의견함으로 보낸다. 받았으면 true */
export async function sendFeedback(message: string, info: string): Promise<boolean> {
  if (skipSend()) { console.info('[feedback] 개발 환경이라 보내지 않음:', message); return true; }
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, info, lang: getLang(), native: isNativeApp() }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** 메일 앱을 연다. location.href를 같은 mailto로 다시 바꾸면 앱(안드로이드 웹뷰)에서 두 번째부터 안 열리는 일이
 *  있어(2026-12-11 테스터), 누를 때마다 새 링크를 만들어 누른다. */
function openMail(url: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function openFeedback(): void {
  document.querySelector('.feedback-overlay')?.remove();
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);

  const box = el('div', { class: 'relic-list-box feedback-box', role: 'dialog' });
  // relic-list-overlay 모양을 같이 쓴다(휴대폰 점검이 화면마다 이 겹창을 걷어 낸다)
  const overlay = el('div', {
    class: 'relic-list-overlay feedback-overlay',
    onClick: (e: MouseEvent) => { if (e.target === overlay) close(); },
  }, box);

  const head = el('div', { class: 'rl-head' });
  const title = el('h2', {});
  title.innerHTML = `${ic('tip')} ${t('의견·버그 보내기')}`;
  head.append(title, el('button', { class: 'rl-close', 'aria-label': t('닫기'), onClick: close }, '✕'));
  box.appendChild(head);

  box.appendChild(el('div', { class: 'feedback-note' }, t('불편했던 점, 버그, 바라는 점을 적어 주세요. 아래 정보가 같이 들어갑니다.')));
  const text = el('textarea', { class: 'feedback-text', rows: '4', placeholder: t('예: 3챕터 보스에서 카드를 눌러도 안 나가요') }) as HTMLTextAreaElement;
  box.appendChild(text);
  const info = feedbackInfo();
  box.appendChild(el('pre', { class: 'feedback-info' }, info));

  const msg = el('div', { class: 'feedback-msg' });
  const send = el('button', { class: 'feedback-send' }, t('보내기')) as HTMLButtonElement;
  send.addEventListener('click', () => {
    const message = text.value.trim();
    if (!message) { msg.className = 'feedback-msg bad'; msg.textContent = t('내용을 적어 주세요.'); text.focus(); return; }
    send.disabled = true; send.textContent = t('보내는 중...'); msg.textContent = '';
    void sendFeedback(message, info).then((ok) => {
      if (ok) { showThanks(); return; }
      send.disabled = false; send.textContent = t('보내기');
      msg.className = 'feedback-msg bad';
      msg.textContent = t('보내지 못했어요. 인터넷 연결을 확인하고 다시 보내거나, 아래 메일로 보내 주세요.');
    });
  });
  box.appendChild(el('div', { class: 'feedback-btns' }, send));
  box.appendChild(msg);

  const alt = el('div', { class: 'feedback-alt' });
  alt.appendChild(el('button', {
    class: 'feedback-mail',
    onClick: () => {
      const url = feedbackMailto(text.value, info);
      openMail(url);
      showMailOpened(url);
    },
  }, t('메일로 보내기')));
  alt.appendChild(el('button', {
    class: 'feedback-copy',
    onClick: () => {
      const all = `${text.value.trim()}\n\n---\n${info}`;
      const done = () => { msg.className = 'feedback-msg'; msg.textContent = `${t('복사했습니다.')} → ${FEEDBACK_EMAIL}`; };
      try {
        void navigator.clipboard.writeText(all).then(done, () => { text.value = all; text.select(); msg.textContent = t('복사가 막혀 있어요. 위 칸을 길게 눌러 복사해 주세요.'); });
      } catch { text.value = all; text.select(); }
    },
  }, t('내용 복사')));
  box.appendChild(alt);
  box.appendChild(el('div', { class: 'feedback-addr' }, `${t('받는 곳')}: ${FEEDBACK_EMAIL}`));

  // 메일 앱을 연 뒤 (2026-12-11 테스터: 메일 앱에서 돌아오면 버튼이 눌린 채로 다시 안 열렸고, 적은 글도 그대로였다).
  // 창을 안내로 바꿔 글을 비우고, 메일이 안 열렸거나 다시 보내고 싶으면 "메일 다시 열기"로 같은 내용을 다시 연다.
  const showMailOpened = (url: string) => {
    box.innerHTML = '';
    box.classList.add('feedback-done');
    box.appendChild(el('div', { class: 'feedback-done-icon' }, '✉️'));
    box.appendChild(el('h2', {}, t('메일 앱을 열었습니다')));
    box.appendChild(el('div', { class: 'feedback-note' }, t('메일 앱에서 보내기를 누르면 전달됩니다. 소중한 의견 감사합니다!')));
    const ok = el('button', { class: 'feedback-send feedback-ok', onClick: close }, t('확인')) as HTMLButtonElement;
    box.appendChild(ok);
    box.appendChild(el('div', { class: 'feedback-alt' },
      el('button', { class: 'feedback-mail', onClick: () => openMail(url) }, t('메일 다시 열기'))));
    ok.focus();
  };

  // 보낸 뒤: 같은 창을 감사 인사로 바꾸고 "확인"으로 닫는다
  const showThanks = () => {
    box.innerHTML = '';
    box.classList.add('feedback-done');
    box.appendChild(el('div', { class: 'feedback-done-icon' }, '✉️'));
    box.appendChild(el('h2', {}, t('의견이 전달되었습니다')));
    box.appendChild(el('div', { class: 'feedback-note' }, t('소중한 의견 감사합니다! 꼼꼼히 읽고 게임에 반영할게요.')));
    const ok = el('button', { class: 'feedback-send feedback-ok', onClick: close }, t('확인')) as HTMLButtonElement;
    box.appendChild(ok);
    ok.focus();
  };

  document.body.appendChild(overlay);
  setTimeout(() => text.focus(), 50);
}
