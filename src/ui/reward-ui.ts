import { el, holdTaps } from './dom';
import { cardName } from './card-name';
import { rarityTag } from './rarity';
import { cardArt } from './art-cards';
import { t } from '../i18n';
import { adsAvailable, showRewarded } from '../ads';
import { showMiniTutorial } from './tutorial-overlay';
import { getRun, makeCard, setScreen, rerender, canAddCard } from '../state';
import { cardDef } from '../content/cards';
import { kwDesc } from './keywords';

import { relicDef } from '../content/relics';
import { synergyHintEl, announceNewSynergies } from './synergy-hint';
import { rollReward, rerollRewardCards, vaultCost, openVault, MAP_NODE_TUNING } from '../run/rules';
import { nodeById } from '../map/map';
import { playSfx } from '../audio';
import { recordCards, recordRelic, recordShiny } from '../codex';
import { rollShinySlots } from '../shiny';
import { shinyBits } from './shiny-ui';

const REROLL_COSTS = [10, 15, 25, 40, 60];

interface RewardChoiceUI {
  cardChoices: string[];
  /** 카드마다 반짝이인가 (src/shiny.ts) */
  shiny?: boolean[];
  gold: number;
  relicId: string | null;
  /** 강한 엘리트의 두 번째 유물 */
  relicId2?: string | null;
  /** 잠긴 상자에서 꺼낸 유물 (열었으면) */
  vaultRelic?: string | null;
  picked: boolean;
  rerollCount: number;
  /** 카드를 이미 한 번 뒤집어 보였나 */
  shown?: boolean;
  /** 이 보상 화면에서 광고로 리롤했다 (화면마다 한 번) */
  adReroll?: boolean;
  /** 고른 카드(아직 덱에 안 넣음) — 아래 "카드 받고 계속"으로 확정한다 */
  selected?: number | null;
}

let cachedReward: RewardChoiceUI | null = null;
let lastRewardKey: string | null = null;

/** byAd: 골드 대신 리워드 광고로 (앱에서, 골드가 모자랄 때, 보상 화면마다 한 번 — 2026-12-02) */
function rerollCards(byAd = false): void {
  if (!cachedReward) return;
  const run = getRun();
  const cost = REROLL_COSTS[Math.min(cachedReward.rerollCount, REROLL_COSTS.length - 1)];
  if (byAd) {
    if (cachedReward.adReroll) return;
    cachedReward.adReroll = true;
  } else {
    if (run.player.gold < cost) return;
    run.player.gold -= cost;
  }
  cachedReward.rerollCount++;

  const cur = run.currentNodeId ? nodeById(run.map, run.currentNodeId) : null;
  cachedReward.cardChoices = rerollRewardCards(run, cur?.kind === 'elite', cachedReward.rerollCount);
  cachedReward.shiny = rollShinySlots(run, cachedReward.cardChoices.length, cachedReward.rerollCount);
  cachedReward.picked = false;
  cachedReward.selected = null;
  cachedReward.shown = false; // 새 카드는 다시 뒤집으며 보여 준다
  recordCards(cachedReward.cardChoices);
  holdTaps(); // 두 번 눌러 골드를 두 번 쓰지 않게
  rerender();
}

function ensureReward(): RewardChoiceUI {
  const run = getRun();
  // 노드 ID(n_5_0)는 런/챕터 간 반복되므로 seed+chapter+floor를 합쳐
  // 고유 캐시 키를 만든다. (이전: 노드 ID만 → 새 런에서 stale 보상 노출)
  // 직업도 넣는다 — 같은 시드로 직업만 바꾼 런(휴대폰 점검)에서 앞 직업의 카드가 나왔다 (2026-12-08).
  const key = `${run.seed}_${run.characterClass}_${run.chapter}_${run.currentNodeId}`;
  if (cachedReward && lastRewardKey === key) return cachedReward;
  lastRewardKey = key;
  const cur = run.currentNodeId ? nodeById(run.map, run.currentNodeId) : null;
  const { cardChoices: choices, gold, relicId, relicId2 } = rollReward(run, cur?.kind === 'elite', cur?.mod === 'strong', !!cur?.affix);

  cachedReward = { cardChoices: choices, shiny: rollShinySlots(run, choices.length), gold, relicId, relicId2, picked: false, rerollCount: 0 };
  // Codex: shown card choices + relic option
  recordCards(choices);
  if (relicId) recordRelic(relicId);
  if (relicId2) recordRelic(relicId2);
  return cachedReward;
}

