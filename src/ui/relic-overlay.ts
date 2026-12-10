// 내 유물 목록 팝업 (2026-12-03 실시간 피드백).
// 지도 머리에 유물을 줄줄이 늘어놓으면 유물이 늘수록 머리가 끝없이 길어지고, 휴대폰에서는 효과·시너지를
// 볼 길이 없었다. 머리에는 "유물 N · 시너지 M" 버튼 하나만 두고, 누르면 여기서 한눈에 본다:
//   - 켜진 시너지: 이름, 짝 유물, 효과
//   - 유물마다: 그림, 이름, 설명, 이 유물이 들어가는 시너지(켜짐 / 짝을 얻으면 켜짐)
import { el } from './dom';
import { rarityTag } from './rarity';
import { t } from '../i18n';
import { getActiveSynergies, relicDef, relicName, synergyHintsFor } from '../content/relics';
import { recordSynergies } from '../codex';
import { RELIC_SVG, ic } from './art';

/** 지도 머리 버튼 — 유물 수와 켜진 시너지 수 */
export function relicSummaryButton(relics: string[]): HTMLElement {
  const syn = getActiveSynergies(relics).length;
  const b = el('button', { class: 'relic-summary-btn', onClick: () => openRelicOverlay(relics) });
  b.innerHTML = `${ic('gem')} ${t('유물')} ${relics.length}${syn ? ` <span class="rs-syn">${ic('lightning')}${syn}</span>` : ''}`;
  return b;
}

export function openRelicOverlay(relics: string[]): void {
  document.querySelector('.relic-list-overlay')?.remove();
  const active = getActiveSynergies(relics);
  recordSynergies(active.map((s) => s.id));

  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);

  const box = el('div', { class: 'relic-list-box', role: 'dialog' });
  const overlay = el('div', {
    class: 'relic-list-overlay',
    onClick: (e: MouseEvent) => { if (e.target === overlay) close(); },
  }, box);

  const head = el('div', { class: 'rl-head' });
  const title = el('h2', {});
  title.innerHTML = `${ic('gem')} ${t('내 유물')} (${relics.length})`;
  head.append(title, el('button', { class: 'rl-close', 'aria-label': t('닫기'), onClick: close }, '✕'));
  box.appendChild(head);

  if (active.length) {
    const sec = el('div', { class: 'rl-synergies' });
    const h = el('div', { class: 'rl-sec-title' });
    h.innerHTML = `${ic('lightning')} ${t('켜진 시너지')}`;
    sec.appendChild(h);
    for (const s of active) {
      sec.appendChild(el('div', { class: 'rl-syn' },
        el('div', { class: 'rl-syn-name' }, s.name),
        el('div', { class: 'rl-syn-pair' }, s.relics.map(relicName).join(' + ')),
        el('div', { class: 'rl-syn-desc' }, s.description),
      ));
    }
    box.appendChild(sec);
  }

  const list = el('div', { class: 'rl-list' });
  for (const id of relics) {
    const def = relicDef(id);
    if (!def) continue;
    const icon = el('div', { class: 'rl-icon' });
    icon.innerHTML = RELIC_SVG[id] ?? ic('gem');
    const hints = synergyHintsFor(id, relics);
    const on = hints.some((h) => h.complete);
    const body = el('div', { class: 'rl-body' },
      el('div', { class: 'rl-name' }, el('span', {}, def.name), rarityTag(def.rarity)),
      el('div', { class: 'rl-desc' }, def.description),
      ...hints.map((h) => {
        const line = el('div', { class: `rl-hint${h.complete ? ' on' : ''}` });
        line.innerHTML = h.complete ? `${ic('lightning')} ` : '○ ';
        line.append(h.complete ? h.set.name : `${h.set.name} — ${t('짝 유물')}: ${relicName(h.partner)}`);
        return line;
      }),
    );
    list.appendChild(el('div', { class: `rl-item${on ? ' synergy' : ''}` }, icon, body));
  }
  box.appendChild(list);
  document.body.appendChild(overlay);
}
