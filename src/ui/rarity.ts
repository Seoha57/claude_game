// 희귀도 이름표 (2026-12-10) — 플레이 의견: 카드·유물에 희귀도가 있는 걸 모르더라.
// 전에는 카드 맨 위 3px 색 띠가 전부였고(색만으로는 뜻을 몰랐다), 유물은 도감에서만 희귀도가 보였다.
// 카드는 위쪽 가운데에 매달린 이름표(style.css .card.rarity-*::before), 유물은 이름 옆 이름표.
import { t } from '../i18n';
import { el } from './dom';

const RARITY_LABEL: Record<string, string> = {
  starter: '시작', common: '커먼', uncommon: '언커먼', rare: '레어', elite: '엘리트', boss: '보스',
};
export const RARITY_COLOR: Record<string, string> = {
  starter: '#888', common: '#888', uncommon: '#5599dd', rare: '#d4aa44', elite: '#ff55aa', boss: '#ff8030',
};

/** 희귀도 이름 (번역됨). */
export function rarityLabel(rarity: string): string {
  return t(RARITY_LABEL[rarity] ?? rarity);
}

/** 유물 이름 옆에 붙는 희귀도 이름표. */
export function rarityTag(rarity: string): HTMLElement {
  return el('span', { class: `rarity-tag rt-${rarity}` }, rarityLabel(rarity));
}

/**
 * 카드 이름표 글자는 CSS(::before)가 그리므로 언어가 바뀔 때 CSS 변수로 넘긴다.
 * 카드를 그리는 곳이 열 군데가 넘어 모두 rarity-* 클래스만 달고 있다 — 여기서 한 번에 따라온다.
 */
export function applyRarityLabels(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  for (const r of ['common', 'uncommon', 'rare']) root.style.setProperty(`--rarity-${r}`, JSON.stringify(rarityLabel(r)));
}