export function renderReward(): HTMLElement {
  const run = getRun();
  const reward = ensureReward();

  const cardsRow = el('div', { class: reward.shown ? 'reward-cards no-flip' : 'reward-cards' });
  reward.shown = true;
  const deckDefIds = new Set(run.player.deck.map((c) => c.defId));
  reward.cardChoices.forEach((id, idx) => {
    const def = cardDef(id);
    const atMax = !canAddCard(run.player.deck, def.id);
    const inDeck = deckDefIds.has(id);
    const deckCount = inDeck ? run.player.deck.filter((c) => c.defId === id).length : 0;
    const isSel = reward.selected === idx;
    const shiny = !!reward.shiny?.[idx];
    const flipContainer = el('div', { class: 'card-flip-container' });
    // 2026-12-03 실시간 피드백: 카드를 누르자마자 덱에 들어가고 화면이 닫혀, 휴대폰에서 읽어 보려고 누른 카드가
    // 그대로 들어갔다. 챕터 클리어 보스 유물처럼 눌러서 고르고(다시 누르면 취소) 아래 버튼으로 확정한다.
    const cardEl = el(
      'div',
      {
        class: `card ${def.type} rarity-${def.rarity} ${atMax || reward.picked ? 'disabled' : ''} ${isSel ? 'selected' : ''} ${shiny ? 'shiny' : ''}`,
        style: atMax || reward.picked ? { cursor: 'default' } : {},
        onClick: () => {
          if (reward.picked || atMax) return;
          reward.selected = isSel ? null : idx;
          playSfx('rest_select');
          rerender();
        },
      },
      el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
      cardName(def.name),
      cardArt(def.id),
      el('div', { class: 'card-desc' }, kwDesc(def.description)),
      el('div', { class: 'card-type' }, typeLabel(def.type)),
      ...shinyBits(shiny),
      ...(atMax ? [el('div', { style: { color: 'var(--bad)', fontSize: '11px', marginTop: '4px' } }, t('최대 보유'))] : []),
      ...(inDeck && !atMax ? [el('div', { style: { color: 'var(--muted)', fontSize: '11px', marginTop: '4px' } }, `${t('덱에')} ${deckCount}${t('장 보유')}`)] : []),
      ...(isSel ? [el('div', { class: 'reward-selected-tag' }, `◉ ${t('선택중')}`)] : []),
    );
    flipContainer.appendChild(cardEl);
    cardsRow.appendChild(flipContainer);
  });

  // gold is auto-added on entry
  if (!(reward as any)._goldGiven) {
    run.player.gold += reward.gold;
    (reward as any)._goldGiven = true;
  }

  const relicBtn = (id: string) => {
    const def = relicDef(id);
    const hint = (reward as any)._relicTaken ? null : synergyHintEl(def.id, run.player.relics);
    const btn = el(
      'button',
      {
        onClick: () => { takeRelic(); holdTaps(); rerender(); },
        disabled: (reward as any)._relicTaken ? true : undefined,
      },
      `${t('유물 획득')}: ${def.name}`, rarityTag(def.rarity), ` — ${def.description}`,
    );
    return hint ? el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' } }, btn, hint) : btn;
  };
  const relicIds = [reward.relicId, reward.relicId2].filter((id): id is string => !!id);
  const relicEl = relicIds.length
    ? el('div', { class: 'reward-relics' },
        ...(reward.relicId2 ? [el('div', { class: 'reward-strong-note' }, `🔥 ${t('강한 엘리트 — 유물 둘')}`)] : []),
        ...relicIds.map(relicBtn))
    : null;
  const cur = run.currentNodeId ? nodeById(run.map, run.currentNodeId) : null;
  const vaultEl = cur?.kind === 'reward' && cur.mod === 'vault' ? vaultBox(reward) : null;

  requestAnimationFrame(() => {
    showMiniTutorial('dod_tut_reward', [
      {
        target: '.reward-cards',
        title: t('보상 카드'),
        text: t('마음에 드는 카드 1장을 덱에 추가하세요. 필요 없다면 건너뛰기도 전략입니다!'),
        position: 'top',
      },
    ]);
  });

  return el(
    'div',
    { class: 'reward-screen' },
    el('h2', {}, t('보상')),
    el('div', { style: { color: 'var(--accent)' } }, `${t('골드')} +${reward.gold} (${t('자동 획득')})`),
    relicEl ?? el('div'),
    ...(vaultEl ? [vaultEl] : []),
    el('div', { style: { color: 'var(--muted)', fontSize: '13px' } }, t('카드 1장을 골라 받거나 건너뛰기')),
    cardsRow,
    (() => {
      const cost = REROLL_COSTS[Math.min(reward.rerollCount, REROLL_COSTS.length - 1)];
      const canAfford = run.player.gold >= cost;
      return el('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', justifyContent: 'center' } },
        el('button', {
          style: {
            background: 'transparent',
            color: canAfford ? 'var(--accent)' : 'var(--muted)',
            border: `1px solid ${canAfford ? 'var(--accent)' : 'var(--border)'}`,
            fontSize: '13px', padding: '8px 16px',
            cursor: canAfford ? 'pointer' : 'default',
            opacity: canAfford ? '1' : '0.5',
          },
          onClick: () => { if (!reward.picked && canAfford) rerollCards(); },
          disabled: reward.picked ? true : undefined,
        }, `🔄 ${t('카드 리롤')} (${cost}G)`),
        el('span', { style: { color: 'var(--muted)', fontSize: '12px' } }, `${t('보유')}: ${run.player.gold}G`),
        // 앱에서 골드가 모자라면 광고 보고 리롤 (보상 화면마다 한 번)
        ...(!canAfford && !reward.picked && !reward.adReroll && adsAvailable() ? [el('button', {
          class: 'ad-reroll-btn',
          onClick: async (e: Event) => {
            const b = e.currentTarget as HTMLButtonElement;
            if (b.disabled) return;
            b.disabled = true;
            b.textContent = t('광고 불러오는 중...');
            if (await showRewarded()) rerollCards(true);
            else { b.disabled = false; b.textContent = `📺 ${t('광고 보고 리롤')}`; }
          },
        }, `📺 ${t('광고 보고 리롤')}`)] : []),
      );
    })(),
    (() => {
      const selId = reward.selected != null ? reward.cardChoices[reward.selected] : null;
      return el(
        'button',
        {
          class: selId ? 'reward-confirm' : '',
          onClick: () => {
            if (reward.picked) return;
            reward.picked = true;
            if (selId && canAddCard(run.player.deck, selId)) {
              const card = makeCard(selId);
              if (reward.shiny?.[reward.selected!]) { card.shiny = true; recordShiny(selId); }
              run.player.deck.push(card);
              playSfx('upgrade');
            }
            takeRelic(); // 엘리트 유물은 나가면서 챙긴다 (takeRelic 아래 주석)
            close();
          },
        },
        selId ? `${t('카드 받고 계속')}: ${cardDef(selId).name}` : t('건너뛰기'),
      );
    })(),
  );
}

