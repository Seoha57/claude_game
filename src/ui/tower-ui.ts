// 시련의 탑 화면 (src/tower.ts) — 저장한 덱 고르기·난이도 고르기, 그리고 엔딩 화면의 "덱 저장" 버튼.
// 캐릭터 선택은 없다. 덱이 곧 빌드라서 덱을 고르면 그 덱의 직업으로 들어간다.
import { el } from './dom';
import { cardName } from './card-name';
import { CHARACTER_SVG, CHAR_NAMES, artEl, ic } from './art';
import { RELIC_SVG } from './art-relics';
import { relicDef } from '../content/relics';
import { rarityTag } from './rarity';
import { openDeckOverlay } from './deck-overlay';
import { setScreen, hasSave, startTowerRun, makeCard } from '../state';
import { towerEnemyHpMult, towerBossEncounter } from '../run/rules';
import { towerRules, towerFloorKind } from '../tower-floors';
import { enemyName } from '../content/enemies';
import {
  loadSavedDecks, deleteSavedDeck, saveRunDeck, canSaveRunDeck, getTowerBest, towerUnlockedLevel,
  towerStrBonus, TOWER_LEVELS, TOWER_SLOTS, TOWER_FLOORS,
} from '../tower';
import type { SavedDeck } from '../tower';
import type { RunState } from '../types';
import { playSfx } from '../audio';
import { isModeUnlocked, modeLockText } from '../mode-unlocks';
import { cardArt } from './art-cards';
import { kwDesc } from './keywords';
import { getEffectiveDef } from '../content/cards';
import {
  applyGrowth, growthCardChoices, growthRelicChoices, upgradableIndexes, deckInstances, isRelicLevel, GROWTH_MAXHP,
} from '../tower-growth';
import type { GrowthChoice } from '../tower-growth';
import type { CardInstance } from '../types';
import { t } from '../i18n';

let selectedSlot = -1;
let selectedLevel = 0;

function deckCards(d: SavedDeck) {
  return d.cards.map((c) => ({ ...makeCard(c.defId), ...c }));
}

/** 덱 한 칸 요약 — 탑 화면과 저장 칸 고르기가 같이 쓴다 */
function deckSummary(d: SavedDeck): HTMLElement {
  const box = el('div', { class: 'tower-deck-info' });
  const head = el('div', { class: 'tower-deck-head' });
  head.appendChild(artEl(CHARACTER_SVG[d.cls], 28));
  head.appendChild(el('span', { class: 'tower-deck-name' },
    `${CHAR_NAMES[d.cls] ?? d.cls}${d.ascension > 0 ? ` A${d.ascension}` : ''}${d.trueWin ? ' ★' : ''}`));
  box.appendChild(head);
  const stats = el('div', { class: 'tower-deck-stats' });
  stats.innerHTML = `${ic('card')} ${d.cards.length}${t('장')} · ${ic('heart')} ${d.maxHp} · ${ic('lightning')} ${d.maxEnergy}`
    + (d.best ? ` · ${ic('trophy')} ${t('{n}단계').replace('{n}', String(d.best))}` : '');
  box.appendChild(stats);
  const relics = el('div', { class: 'tower-deck-relics' });
  for (const id of d.relics) {
    const r = el('span', { class: 'tower-relic', title: relicDef(id)?.name ?? id });
    r.innerHTML = RELIC_SVG[id] ?? ic('gem');
    relics.appendChild(r);
  }
  box.appendChild(relics);
  return box;
}

