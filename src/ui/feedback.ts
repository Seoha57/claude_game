// 의견·버그 보내기 (2026-12-04) — 게임 안에 테스터가 의견을 보낼 길이 없었다.
// 메일 앱을 열어 받는 사람·제목·본문을 채운다. 본문에는 버전·기기·화면 크기·언어·지금 화면·진행 중인 런·최근 오류가
// 미리 들어가서 테스터는 한 줄만 적으면 된다. 메일 앱이 없는 컴퓨터를 위해 "내용 복사"와 주소도 보여 준다.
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
  const btns = el('div', { class: 'feedback-btns' });
  btns.appendChild(el('button', {
    class: 'feedback-send',
    onClick: () => { location.href = feedbackMailto(text.value, info); },
  }, t('메일로 보내기')));
  btns.appendChild(el('button', {
    class: 'feedback-copy',
    onClick: () => {
      const all = `${text.value.trim()}\n\n---\n${info}`;
      const done = () => { msg.textContent = `${t('복사했습니다.')} → ${FEEDBACK_EMAIL}`; };
      try {
        void navigator.clipboard.writeText(all).then(done, () => { text.value = all; text.select(); msg.textContent = t('복사가 막혀 있어요. 위 칸을 길게 눌러 복사해 주세요.'); });
      } catch { text.value = all; text.select(); }
    },
  }, t('내용 복사')));
  box.appendChild(btns);
  box.appendChild(msg);
  box.appendChild(el('div', { class: 'feedback-addr' }, `${t('받는 곳')}: ${FEEDBACK_EMAIL}`));

  document.body.appendChild(overlay);
  setTimeout(() => text.focus(), 50);
}
