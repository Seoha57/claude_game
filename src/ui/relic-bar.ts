// 유물 줄 — 유물 그림 칩(누르면 설명)과 켜진 시너지 꼬리표. 전투 위쪽과 지도 머리에 같이 쓴다.
// 지도는 2026-12-03까지 "유물: 이름, 이름" 글자에 title만 달려 있어 휴대폰에서는 효과·시너지를 볼 길이 없었다.
import { el } from './dom';
import { rarityLabel } from './rarity';
import { t } from '../i18n';
import { getActiveSynergies, relicDef, relicName } from '../content/relics';
import { recordSynergies } from '../codex';
import { RELIC_SVG, ic } from './art';

export function renderRelicBar(relics: string[]): HTMLElement {
  const wrapper = el('div', { class: 'relic-bar-wrapper' });
  const bar = el('div', { class: 'relic-bar' });
  const activeSynergies = getActiveSynergies(relics);
  recordSynergies(activeSynergies.map((x) => x.id)); // 시작 유물끼리 맞는 등, 얻는 순간을 못 본 경우까지 도감에
  for (const id of relics) {
    const def = relicDef(id);
    if (!def) continue;
    const synFor = activeSynergies.filter((s) => s.relics.includes(id));
    const synText = synFor.map((s) => `${s.name}: ${s.description}`).join('\n');
    const head = `${def.name} · ${rarityLabel(def.rarity)}`;
    const tooltip = synText ? `${head}\n${def.description}\n${synText}` : `${head}\n${def.description}`;
    const hasSynergy = synFor.length > 0;
    const chip = el('div', {
      class: `relic-chip${hasSynergy ? ' synergy-active' : ''}`,
      'data-tooltip': tooltip,
    });
    const rsvg = RELIC_SVG[id];
    if (rsvg) chip.innerHTML = rsvg;
    else chip.textContent = def.name;
    bar.appendChild(chip);
  }
  wrapper.appendChild(bar);
  if (activeSynergies.length > 0) {
    const synRow = el('div', { class: 'synergy-row' });
    for (const s of activeSynergies) {
      const relicNames = s.relics.map((rid: string) => relicName(rid)).join(' + ');
      const synTag = el('span', {
        class: 'synergy-tag',
        'data-tooltip': `${s.name}\n${s.description}\n\n${t('조합')}: ${relicNames}`,
      });
      synTag.innerHTML = `${ic('lightning')} ${s.name} <span class="synergy-relics">(${relicNames})</span>`;
      synRow.appendChild(synTag);
    }
    wrapper.appendChild(synRow);
  }
  return wrapper;
}
