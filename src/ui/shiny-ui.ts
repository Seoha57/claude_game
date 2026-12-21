// 반짝이 카드 그리기 — 카드 칸에 class 'shiny'와 이 두 조각(빛이 흐르는 막, 모서리 ✦)을 붙인다.
import { el } from './dom';
import { t } from '../i18n';

export function shinyBits(shiny: boolean | undefined): HTMLElement[] {
  if (!shiny) return [];
  return [
    el('div', { class: 'shiny-sheen' }),
    el('div', { class: 'shiny-tag', 'data-tooltip': t('반짝이 카드 — 성능은 같고, 도감 반짝이 모음에 남습니다') }, '✦'),
  ];
}