export function renderTower(): HTMLElement {
  if (!isModeUnlocked('tower')) {
    return el('div', { class: 'end-screen tower-screen' },
      el('h1', { style: { color: 'var(--muted)' } }, t('시련의 탑')),
      el('div', { class: 'tower-intro' }, modeLockText('tower')),
      el('button', { class: 'tower-back-btn', onClick: () => setScreen('title') }, `← ${t('제목으로')}`));
  }
  const decks = loadSavedDecks();
  const unlocked = towerUnlockedLevel();
  if (selectedLevel < 1 || selectedLevel > unlocked) selectedLevel = unlocked;
  if (selectedSlot >= 0 && !decks[selectedSlot]) selectedSlot = -1;
  if (selectedSlot < 0) selectedSlot = decks.findIndex((d) => d);

  const wrapper = el('div', { class: 'end-screen tower-screen' });
  const h = el('h1', { style: { color: 'var(--accent)' } });
  h.innerHTML = `${ic('crown')} ${t('시련의 탑')}`;
  wrapper.appendChild(h);
  wrapper.appendChild(el('div', { class: 'tower-intro' },
    t('일반 런에서 깬 덱을 저장해 두고, 그 덱으로 {w}층을 오릅니다. 캐릭터 선택은 없습니다 — 덱이 곧 빌드입니다.')
      .replace('{w}', String(TOWER_FLOORS))));
  const best = getTowerBest();
  wrapper.appendChild(el('div', { class: 'tower-best' },
    best > 0 ? `${t('최고 기록')}: ${t('{n}단계').replace('{n}', String(best))} / ${TOWER_LEVELS}` : t('아직 깬 단계가 없습니다')));

  const list = el('div', { class: 'tower-decks' });
  decks.forEach((d, i) => {
    if (!d) {
      list.appendChild(el('div', { class: 'tower-deck empty' },
        el('div', { class: 'tower-deck-name' }, `${t('빈 칸')} ${i + 1}`),
        el('div', { class: 'tower-deck-stats' }, t('3챕터를 깬 런의 결과 화면에서 "덱 저장"을 누르세요'))));
      return;
    }
    const card = el('div', {
      class: `tower-deck${i === selectedSlot ? ' selected' : ''}`,
      role: 'button', tabindex: '0',
      onClick: () => { selectedSlot = i; playSfx('click'); setScreen('tower'); },
    });
    card.appendChild(deckSummary(d));
    const actions = el('div', { class: 'tower-deck-actions' });
    actions.appendChild(el('button', {
      class: 'tower-small-btn',
      onClick: (e: Event) => { e.stopPropagation(); openDeckOverlay(deckCards(d), { title: CHAR_NAMES[d.cls] ?? d.cls }); },
    }, t('덱 보기')));
    actions.appendChild(el('button', {
      class: 'tower-small-btn danger',
      onClick: (e: Event) => {
        e.stopPropagation();
        if (!confirm(t('이 덱을 지울까요? 되돌릴 수 없습니다.'))) return;
        deleteSavedDeck(i);
        setScreen('tower');
      },
    }, t('지우기')));
    card.appendChild(actions);
    list.appendChild(card);
  });
  wrapper.appendChild(list);

  // 난이도
  const lv = el('div', { class: 'tower-level' });
  const dec = el('button', { class: 'tower-level-btn', 'aria-label': '-', onClick: () => { if (selectedLevel > 1) { selectedLevel--; setScreen('tower'); } } }, '−');
  const inc = el('button', { class: 'tower-level-btn', 'aria-label': '+', onClick: () => { if (selectedLevel < unlocked) { selectedLevel++; setScreen('tower'); } } }, '+');
  if (selectedLevel <= 1) dec.setAttribute('disabled', '');
  if (selectedLevel >= unlocked) inc.setAttribute('disabled', '');
  lv.appendChild(dec);
  lv.appendChild(el('div', { class: 'tower-level-num' }, t('{n}단계').replace('{n}', String(selectedLevel))));
  lv.appendChild(inc);
  wrapper.appendChild(lv);
  // 화면 숫자는 정의에서 읽는다 — 첫 웨이브와 마지막 웨이브의 적 HP 배수, 단계 힘 보너스
  const hps = Array.from({ length: TOWER_FLOORS }, (_, i) => towerEnemyHpMult(selectedLevel, i + 1));
  const hp1 = Math.min(...hps).toFixed(1);
  const hpN = Math.max(...hps).toFixed(1);
  const str = towerStrBonus(selectedLevel);
  wrapper.appendChild(el('div', { class: 'tower-level-desc' },
    `${t('적 HP')} ×${hp1}~×${hpN}${str !== 0 ? ` · ${t('적 힘')} ${str > 0 ? '+' : ''}${str}` : ''}`
    + (selectedLevel === unlocked && unlocked < TOWER_LEVELS ? ` · ${t('깨면 {n}단계가 열립니다').replace('{n}', String(unlocked + 1))}` : '')));

  wrapper.appendChild(floorPlan(selectedLevel));

  const start = el('button', {
    class: 'tower-start-btn',
    onClick: () => {
      const d = decks[selectedSlot];
      if (!d) return;
      if (hasSave() && !confirm(t('진행 중인 런이 있습니다. 새 게임을 시작하면 기존 진행 상황이 삭제됩니다. 계속할까요?'))) return;
      playSfx('click');
      startTowerRun(d, selectedLevel, Math.floor(Math.random() * 1e9));
    },
  });
  start.innerHTML = `${ic('sword')} ${t('{n}단계 오르기').replace('{n}', String(selectedLevel))}`;
  if (selectedSlot < 0) start.setAttribute('disabled', '');
  wrapper.appendChild(start);
  wrapper.appendChild(el('button', { class: 'tower-back-btn', onClick: () => setScreen('title') }, `← ${t('제목으로')}`));
  return wrapper;
}

