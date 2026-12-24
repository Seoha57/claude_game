// 카드 모서리 표시 — 인장(content/seals.ts, 왼쪽 아래)과 숙련(content/mastery.ts, 오른쪽 아래 ★).
// 효과 글은 설명 끝에 getEffectiveDef가 붙인다. 카드를 그리는 곳은 shinyBits 옆에 이걸 넣는다.
import { el } from './dom';
import { SEAL_DEFS } from '../content/seals';
import { MASTERY_TUNING, canMaster, isMastered } from '../content/mastery';
import { cardDef } from '../content/cards';
import { t } from '../i18n';
import type { CardInstance } from '../types';

/** progress: 덱 보기처럼 숙련 전 진행(☆3/8)까지 보여 줄 곳 */
export function sealBits(card: Pick<CardInstance, 'seal' | 'plays' | 'defId'> | undefined, opts: { progress?: boolean } = {}): HTMLElement[] {
  if (!card) return [];
  const out: HTMLElement[] = [];
  const s = card.seal ? SEAL_DEFS[card.seal] : undefined;
  if (s) out.push(el('div', { class: `seal-tag seal-${s.id}`, 'data-tooltip': `${s.name} — ${s.line}` }, s.icon));
  if (card.defId && (isMastered(card) || (opts.progress && (card.plays ?? 0) > 0)) && canMaster(cardDef(card.defId))) {
    const done = isMastered(card);
    out.push(el('div', {
      class: done ? 'mastery-tag done' : 'mastery-tag',
      'data-tooltip': done
        ? t('숙련: 이 런에서 {n}번 낸 카드라 더 세졌다.').replace('{n}', String(MASTERY_TUNING.plays))
        : t('숙련까지 {a}/{b}번 — 다 내면 데미지나 방어도가 오른다.').replace('{a}', String(card.plays ?? 0)).replace('{b}', String(MASTERY_TUNING.plays)),
    }, done ? '★' : `☆${card.plays}/${MASTERY_TUNING.plays}`));
  }
  return out;
}
