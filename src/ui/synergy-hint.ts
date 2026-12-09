// 유물 시너지를 고르는 순간에 보이게 한다.
//
// 예전에는 시너지가 전투 화면 유물 툴팁과 도감에만 있어서, 유물을 고를 때 이게
// 이미 가진 것과 짝이 맞는지 알 수 없었다 (2026-11-30, 사용자 피드백).
//  - 고르는 화면: 짝을 이미 가졌으면 "⚡ 시너지 완성: 이름 — 효과"(강조),
//    아니면 "⚡ ○○와 시너지"(흐리게)로 어떤 짝이 있는지 알려 준다.
//  - 짝이 맞춰지는 순간: "⚡ 시너지 완성!" 알림.

import { el } from './dom';
import { t, getLang } from '../i18n';
import { getActiveSynergies, relicName, synergyHintsFor } from '../content/relics';
import { playSfx } from '../audio';
import { recordSynergies } from '../codex';

/** "무쇠 팔찌와 시너지" / "닻과 시너지" / "Synergy with Iron Bracer" — 받침에 따라 와·과를 고른다. */
function withPartner(name: string): string {
  // 어순이 달라 번역 표 대신 언어별로 만든다.
  if (getLang() === 'en') return `Synergy with ${name}`;
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  const josa = code >= 0 && code < 11172 && code % 28 !== 0 ? '과' : '와';
  return `${name}${josa} ${t('시너지')}`;
}

export function synergyHintEl(relicId: string, owned: string[]): HTMLElement | null {
  if (owned.includes(relicId)) return null;
  const hints = synergyHintsFor(relicId, owned);
  if (hints.length === 0) return null;
  const box = el('div', { class: 'synergy-hint' });
  for (const h of hints) {
    box.appendChild(h.complete
      ? el('div', { class: 'synergy-hint-line complete' }, `⚡ ${t('시너지 완성')}: ${h.set.name} — ${h.set.description}`)
      : el('div', { class: 'synergy-hint-line' }, `⚡ ${withPartner(relicName(h.partner))}`));
  }
  return box;
}

/** 유물을 얻기 전 목록을 받아, 새로 완성된 시너지가 있으면 알린다. */
export function announceNewSynergies(before: string[], after: string[]): void {
  const had = new Set(getActiveSynergies(before).map((s) => s.id));
  recordSynergies(getActiveSynergies(after).map((s) => s.id));
  for (const s of getActiveSynergies(after)) {
    if (had.has(s.id)) continue;
    const toast = el('div', { class: 'achievement-toast synergy-toast' },
      el('div', { class: 'toast-emoji' }, '⚡'),
      el('div', { class: 'toast-content' },
        el('div', { class: 'toast-label' }, t('시너지 완성!')),
        el('div', { class: 'toast-title' }, s.name),
        el('div', { class: 'toast-desc' }, s.description)));
    document.body.appendChild(toast);
    playSfx('relic');
    setTimeout(() => toast.classList.add('fade-out'), 3200);
    setTimeout(() => toast.remove(), 3600);
  }
}
