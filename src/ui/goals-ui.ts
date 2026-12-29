// 제목 화면의 "첫 모험 과제"와 패배 화면의 "다음 목표" (2026-12-30)
import { el } from './dom';
import { artEl, CHARACTER_SVG, CHAR_NAMES } from './art';
import { cardBackUrl } from './art-cardback';
import { FRAMES } from '../card-frame';
import { FIRST_QUESTS, QUEST_TITLE_AT, doneQuests, nextQuest } from '../first-quests';
import { nextGoals, type NextGoal } from '../next-goals';
import { isBeginner } from '../class-unlocks';
import { t } from '../i18n';
import type { RunState } from '../types';

const bar = (have: number, need: number) =>
  el('div', { class: 'goal-bar' }, el('div', { style: { width: `${Math.min(100, Math.round((have / need) * 100))}%` } }));

/** 던전을 처음 깰 때까지만. 접어 두고 다음 것 하나를 보이며, 펼치면 일곱 개 모두 */
export function questPanel(): HTMLElement[] {
  const next = isBeginner() ? nextQuest() : null;
  if (!next) return [];
  const done = doneQuests();
  const box = el('details', { class: 'quest-panel' });
  box.appendChild(el('summary', {},
    el('div', { class: 'quest-head' }, el('span', {}, `🧭 ${t('첫 모험 과제')}`), el('span', {}, `${done.size}/${FIRST_QUESTS.length}`)),
    bar(done.size, FIRST_QUESTS.length),
    el('div', { class: 'quest-next' }, `${t('다음')}: ${next.name}`)));
  const list = el('ul', {});
  for (const q of FIRST_QUESTS) list.appendChild(el('li', { class: done.has(q.id) ? 'done' : '' }, `${done.has(q.id) ? '✓' : '○'} ${q.name}`));
  box.appendChild(list);
  box.appendChild(el('div', { class: 'quest-note' }, t('{n}개를 이루면 칭호, 모두 이루면 카드 프레임을 받습니다').replace('{n}', String(QUEST_TITLE_AT))));
  return [box];
}

function goalRow(g: NextGoal): HTMLElement {
  let icon: HTMLElement;
  let title: string;
  if (g.kind === 'class') {
    icon = artEl(CHARACTER_SVG[g.cls!], 30);
    icon.classList.add('next-goal-icon');
    title = t('{name} 해금').replace('{name}', CHAR_NAMES[g.cls!] ?? g.cls!);
  } else if (g.kind === 'frame') {
    icon = el('div', { class: 'next-goal-icon back', style: { backgroundImage: cardBackUrl(g.frame!) } });
    title = t('{name} 카드 프레임').replace('{name}', FRAMES.find((f) => f.id === g.frame)!.name);
  } else {
    icon = el('div', { class: 'next-goal-icon' }, g.kind === 'quest' ? '🧭' : '⛰');
    title = g.kind === 'quest' ? t('첫 모험 과제') : t('다음 등반');
  }
  return el('div', { class: `next-goal ${g.kind}` }, icon, el('div', { class: 'next-goal-body' },
    el('div', { class: 'next-goal-top' }, el('b', {}, title), el('span', {}, `${g.have}/${g.need}`)),
    el('div', { class: 'next-goal-how' }, g.how),
    bar(g.have, g.need)));
}

export function goalsPanel(run: RunState): HTMLElement[] {
  const goals = nextGoals(run);
  if (!goals.length) return [];
  return [el('div', { class: 'next-goals' }, el('div', { class: 'next-goals-title' }, t('다음 목표')), ...goals.map(goalRow))];
}
