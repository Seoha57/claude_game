// 누를 수 없는 카드 한 장 — 이벤트 결과처럼 "이 카드를 얻었다"를 카드 모양으로 보여 줄 때 (2026-12-11).
// 이벤트 결과가 이름과 설명 글만 줄줄이 늘어놔서 무슨 카드인지 한눈에 안 들어왔다.
import { el } from './dom';
import { cardName } from './card-name';
import { t } from '../i18n';
import { cardArt } from './art-cards';
import { kwDesc } from './keywords';
import { shinyBits } from './shiny-ui';
import { sealBits } from './seal-ui';
import { getEffectiveDef } from '../content/cards';
import type { CardInstance } from '../types';

const CURSES = new Set(['wound', 'decay', 'parasite', 'doubt']);

export function cardFace(card: CardInstance): HTMLElement {
  const def = getEffectiveDef(card);
  const lvl = card.upgraded ?? 0;
  const curse = CURSES.has(def.id);
  const type = curse ? t('저주') : def.type === 'attack' ? t('공격') : def.type === 'skill' ? t('방어') : t('효과');
  return el('div', {
    class: `card card-face ${def.type} rarity-${def.rarity} ${curse ? 'curse' : ''} ${lvl >= 2 ? 'upgraded upgraded-plus' : lvl === 1 ? 'upgraded' : ''} ${card.shiny ? 'shiny' : ''}`,
  },
    el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
    cardName(def.name),
    cardArt(def.id),
    el('div', { class: 'card-desc' }, kwDesc(def.description)),
    el('div', { class: 'card-type' }, type),
    ...shinyBits(card.shiny), ...sealBits(card),
  );
}
