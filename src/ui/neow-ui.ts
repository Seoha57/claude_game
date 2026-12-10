import { el } from './dom';
import { t } from '../i18n';
import { getRun, setScreen } from '../state';
import { type NeowBlessing } from '../content/neow';
import { applyNeowBlessing, neowChoices } from '../run/rules';
import { showChapterIntro } from './splash-overlay';
import { playSfx } from '../audio';
import { recordRelic } from '../codex';
import { NEOW_SVG } from './art';
import { showAchievementToast } from './achievement-toast';
import { getEffectiveDef } from '../content/cards';
import { relicDef } from '../content/relics';
import { rarityLabel, rarityTag } from './rarity';

const BLESSING_SVG_KEY: Record<string, string> = {
  health_blessing: 'heal',
  wealth_blessing: 'gold',
  relic_blessing: 'relic',
  upgrade_blessing: 'power',
  potion_blessing: 'potion',
  energy_blessing: 'energy',
  dark_pact: 'curse',
};

export function renderNeowBlessing(): HTMLElement {
  const run = getRun();
  const choices = neowChoices(run);

  const wrapper = el('div', { class: 'neow-screen' });

  const neowIcon = el('div', { class: 'neow-emoji' });
  neowIcon.innerHTML = NEOW_SVG.neow;
  wrapper.appendChild(neowIcon);
  wrapper.appendChild(el('h1', { class: 'neow-title' }, t('네오의 축복')));
  wrapper.appendChild(
    el('div', { class: 'neow-flavor' },
      t('오랜 여정의 시작, 신비한 존재가 당신에게 한 가지 축복을 내린다.')),
  );

  const grid = el('div', { class: 'neow-grid' });
  for (const b of choices) {
    grid.appendChild(buildBlessingCard(b));
  }
  wrapper.appendChild(grid);

  // Refuse option
  wrapper.appendChild(
    el('button', {
      class: 'neow-refuse',
      onClick: () => {
        playSfx('click');
        proceed();
      },
    }, t('거절한다 (보너스 없이 시작)')),
  );

  return wrapper;

  function buildBlessingCard(b: NeowBlessing): HTMLElement {
    return el('div', {
      class: `neow-card tone-${b.tone}`,
      onClick: () => {
        const deck = getRun().player.deck;
        const levels = new Map(deck.map((c) => [c.uid, c.upgraded ?? 0]));
        const gained = applyNeowBlessing(getRun(), b);
        for (const id of gained) recordRelic(id);
        // 무작위 유물도 무엇을 받았는지 희귀도와 함께 알려 준다 (2026-12-11 — 받아도 화면에 안 나왔다)
        for (const id of gained) {
          const def = relicDef(id);
          if (!def) continue;
          showAchievementToast({
            id: 'neow_relic_toast', emoji: '💎', title: b.title, category: 'progression',
            description: `${def.name} · ${rarityLabel(def.rarity)}`,
          }, true);
        }
        playSfx(b.tone === 'risky' ? 'relic' : 'upgrade');
        // 무작위 강화는 무엇이 강화됐는지 알려 준다 (2026-12-03 실시간 피드백)
        const ups = deck.filter((c) => (c.upgraded ?? 0) > (levels.get(c.uid) ?? 0));
        if (ups.length) {
          showAchievementToast({
            id: 'neow_upgrade_toast', emoji: '✦', title: b.title, category: 'progression',
            description: ups.map((c) => `${getEffectiveDef({ ...c, upgraded: levels.get(c.uid) }).name} → ${getEffectiveDef(c).name}`).join(' · '),
          }, true);
        }
        proceed();
      },
    },
      (() => { const ic = el('div', { class: 'neow-card-emoji' }); const sk = BLESSING_SVG_KEY[b.id]; const sv = sk ? NEOW_SVG[sk] : undefined; if (sv) ic.innerHTML = sv; else ic.textContent = b.emoji; return ic; })(),
      el('div', { class: 'neow-card-title' }, b.title, ...(b.relicRarity ? [rarityTag(b.relicRarity)] : [])),
      el('div', { class: 'neow-card-desc' }, b.description),
    );
  }

  function proceed(): void {
    setScreen('map');
    showChapterIntro(1);
  }
}