/** 잠긴 상자 (2026-12-18): HP를 내고 열면 유물. 안 열고 나가도 된다. 무엇이 들었는지는 열어 봐야 안다. */
function vaultBox(reward: RewardChoiceUI): HTMLElement {
  const run = getRun();
  const cost = vaultCost(run);
  if (reward.vaultRelic) {
    const def = relicDef(reward.vaultRelic);
    return el('div', { class: 'reward-vault opened' },
      el('div', { class: 'reward-vault-title' }, `🔓 ${t('상자를 열었다')}`),
      el('div', {}, `${def.name} `, rarityTag(def.rarity), ` — ${def.description}`));
  }
  const canOpen = run.player.hp > cost;
  return el('div', { class: 'reward-vault' },
    el('div', { class: 'reward-vault-title' }, `🔒 ${t('잠긴 상자')}`),
    el('div', { class: 'reward-vault-desc' }, t('최대 HP의 {p}%를 내면 잠긴 상자를 열어 유물을 얻습니다.').replace('{p}', String(Math.round(MAP_NODE_TUNING.vaultHpCost * 100)))),
    el('button', {
      class: 'reward-vault-open',
      disabled: canOpen ? undefined : true,
      onClick: () => {
        if (reward.vaultRelic) return;
        const before = run.player.relics.slice();
        const id = openVault(run);
        if (!id) return;
        reward.vaultRelic = id;
        recordRelic(id);
        playSfx('relic');
        flashRelicAcquire();
        announceNewSynergies(before, run.player.relics);
        holdTaps();
        rerender();
      },
    }, canOpen ? `${t('HP {n} 내고 열기').replace('{n}', String(cost))}` : t('HP가 모자랍니다')),
  );
}

function flashRelicAcquire(): void {
  const flash = document.createElement('div');
  flash.className = 'relic-flash';
  document.body.appendChild(flash);
  flash.addEventListener('animationend', () => flash.remove());
}

/** 엘리트 유물을 챙긴다. 이미 챙겼거나 유물이 없으면 아무것도 안 한다. */
function takeRelic(): void {
  const r = cachedReward as (RewardChoiceUI & { _relicTaken?: boolean }) | null;
  if (!r || !r.relicId || r._relicTaken) return;
  const run = getRun();
  const ids = [r.relicId, r.relicId2].filter((id): id is string => !!id && !run.player.relics.includes(id));
  if (ids.length) {
    const before = run.player.relics.slice();
    run.player.relics.push(...ids);
    playSfx('relic');
    flashRelicAcquire();
    announceNewSynergies(before, run.player.relics);
  }
  r._relicTaken = true;
}

// 엘리트 보상은 유물과 카드를 둘 다 받는다. 화면은 아래 버튼으로만 닫힌다.
// (예전엔 어느 쪽이든 누르자마자 지도로 넘어가 나머지 하나를 잃었다.)
// 2026-12-01: 카드만 고르고 "건너뛰기"를 누르면 유물을 잃었다. 엘리트 유물은 손해 보는 것이 없고 밸런스
// 시뮬(sim/run-sim.ts)도 항상 챙기므로, 나갈 때 안 챙겼으면 챙겨 준다.
function close(): void {
  cachedReward = null;
  lastRewardKey = null;
  setScreen('map');
}

function typeLabel(tp: string): string {
  if (tp === 'attack') return t('공격');
  if (tp === 'skill') return t('방어');
  return t('효과');
}
