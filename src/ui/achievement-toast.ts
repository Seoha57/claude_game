import { el } from './dom';
import type { AchievementDef } from '../achievements';
import { playSfx } from '../audio';
import { ic } from './art';
import { t } from '../i18n';
import { getScreen } from '../state';

// 위치: 전투 중엔 위(아래는 손패), 그 밖의 화면은 아래. 2026-12-03까지 늘 위에 떠서 승리·패배·
// 챕터 클리어 화면 제목을 덮었다 — 도전과제는 바로 그 순간(첫 승리, 첫 패배) 가장 많이 터진다.
// 같이 터지면 같은 자리에 겹쳐 하나만 보였으므로 떠 있는 것 위·아래로 쌓는다.
/**
 * notice: 도전과제가 아닌 알림(직업 해금·무작위 강화 결과 등). 머리글 "도전과제 달성!" 대신 알림 머리글을
 * 쓰고 설명 줄을 보인다 — 2026-12-03까지 알림도 "도전과제 달성!"과 제목만 떠서 어떤 직업이 열렸는지,
 * 어떤 카드가 강화됐는지가 안 보였다.
 */
export function showAchievementToast(def: AchievementDef, notice = false): void {
  let bottom = false;
  try { bottom = getScreen() !== 'combat'; } catch { /* 화면 상태가 없으면 위 */ }
  const toast = el('div', { class: `achievement-toast${bottom ? ' at-bottom' : ''}` });
  toast.appendChild(el('div', { class: 'toast-emoji' }, def.emoji));
  const content = el(
    'div',
    { class: 'toast-content' },
    (() => { const d = el('div', { class: 'toast-label' }); d.innerHTML = notice ? `${ic('sparkle')} ${def.title}` : `${ic('medal')} ${t('도전과제 달성!')}`; return d; })(),
    el('div', { class: 'toast-title' }, notice ? def.description : def.title),
  );
  toast.appendChild(content);
  const live = [...document.querySelectorAll<HTMLElement>('.achievement-toast:not(.fade-out)')]
    .filter((x) => x.classList.contains('at-bottom') === bottom);
  const offset = live.reduce((sum, x) => sum + x.offsetHeight + 8, 0);
  if (offset) toast.style.setProperty('--stack', `${offset}px`);
  document.body.appendChild(toast);
  playSfx('relic');
  setTimeout(() => toast.classList.add('fade-out'), 2800);
  setTimeout(() => toast.remove(), 3200);
}
