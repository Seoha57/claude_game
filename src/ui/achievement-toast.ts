import { el } from './dom';
import type { AchievementDef } from '../achievements';
import { playSfx } from '../audio';
import { ic } from './art';
import { t } from '../i18n';
import { getScreen } from '../state';

// 위치: 전투 중엔 위(아래는 손패), 그 밖의 화면은 아래. 2026-12-03까지 늘 위에 떠서 승리·패배·
// 챕터 클리어 화면 제목을 덮었다 — 도전과제는 바로 그 순간(첫 승리, 첫 패배) 가장 많이 터진다.
// 같이 터지면: 전투 중엔 아래로 쌓고, 그 밖의 화면에서는 하나씩 차례로 띄운다. 쌓아 올렸더니 첫 진엔딩에서
// 넷이 엔딩 이야기와 기록을 덮었다 (2026-12-29).
/**
 * notice: 도전과제가 아닌 알림(직업 해금·무작위 강화 결과 등). 머리글 "도전과제 달성!" 대신 알림 머리글을
 * 쓰고 설명 줄을 보인다 — 2026-12-03까지 알림도 "도전과제 달성!"과 제목만 떠서 어떤 직업이 열렸는지,
 * 어떤 카드가 강화됐는지가 안 보였다.
 */
export function showAchievementToast(def: AchievementDef, notice = false): void {
  if (inCombat()) { pop(def, notice, 2800); return; }
  waiting.push([def, notice]);
  if (!busy) next();
}

const waiting: [AchievementDef, boolean][] = [];
let busy = false;

function inCombat(): boolean {
  try { return getScreen() === 'combat'; } catch { return true; /* 화면 상태가 없으면 위 */ }
}

/** 기다리는 것이 있으면 짧게(1.7초), 마지막 하나는 원래대로 2.8초 */
function next(): void {
  const item = waiting.shift();
  busy = !!item;
  if (!item) return;
  const leave = pop(item[0], item[1]);
  const go = () => { leave(); setTimeout(next, 300); };
  setTimeout(() => { if (waiting.length) go(); else setTimeout(go, 1100); }, 1700);
}

/** 하나를 띄우고 걷는 함수를 돌려준다. ms를 주면 저절로 걷힌다 */
function pop(def: AchievementDef, notice: boolean, ms?: number): () => void {
  const bottom = !inCombat();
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
  const leave = () => { toast.classList.add('fade-out'); setTimeout(() => toast.remove(), 400); };
  if (ms) setTimeout(leave, ms);
  return leave;
}