/**
 * 그 단계의 층 구성 — 층 규칙과 보스는 단계로 정해져 있다(tower-floors.ts). 떨어진 층을 외워 다시 오르라고 다 보여 준다.
 * 접어 두고(휴대폰에서 시작 버튼이 밀리지 않게) 누르면 펼친다.
 */
function floorPlan(level: number): HTMLElement {
  const box = el('details', { class: 'tower-plan' });
  box.appendChild(el('summary', {}, t('층 구성 보기')));
  const list = el('div', { class: 'tower-plan-list' });
  const rules = towerRules(level);
  for (let f = 1; f <= TOWER_FLOORS; f++) {
    const kind = towerFloorKind(f);
    const row = el('div', { class: `tower-plan-row ${kind}` });
    row.appendChild(el('span', { class: 'tower-plan-floor' }, t('{n}층').replace('{n}', String(f))));
    const what = el('span', { class: 'tower-plan-what' });
    const r = rules[f - 1];
    what.innerHTML = kind === 'boss'
      ? `${ic('crown')} <b>${towerBossEncounter(level, f).map((id) => enemyName(id)).join(' · ')}</b>`
      : `${kind === 'elite' ? `${ic('sword')} ${t('엘리트')} · ` : `${t('갈림길')} · `}<b>${r?.name ?? ''}</b> <span class="tower-plan-desc">${r?.desc ?? ''}</span>`;
    row.appendChild(what);
    list.appendChild(row);
  }
  box.appendChild(list);
  return box;
}

/**
 * 엔딩 화면(승리·진엔딩·진엔딩 도전 패배)의 "덱 저장" 버튼. 빈 칸이 있으면 바로 저장하고,
 * 꽉 차 있으면 덮어쓸 칸을 고른다. 저장할 수 없는 런이면 빈 요소.
 */
export function saveDeckButton(run: RunState | null): HTMLElement {
  // 시련의 탑이 열리기 전(A3 전)에는 저장도 안 보인다 — A3을 처음 깬 그 런부터 저장할 수 있다
  if (!isModeUnlocked('tower')) return el('span');
  if (!run || !canSaveRunDeck(run)) {
    if (run?.deckSavedId) return el('div', { class: 'deck-saved-note' }, `✓ ${t('덱 저장됨 — 제목 화면의 시련의 탑에서 쓸 수 있습니다')}`);
    return el('span');
  }
  const wrap = el('div', { class: 'deck-save-wrap' });
  const done = (slot: number) => {
    playSfx('click');
    saveRunDeck(run, slot);
    wrap.replaceChildren(el('div', { class: 'deck-saved-note' }, `✓ ${t('덱 저장됨 — 제목 화면의 시련의 탑에서 쓸 수 있습니다')} (${t('칸')} ${slot + 1})`));
  };
  const btn = el('button', {
    class: 'deck-save-btn',
    onClick: () => {
      const decks = loadSavedDecks();
      const empty = decks.findIndex((d) => !d);
      if (empty >= 0) { done(empty); return; }
      // 꽉 찼다 — 덮어쓸 칸 고르기
      const pick = el('div', { class: 'deck-save-pick' },
        el('div', { class: 'deck-save-pick-title' }, t('칸이 꽉 찼습니다. 덮어쓸 덱을 고르세요')));
      for (let i = 0; i < TOWER_SLOTS; i++) {
        const d = decks[i]!;
        const b = el('button', { class: 'deck-save-slot', onClick: () => done(i) });
        b.appendChild(deckSummary(d));
        pick.appendChild(b);
      }
      pick.appendChild(el('button', { class: 'tower-small-btn', onClick: () => wrap.replaceChildren(btn) }, t('취소')));
      wrap.replaceChildren(pick);
    },
  });
  btn.innerHTML = `${ic('box')} ${t('덱 저장 (시련의 탑)')}`;
  wrap.appendChild(btn);
  return wrap;
}

