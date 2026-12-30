import { el, holdTaps } from './dom';
import { cardName, nameParts } from './card-name';
import { cardArt } from './art-cards';
import { t } from '../i18n';
import { showMiniTutorial } from './tutorial-overlay';
import { getRun, setScreen, makeCard, canAddCard } from '../state';
import { getEffectiveDef, canUpgrade } from '../content/cards';
import { restHealAmount } from '../run/rules';
import { isCurseLike } from './deck-overlay';
import { playSfx } from '../audio';
import type { CardInstance } from '../types';
import { shinyBits } from './shiny-ui';
import { sealBits } from './seal-ui';
import { goalOnRest } from '../run/chapter-goals';
import { kwDesc } from './keywords';
import { ic } from './art';

type RestMode = 'choose' | 'purge' | 'smith' | 'dup';

export function renderRest(): HTMLElement {
  const wrapper = el('div', { class: 'rest-screen' });
  let mode: RestMode = 'choose';

  const goTo = (next: RestMode) => {
    mode = next;
    holdTaps(); // "정화"를 두 번 누르면 두 번째 탭이 카드 목록의 첫 장을 바로 지웠다
    rebuild();
  };

  const rebuild = () => {
    wrapper.innerHTML = '';
    if (mode === 'choose') {
      wrapper.appendChild(buildChoose(goTo));
    } else if (mode === 'purge') {
      wrapper.appendChild(buildPurge(() => goTo('choose')));
    } else if (mode === 'smith') {
      wrapper.appendChild(buildSmith(() => goTo('choose')));
    } else {
      wrapper.appendChild(buildDuplicate(() => goTo('choose')));
    }
  };

  rebuild();
  return wrapper;
}

function buildChoose(goTo: (m: RestMode) => void): HTMLElement {
  const run = getRun();
  const healAmount = restHealAmount(run);
  const noUpgrade = !!run.dailyConfig?.disableUpgrade;
  const noRemove = !!run.dailyConfig?.disableRemove;

  const deckN = `${t('덱')} ${run.player.deck.length}${t('장')}`;
  const smithBtn = restOption('smith', REST_ART.smith, t('대장간'),
    noUpgrade ? t('강화 봉인') : `${t('카드 강화')} · ${deckN}`, noUpgrade,
    () => { playSfx('rest_select'); goTo('smith'); }, noUpgrade ? t('데일리 제약: 강화 봉인') : undefined);
  const purgeBtn = restOption('purge', REST_ART.purge, t('정화'),
    noRemove ? t('정화 봉인') : `${t('카드 제거')} · ${deckN}`, noRemove,
    () => { playSfx('rest_select'); goTo('purge'); }, noRemove ? t('데일리 제약: 정화 봉인') : undefined);

  const titleEl = el('h2', { style: { color: 'var(--accent)' } });
  titleEl.innerHTML = `${ic('fire')} ${t('모닥불')}`;

  requestAnimationFrame(() => {
    showMiniTutorial('dod_tut_rest', [
      {
        target: '.rest-screen',
        title: t('모닥불 선택'),
        text: t('휴식으로 HP를 회복하거나, 대장간에서 카드를 영구 강화하세요. 강화가 장기적으로 더 유리합니다!'),
        position: 'bottom',
      },
    ]);
  });

  return el(
    'div',
    { style: { display: 'contents' } },
    titleEl,
    el('div', { style: { color: 'var(--muted)' } }, t('한 가지를 선택하세요')),
    el(
      'div',
      { class: 'rest-options' },
      restOption('heal', REST_ART.heal, t('휴식'), `HP +${healAmount} (${run.player.hp}/${run.player.maxHp})`, false, () => {
        run.player.hp = Math.min(run.player.maxHp, run.player.hp + healAmount);
        goalOnRest(run);
        playSfx('heal');
        setScreen('map');
      }),
      smithBtn,
      purgeBtn,
      restOption('dup', REST_ART.dup, t('복제'), `${t('카드 복제')} · ${deckN}`, false,
        () => { playSfx('rest_select'); goTo('dup'); }),
    ),
  );
}

/** 모닥불 선택지 타일 — 그림·이름·한 줄 설명 (2026-12-03, 글자 버튼 넷이 휴대폰에서 휑했다) */
function restOption(kind: string, art: string, title: string, sub: string, locked: boolean, onPick: () => void, tip?: string): HTMLElement {
  const b = el('button', {
    class: `rest-option ro-${kind}`,
    ...(locked ? { disabled: 'true' } : {}),
    ...(tip ? { title: tip } : {}),
    onClick: () => { if (!locked) onPick(); },
  });
  b.innerHTML = `<span class="ro-icon" aria-hidden="true">${art}</span>`;
  const head = el('span', { class: 'ro-title' });
  head.innerHTML = locked ? `${ic('lock')} ` : '';
  head.append(title);
  b.append(head, el('span', { class: 'ro-sub' }, sub));
  return b;
}

