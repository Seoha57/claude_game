import { el, holdTaps } from './dom';
import { cardArt } from './art-cards';
import { t } from '../i18n';
import { showMiniTutorial } from './tutorial-overlay';
import { getRun, setScreen, makeCard, canAddCard } from '../state';
import { getEffectiveDef, canUpgrade } from '../content/cards';
import { restHealAmount } from '../run/rules';
import { isCurseLike } from './deck-overlay';
import { playSfx } from '../audio';
import type { CardInstance } from '../types';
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

  const smithBtn = el('button', {
    ...(noUpgrade ? { disabled: 'true', title: t('데일리 제약: 강화 봉인') } : {}),
    style: noUpgrade ? { opacity: '0.45', cursor: 'not-allowed' } : {},
    onClick: () => { if (!noUpgrade) { playSfx('rest_select'); goTo('smith'); } },
  });
  if (noUpgrade) smithBtn.innerHTML = `${ic('lock')} ${t('대장간')} (${t('강화 봉인')})`;
  else smithBtn.textContent = `${t('대장간')} (${t('카드 강화')} · ${t('덱')} ${run.player.deck.length}${t('장')})`;

  const purgeBtn = el('button', {
    ...(noRemove ? { disabled: 'true', title: t('데일리 제약: 정화 봉인') } : {}),
    style: noRemove ? { opacity: '0.45', cursor: 'not-allowed' } : {},
    onClick: () => { if (!noRemove) { playSfx('rest_select'); goTo('purge'); } },
  });
  if (noRemove) purgeBtn.innerHTML = `${ic('lock')} ${t('정화')} (${t('정화 봉인')})`;
  else purgeBtn.textContent = `${t('정화')} (${t('카드 제거')} · ${t('덱')} ${run.player.deck.length}${t('장')})`;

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
      { style: { display: 'flex', gap: '16px', flexWrap: 'wrap', justifyContent: 'center' } },
      el('button', {
        onClick: () => {
          run.player.hp = Math.min(run.player.maxHp, run.player.hp + healAmount);
          playSfx('heal');
          setScreen('map');
        },
      }, `${t('휴식')} (HP +${healAmount})`),
      smithBtn,
      purgeBtn,
      el('button', {
        onClick: () => { playSfx('rest_select'); goTo('dup'); },
      }, `${t('복제')} (${t('카드 복제')} · ${t('덱')} ${run.player.deck.length}${t('장')})`),
    ),
  );
}

function buildDuplicate(onBack: () => void): HTMLElement {
  const run = getRun();

  const allCards = run.player.deck.filter((c) => !isCurseLike(getEffectiveDef(c).id));
  const cardRow = el('div', { class: 'rest-card-row' });
  for (const card of sortForUpgrade(allCards)) {
    const ok = canAddCard(run.player.deck, card.defId);
    const cardEl = renderCardChoice(card, ok ? () => {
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
      class: `card ${def.type} rarity-${def.rarity} ${curse ? 'curse' : ''}`,
      style: { cursor: 'pointer' },
      onClick,
    },
    el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
    el('div', { class: 'card-name' }, def.name),
    cardArt(def.id),
    el('div', { class: 'card-desc' }, kwDesc(def.description)),
    el('div', { class: 'card-type' }, curse ? t('저주') : typeLabel(def.type)),
  );
}

function buildSmithCard(card: CardInstance): HTMLElement {
  const baseDef = getEffectiveDef(card);
  const nextLevel = (card.upgraded ?? 0) + 1;
  const upgradedView = getEffectiveDef({ ...card, upgraded: nextLevel });
  const isDouble = nextLevel === 2;

  const costEl = el('div', { class: 'card-cost' }, baseDef.cost < 0 ? 'X' : String(baseDef.cost));
  const nameEl = el('div', { class: 'card-name' }, baseDef.name);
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
    nameEl.textContent = upgradedView.name;
    replaceDesc(upgradedView.description);
    typeEl.textContent = typeLabel(upgradedView.type);
    cardEl.classList.add('upgrading');
    previewBadge.style.display = '';
  };
  const hidePreview = () => {
    if (!previewing) return;
    previewing = false;
    costEl.textContent = baseDef.cost < 0 ? 'X' : String(baseDef.cost);
    nameEl.textContent = baseDef.name;
    replaceDesc(baseDef.description);
    typeEl.textContent = typeLabel(baseDef.type);
    cardEl.classList.remove('upgrading');
    previewBadge.style.display = 'none';
  };

  const cardEl = el(
    'div',
    {
      class: `card ${baseDef.type} rarity-${baseDef.rarity} smith-card ${isDouble ? 'plusplus-target' : ''}`,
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
function sortForRemoval(cards: CardInstance[]): CardInstance[] {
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