function cardEl(c: CardInstance, onClick: () => void): HTMLElement {
  const def = getEffectiveDef(c);
  return el('div', { class: `card ${def.type} rarity-${def.rarity}`, style: { cursor: 'pointer' }, onClick },
    el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
    cardName(def.name),
    cardArt(def.id),
    el('div', { class: 'card-desc' }, kwDesc(def.description)));
}

let growthMode: '' | 'card' | 'upgrade' | 'remove' | 'relic' = '';

/**
 * 탑 결과 화면의 덱 성장 칸 — 그 덱으로 이 단계를 처음 깼을 때 한 번 (tower-growth.ts).
 * 받으면 저장 덱이 바뀌고, onDone으로 화면을 다시 그린다.
 */
export function renderGrowthPanel(deckId: string, level: number, onDone: () => void): HTMLElement {
  const deck = loadSavedDecks().find((d) => d?.id === deckId);
  const box = el('div', { class: 'growth-panel' });
  if (!deck) return box;
  if ((deck.grown ?? []).includes(level)) {
    growthMode = '';
    box.appendChild(el('div', { class: 'deck-saved-note' }, `✓ ${t('덱이 자랐습니다')}`));
    return box;
  }
  const take = (choice: GrowthChoice) => {
    if (applyGrowth(deckId, level, choice)) { playSfx('click'); growthMode = ''; onDone(); }
  };
  const back = () => el('button', { class: 'tower-small-btn', onClick: () => { growthMode = ''; onDone(); } }, `← ${t('뒤로')}`);
  const title = el('div', { class: 'growth-title' });
  title.innerHTML = `${ic('star')} ${t('덱 성장 — 이 단계를 처음 깼습니다. 저장 덱에 영구로 하나를 고르세요')}`;
  box.appendChild(title);
  const inst = deckInstances(deck);
  const row = el('div', { class: 'growth-cards' });
  if (growthMode === 'card') {
    const ids = growthCardChoices(deck, level);
    for (const id of ids) row.appendChild(cardEl(makeCard(id), () => take({ kind: 'card', defId: id })));
    box.appendChild(row); box.appendChild(back());
    return box;
  }
  if (growthMode === 'upgrade') {
    for (const i of upgradableIndexes(deck)) {
      const up = { ...inst[i], upgraded: (inst[i].upgraded ?? 0) + 1 };
      row.appendChild(cardEl(up, () => take({ kind: 'upgrade', index: i })));
    }
    box.appendChild(row); box.appendChild(back());
    return box;
  }
  if (growthMode === 'remove') {
    inst.forEach((c, i) => row.appendChild(cardEl(c, () => take({ kind: 'remove', index: i }))));
    box.appendChild(row); box.appendChild(back());
    return box;
  }
  if (growthMode === 'relic') {
    const rr = el('div', { class: 'growth-relics' });
    for (const id of growthRelicChoices(deck, level)) {
      const b = el('button', { class: 'growth-relic', onClick: () => take({ kind: 'relic', id }) });
      const def = relicDef(id);
      b.innerHTML = `<span class="tower-relic">${RELIC_SVG[id] ?? ic('gem')}</span> <b>${def.name}</b><span class="growth-relic-desc">${def.description}</span>`;
      b.querySelector('b')?.after(rarityTag(def.rarity));
      rr.appendChild(b);
    }
    box.appendChild(rr); box.appendChild(back());
    return box;
  }
  const opts = el('div', { class: 'growth-options' });
  const opt = (icon: string, label: string, onClick: () => void, disabled = false) => {
    const b = el('button', { class: 'growth-option', onClick });
    b.innerHTML = `${ic(icon)} ${label}`;
    if (disabled) b.setAttribute('disabled', '');
    opts.appendChild(b);
  };
  if (isRelicLevel(level)) opt('gem', t('유물 하나'), () => { growthMode = 'relic'; onDone(); }, growthRelicChoices(deck, level).length === 0);
  opt('card', t('카드 추가'), () => { growthMode = 'card'; onDone(); }, growthCardChoices(deck, level).length === 0);
  opt('fire', t('카드 강화'), () => { growthMode = 'upgrade'; onDone(); }, upgradableIndexes(deck).length === 0);
  opt('trash', t('카드 제거'), () => { growthMode = 'remove'; onDone(); }, deck.cards.length <= 5);
  opt('heart', `${t('최대 HP')} +${GROWTH_MAXHP}`, () => take({ kind: 'maxhp' }));
  box.appendChild(opts);
  return box;
}