// 48×48 그림. 휴대폰 2×2 칸에서 48px로 보인다.
const REST_ART = {
  // 모닥불 위에 하트
  heal: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
    <path d="M10 42l28-8M10 34l28 8" stroke="#7a4a28" stroke-width="5" stroke-linecap="round"/>
    <path d="M24 38c-7 0-10-5-8-10 1 3 3 4 4 4-1-5 2-9 4-12 1 4 5 6 5 11 1-1 2-2 2-4 2 4 1 11-7 11z" fill="#f08030"/>
    <path d="M24 37c-3 0-5-2-4-5 1 1 2 2 3 2 0-2 1-4 2-5 1 2 3 3 3 5 0 2-1 3-4 3z" fill="#ffd060"/>
    <path d="M24 17s-8-5-8-10c0-3 2-5 4.5-5 1.6 0 2.8.9 3.5 2 .7-1.1 1.9-2 3.5-2C30 2 32 4 32 7c0 5-8 10-8 10z" fill="#e05050"/>
    <path d="M24 6v6M21 9h6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  // 모루와 망치, 불꽃
  smith: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 24h30c0 4-3 6-7 7l2 7h6v4H11v-4h6l2-7c-6-1-11-3-13-7z" fill="#8a94a6"/>
    <path d="M6 24h30v2H8z" fill="#c0c8d4"/>
    <path d="M30 4l14 10-3 4-14-10z" fill="#b0b8c4"/>
    <path d="M33 11L22 26" stroke="#7a4a28" stroke-width="4" stroke-linecap="round"/>
    <path d="M14 18l-3-4M18 16l-1-5M10 21l-5-1" stroke="#ffd060" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  // 타는 카드
  purge: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
    <rect x="12" y="4" width="24" height="32" rx="3" fill="#e8dcc0" transform="rotate(-8 24 20)"/>
    <path d="M17 12h12M17 17h10" stroke="#a09070" stroke-width="2" stroke-linecap="round" transform="rotate(-8 24 20)"/>
    <path d="M24 46c-9 0-13-6-10-13 1 3 3 4 5 4-1-6 3-11 6-14 1 5 6 7 6 13 1-1 2-3 2-5 3 5 2 15-9 15z" fill="#f08030"/>
    <path d="M24 45c-4 0-6-3-5-6 1 1 3 2 4 2 0-3 1-5 3-6 1 2 4 4 4 7 0 2-2 3-6 3z" fill="#ffd060"/>
  </svg>`,
  // 겹친 두 장과 반짝임
  dup: `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
    <rect x="6" y="8" width="22" height="30" rx="3" fill="#6a7fb0"/>
    <rect x="18" y="12" width="22" height="30" rx="3" fill="#8fa8e0" stroke="#22283a" stroke-width="1.5"/>
    <path d="M23 20h12M23 25h9" stroke="#e8eeff" stroke-width="2" stroke-linecap="round"/>
    <path d="M40 2l1.6 5 5 1.6-5 1.6L40 15l-1.6-4.8-5-1.6 5-1.6z" fill="#f0d060"/>
  </svg>`,
};

function buildDuplicate(onBack: () => void): HTMLElement {
  const run = getRun();

  const allCards = run.player.deck.filter((c) => !isCurseLike(getEffectiveDef(c).id));
  const cardRow = el('div', { class: 'rest-card-row' });
  for (const card of sortForUpgrade(allCards)) {
    const ok = canAddCard(run.player.deck, card.defId);
    // 새로 생기는 모습 그대로 보여 준다 — 인장·쌓인 영구 데미지는 복제되지 않는데 붙은 채로 보였다 (2026-12-30)
    const cardEl = renderCardChoice({ uid: card.uid, defId: card.defId, upgraded: card.upgraded }, ok ? () => {
      const copy = makeCard(card.defId);
      if (card.upgraded) copy.upgraded = card.upgraded;
      run.player.deck.push(copy);
      playSfx('upgrade');
      setScreen('map');
    } : () => {});
    if (!ok) {
      cardEl.style.opacity = '0.35';
      cardEl.style.pointerEvents = 'none';
      const badge = el('div', { style: { position: 'absolute', top: '4px', right: '4px', background: 'var(--bad)', color: '#fff', fontSize: '9px', padding: '1px 5px', borderRadius: '4px', fontWeight: 'bold' } }, 'MAX');
      cardEl.style.position = 'relative';
      cardEl.appendChild(badge);
    }
    cardRow.appendChild(cardEl);
  }
  const dupCount = allCards.filter((c) => canAddCard(run.player.deck, c.defId)).length;

  return el(
    'div',
    { style: { display: 'contents' } },
    (() => { const h = el('h2', { style: { color: 'var(--accent)' } }); h.innerHTML = `${ic('sparkle')} ${t('복제')}`; return h; })(),
    el(
      'div',
      { style: { color: 'var(--muted)', marginBottom: '16px' } },
      dupCount === 0
        ? t('복제할 카드가 없습니다.')
        : t('복제할 카드 1장을 선택하세요. 같은 카드 1장이 덱에 추가됩니다.'),
    ),
    cardRow,
    el('button', { style: { marginTop: '16px' }, onClick: onBack }, t('← 뒤로')),
  );
}

function buildPurge(onBack: () => void): HTMLElement {
  const run = getRun();
  // 덱이 1장 이하면 제거 불가 (빈 덱 진입 방지)
  const canRemove = run.player.deck.length > 1;

  const cardRow = el('div', { class: 'rest-card-row' });
  if (canRemove) {
    for (const card of sortForRemoval(run.player.deck)) {
      cardRow.appendChild(renderCardChoice(card, () => {
        if (run.player.deck.length <= 1) return;
        const idx = run.player.deck.findIndex((c) => c.uid === card.uid);
        if (idx >= 0) run.player.deck.splice(idx, 1);
        setScreen('map');
      }));
    }
  }

  return el(
    'div',
    { style: { display: 'contents' } },
    (() => { const h = el('h2', { style: { color: 'var(--accent)' } }); h.innerHTML = `${ic('fire')} ${t('정화')}`; return h; })(),
    el('div', { style: { color: 'var(--muted)', marginBottom: '16px' } },
      canRemove ? t('제거할 카드 1장을 선택하세요') : t('덱이 너무 작아 제거할 수 없습니다.')),
    cardRow,
    el('button', { style: { marginTop: '16px' }, onClick: onBack }, t('← 뒤로')),
  );
}

function buildSmith(onBack: () => void): HTMLElement {
  const run = getRun();
  const upgradable = run.player.deck.filter((c) => canUpgrade(c));

  const cardRow = el('div', { class: 'rest-card-row' });
  for (const card of sortForUpgrade(upgradable)) {
    cardRow.appendChild(buildSmithCard(card));
  }

  return el(
    'div',
    { style: { display: 'contents' } },
    (() => { const h = el('h2', { style: { color: 'var(--accent)' } }); h.innerHTML = `${ic('gear')} ${t('대장간')}`; return h; })(),
    el(
      'div',
      { style: { color: 'var(--muted)', marginBottom: '16px' } },
      upgradable.length === 0
        ? t('강화 가능한 카드가 없습니다.')
        : t('강화할 카드 1장을 선택하세요'),
    ),
    cardRow,
    el('button', { style: { marginTop: '16px' }, onClick: onBack }, t('← 뒤로')),
  );
}

function renderCardChoice(card: CardInstance, onClick: () => void): HTMLElement {
  const def = getEffectiveDef(card);
  const curse = isCurseLike(def.id);
  return el(
    'div',
    {
      class: `card ${def.type} rarity-${def.rarity} ${curse ? 'curse' : ''} ${card.shiny ? 'shiny' : ''}`,
      style: { cursor: 'pointer' },
      onClick,
    },
    el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
    cardName(def.name),
    cardArt(def.id),
    el('div', { class: 'card-desc' }, kwDesc(def.description)),
    el('div', { class: 'card-type' }, curse ? t('저주') : typeLabel(def.type)),
    ...shinyBits(card.shiny), ...sealBits(card),
  );
}

function buildSmithCard(card: CardInstance): HTMLElement {
  const baseDef = getEffectiveDef(card);
  const nextLevel = (card.upgraded ?? 0) + 1;
  const upgradedView = getEffectiveDef({ ...card, upgraded: nextLevel });
  const isDouble = nextLevel === 2;

  const costEl = el('div', { class: 'card-cost' }, baseDef.cost < 0 ? 'X' : String(baseDef.cost));
  const nameEl = cardName(baseDef.name);
  const descEl = el('div', { class: 'card-desc' }, kwDesc(baseDef.description));
  const typeEl = el('div', { class: 'card-type' }, typeLabel(baseDef.type));
  const previewBadge = el(
    'div',
    { class: 'upgrade-preview-badge' },
  );
  previewBadge.innerHTML = isDouble ? `${ic('star')}${ic('star')} ${t('이중 강화 (탭하여 확정)')}` : `${ic('star')} ${t('강화 미리보기 (탭하여 확정)')}`;
  previewBadge.style.display = 'none';

  let previewing = false;
  const replaceDesc = (text: string) => {
    descEl.textContent = '';
    descEl.appendChild(kwDesc(text));
  };
  const showPreview = () => {
    if (previewing) return;
    previewing = true;
    costEl.textContent = upgradedView.cost < 0 ? 'X' : String(upgradedView.cost);
    nameEl.replaceChildren(...nameParts(upgradedView.name));
    replaceDesc(upgradedView.description);
    typeEl.textContent = typeLabel(upgradedView.type);
    cardEl.classList.add('upgrading');
    previewBadge.style.display = '';
  };
  const hidePreview = () => {
    if (!previewing) return;
    previewing = false;
    costEl.textContent = baseDef.cost < 0 ? 'X' : String(baseDef.cost);
    nameEl.replaceChildren(...nameParts(baseDef.name));
    replaceDesc(baseDef.description);
    typeEl.textContent = typeLabel(baseDef.type);
    cardEl.classList.remove('upgrading');
    previewBadge.style.display = 'none';
  };

  const cardEl = el(
    'div',
    {
      class: `card ${baseDef.type} rarity-${baseDef.rarity} smith-card ${isDouble ? 'plusplus-target' : ''} ${card.shiny ? 'shiny' : ''}`,
      style: { cursor: 'pointer' },
      onClick: () => {
        // 1st tap (touch) → preview. 2nd tap → confirm.
        // On desktop, hover already triggered preview, so first click confirms.
        if (!previewing) {
          // Hide previews on any other smith cards so only one shows at a time.
          document.querySelectorAll('.smith-card.upgrading').forEach((other) => {
            if (other !== cardEl) (other as HTMLElement).dispatchEvent(new CustomEvent('smith:reset'));
          });
          showPreview();
          holdTaps(); // 빠른 두 번 탭이 미리보기를 건너뛰고 바로 확정하지 않게
          return;
        }
        card.upgraded = nextLevel;
        playSfx('upgrade');
        setScreen('map');
      },
    },
    costEl,
    nameEl,
    cardArt(baseDef.id),
    descEl,
    typeEl,
    previewBadge,
  );

  // 마우스일 때만 올려서 미리보기. 안드로이드 크롬은 터치에도 mouseenter를 먼저 쏴서
  // 첫 탭이 곧바로 강화로 확정됐다(미리보기 단계가 사라짐).
  cardEl.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showPreview(); });
  cardEl.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hidePreview(); });
  cardEl.addEventListener('smith:reset', hidePreview);

  return cardEl;
}

// ── Sort helpers ──
/** 제거 목록 순서: 저주·상처가 맨 앞, 그다음 공격·방어·효과, 비용 순. 상점 제거 서비스도 같이 쓴다. */
export function sortForRemoval(cards: CardInstance[]): CardInstance[] {
  return [...cards].sort((a, b) => {
    const da = getEffectiveDef(a);
    const db = getEffectiveDef(b);
    const ca = isCurseLike(da.id) ? 0 : 1;
    const cb = isCurseLike(db.id) ? 0 : 1;
    if (ca !== cb) return ca - cb;
    const order = { attack: 0, skill: 1, power: 2 } as const;
    const oa = order[da.type] ?? 3;
    const ob = order[db.type] ?? 3;
    if (oa !== ob) return oa - ob;
    return da.cost - db.cost;
  });
}

function sortForUpgrade(cards: CardInstance[]): CardInstance[] {
  return [...cards].sort((a, b) => {
    const da = getEffectiveDef(a);
    const db = getEffectiveDef(b);
    const order = { attack: 0, skill: 1, power: 2 } as const;
    const oa = order[da.type] ?? 3;
    const ob = order[db.type] ?? 3;
    if (oa !== ob) return oa - ob;
    return da.cost - db.cost;
  });
}

function typeLabel(tp: string): string {
  if (tp === 'attack') return t('공격');
  if (tp === 'skill') return t('방어');
  return t('효과');
}
