// 카드 인장 표시 (content/seals.ts) — 카드 칸 왼쪽 아래 모서리에 인장 아이콘. 효과 글은 설명 끝에 getEffectiveDef가 붙인다.
import { el } from './dom';
import { SEAL_DEFS } from '../content/seals';
import type { CardInstance } from '../types';

export function sealBits(card: Pick<CardInstance, 'seal'> | undefined): HTMLElement[] {
  const s = card?.seal ? SEAL_DEFS[card.seal] : undefined;
  if (!s) return [];
  return [el('div', { class: `seal-tag seal-${s.id}`, 'data-tooltip': `${s.name} — ${s.line}` }, s.icon)];
}
