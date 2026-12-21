import { el } from './dom';
import { rarityLabel, RARITY_COLOR } from './rarity';
import { cardArt } from './art-cards';
import { setScreen } from '../state';
import { CARD_DEFS, cardDef } from '../content/cards';
import { RELIC_DEFS, releasedSynergies, localizeRelic, localizeSynergy, relicDef } from '../content/relics';
import { getSeenCards, getSeenRelics, getEnemyKills, getSeenSynergies, resetCodex, getShinyCards, getSeenEvents, getSeenPotions } from '../codex';
import { EVENT_DEFS, type EventDef } from '../content/events';
import { POTION_LIST, type PotionDef } from '../content/potions';
import { POTION_SVG } from './art-potions';
import { EVENT_SVG } from './art';
import { shinyBits } from './shiny-ui';
import { RELIC_SVG } from './art-relics';
import { ENEMY_DEFS, ENEMY_INDEX, enemyName } from '../content/enemies';
import { isEnemyReleased, isRelicReleased, isCardReleased, isEventReleased } from '../release';
import { isCurseLike } from './deck-overlay';
import type { CardDef, RelicDef, EnemyDef } from '../types';
import { isCardUnlocked, isRelicUnlocked, cardUnlockReq, relicUnlockReq, reqLabel } from '../unlocks';
import { kwDesc } from './keywords';
import { ic } from './art';
import { t, getLang } from '../i18n';
import { enemySvg } from './season-ui';
import { enemyMoves } from '../content/enemy-moves';
import type { EnemyMove } from '../content/enemy-moves';
import { intentSymbol } from '../combat/intent';
import { tIntent } from '../i18n-desc';
import { bossIntroFlavor } from '../content/lore';

type Tab = 'cards' | 'relics' | 'enemies' | 'synergies' | 'events' | 'potions';
type CardFilter = 'all' | 'swordmaster' | 'gunner' | 'fighter' | 'magician' | 'priest' | 'thief' | 'summoner' | 'engineer' | 'gambler' | 'blood_mage' | 'knight' | 'bard';
type RarityFilter = 'all' | 'starter' | 'common' | 'uncommon' | 'rare' | 'boss' | 'shiny';
type ChapterFilter = 'all' | 1 | 2 | 3 | 4;


/**
 * 도감 칸은 휴대폰에서 92px로 좁아(이름 칸은 비용 원 자리를 빼면 47px) 영어의 긴 한 단어 이름
 * (Flamethrower·Exsanguinate·Retribution)이 카드 테두리까지 밀려났다 (2026-12-10 휴대폰 점검).
 * 넘치는 이름만 글자를 줄여 맞추고(9px까지), 그래도 넘치면 하이픈으로 끊는다.
 * 화면에 붙은 뒤에야 잴 수 있어 다음 그림 차례에 한다.
 */
function fitCardNames(root: HTMLElement): void {
  requestAnimationFrame(() => {
    const range = document.createRange();
    // 글자 크기를 잴 수 없는 곳(테스트의 jsdom)에선 건너뛴다 — 안 그러면 처리 안 된 오류로 CI 유닛 테스트가 실패한다
    if (typeof range.getBoundingClientRect !== 'function') return;
    for (const n of root.querySelectorAll<HTMLElement>('.card .card-name')) {
      n.style.fontSize = ''; n.style.hyphens = ''; n.style.removeProperty('-webkit-hyphens');
      const cs = getComputedStyle(n);
      const room = n.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (room <= 0) continue;
      // 가장 긴 한 단어가 칸보다 넓을 때만 — 여러 단어는 줄을 바꿔 들어간다
      const words = (n.textContent ?? '').split(/\s+/).filter(Boolean);
      const probe = document.createElement('span');
      probe.style.whiteSpace = 'nowrap';
      n.appendChild(probe);
      let widest = 0;
      for (const w of words) { probe.textContent = w; range.selectNodeContents(probe); widest = Math.max(widest, range.getBoundingClientRect().width); }
      probe.remove();
      if (widest <= room + 0.5) continue;
      const size = parseFloat(cs.fontSize);
      const fit = Math.floor(size * (room / widest) * 10) / 10;
      n.style.fontSize = `${Math.max(9, fit)}px`;
      if (fit < 9) {
        // 그래도 넘치면 음절에서 하이픈으로 끊는다(Flame-thrower — 안드로이드·iOS는 사전이 있다).
        // 아무 데서나 끊으면 "Flamethr / ower"가 돼서 그건 하지 않는다 — 사전이 없으면 칸 여백으로 조금 넘친다
        n.lang = getLang();
        n.style.hyphens = 'auto';
        n.style.setProperty('-webkit-hyphens', 'auto'); // iOS Safari
      }
    }
  });
}

export function renderCodex(): HTMLElement {
  const wrapper = el('div', { class: 'codex-screen' });
  let tab: Tab = 'cards';
  let cardFilter: CardFilter = 'all';
  let rarityFilter: RarityFilter = 'all';
  let chapterFilter: ChapterFilter = 'all';
  let searchText = '';

  const rebuild = () => {
    wrapper.innerHTML = '';
    appendContent();
    fitCardNames(wrapper);
  };

  const appendContent = () => {
    // 제목으로는 맨 위 줄에 (2026-12-10 테스터: 카드 목록 끝까지 내려가야 나갈 수 있었다).
    // 줄이 화면 위에 붙어 있어서 목록을 내려 봐도 늘 보인다.
    const codexTitle = el('h1', { style: { color: 'var(--accent)', margin: '0' } });
    codexTitle.innerHTML = `${ic('card')} ${t('도감')}`;
    wrapper.appendChild(el('div', { class: 'codex-topbar' },
      el('button', { class: 'codex-back', onClick: () => setScreen('title') }, t('← 제목으로')),
      codexTitle,
    ));
    wrapper.appendChild(
      el('div', { style: { color: 'var(--muted)', fontSize: '12px', marginBottom: '4px', textAlign: 'center' } },
        t('발견한 카드와 유물, 쓰러뜨린 적을 모두 모아보세요. 미발견 항목은 ???로 표시됩니다.')),
    );

    // Search bar
    const searchRow = el('div', { class: 'codex-search-row' });
    const searchInput = el('input', {
      type: 'text',
      class: 'codex-search',
      placeholder: t('이름 검색...'),
      value: searchText,
      onInput: (e: Event) => {
        searchText = (e.target as HTMLInputElement).value;
        rebuild();
      },
    }) as HTMLInputElement;
    searchRow.appendChild(searchInput);
    if (searchText) {
      searchRow.appendChild(el('button', {
        class: 'codex-search-clear',
        onClick: () => { searchText = ''; rebuild(); },
      }, '✕'));
    }
    wrapper.appendChild(searchRow);

    // Tabs
    const tabRow = el('div', { class: 'codex-tabs' });
    const cardTab = el('button', {
      class: tab === 'cards' ? 'codex-tab active' : 'codex-tab',
      onClick: () => { tab = 'cards'; rebuild(); },
    });
    cardTab.innerHTML = `${ic('card')} ${t('카드')}`;
    tabRow.appendChild(cardTab);
    const relicTab = el('button', {
      class: tab === 'relics' ? 'codex-tab active' : 'codex-tab',
      onClick: () => { tab = 'relics'; rebuild(); },
    });
    relicTab.innerHTML = `${ic('gem')} ${t('유물')}`;
    tabRow.appendChild(relicTab);
    const enemyTab = el('button', {
      class: tab === 'enemies' ? 'codex-tab active' : 'codex-tab',
      onClick: () => { tab = 'enemies'; rebuild(); },
    });
    enemyTab.innerHTML = `${ic('sword')} ${t('적')}`;
    tabRow.appendChild(enemyTab);
    const synTab = el('button', {
      class: tab === 'synergies' ? 'codex-tab active' : 'codex-tab',
      onClick: () => { tab = 'synergies'; rebuild(); },
    }, `⚡ ${t('시너지')}`);
    tabRow.appendChild(synTab);
    // 이벤트·물약 (2026-12-22)
    tabRow.appendChild(el('button', {
      class: tab === 'events' ? 'codex-tab active' : 'codex-tab',
      onClick: () => { tab = 'events'; rebuild(); },
    }, `❓ ${t('이벤트')}`));
    tabRow.appendChild(el('button', {
      class: tab === 'potions' ? 'codex-tab active' : 'codex-tab',
      onClick: () => { tab = 'potions'; rebuild(); },
    }, `🧪 ${t('물약')}`));
    wrapper.appendChild(tabRow);

    if (tab === 'cards') {
      appendCardsTab();
    } else if (tab === 'relics') {
      appendRelicsTab();
    } else if (tab === 'synergies') {
      appendSynergiesTab();
    } else if (tab === 'events') {
      appendEventsTab();
    } else if (tab === 'potions') {
      appendPotionsTab();
    } else {
      appendEnemiesTab();
    }

    // Footer
    const footer = el('div', { style: { display: 'flex', gap: '10px', marginTop: '20px', justifyContent: 'center' } });
    footer.appendChild(el('button', {
      style: { background: 'transparent', color: 'var(--bad)', border: '1px solid var(--bad)' },
      onClick: () => {
        if (confirm(t('도감을 초기화합니다. 발견 기록이 모두 사라집니다. 계속할까요?'))) {
          resetCodex();
          rebuild();
        }
      },
    }, t('도감 초기화')));
    wrapper.appendChild(footer);

    // Restore focus to search if it was active
    if (searchText) {
      requestAnimationFrame(() => {
        const input = wrapper.querySelector('.codex-search') as HTMLInputElement | null;
        if (input) { input.focus(); input.selectionStart = input.selectionEnd = searchText.length; }
      });
    }
  };

  const appendCardsTab = () => {
    // Class filter row
    const filterRow = el('div', { class: 'codex-filter-row' });
    const filters: { key: CardFilter; label: string }[] = [
      { key: 'all', label: t('전체') },
      { key: 'swordmaster', label: t('검사') },
      { key: 'gunner', label: t('총잡이') },
      { key: 'fighter', label: t('격투가') },
      { key: 'magician', label: t('마법사') },
      { key: 'priest', label: t('성직자') },
      { key: 'thief', label: t('도적') },
      { key: 'summoner', label: t('정령술사') },
      { key: 'engineer', label: t('공학자') },
      { key: 'gambler', label: t('갬블러') },
      { key: 'blood_mage', label: t('혈술사') },
      { key: 'knight', label: t('방패기사') },
      { key: 'bard', label: t('음유시인') },
    ];
    for (const f of filters) {
      filterRow.appendChild(el('button', {
        class: cardFilter === f.key ? 'codex-filter active' : 'codex-filter',
        onClick: () => { cardFilter = f.key; rebuild(); },
      }, f.label));
    }
    wrapper.appendChild(filterRow);

    // Rarity filter row
    const rarityRow = el('div', { class: 'codex-filter-row' });
    const rarities: { key: RarityFilter; label: string }[] = [
      { key: 'all', label: t('전체') },
      { key: 'starter', label: t('스타터') },
      { key: 'common', label: t('커먼') },
      { key: 'uncommon', label: t('언커먼') },
      { key: 'rare', label: t('레어') },
      // 반짝이 모음 (2026-12-21) — 반짝이로 손에 넣은 카드만
      { key: 'shiny', label: `✦ ${t('반짝이')}` },
    ];
    for (const r of rarities) {
      rarityRow.appendChild(el('button', {
        class: rarityFilter === r.key ? 'codex-filter active' : 'codex-filter',
        onClick: () => { rarityFilter = r.key; rebuild(); },
      }, r.label));
    }
    wrapper.appendChild(rarityRow);

    // 화면 언어로 바꿔 둔다 — 이름 검색도 보이는 이름으로 찾게 된다.
    const allCards = Object.keys(CARD_DEFS).filter((id) => !isCurseLike(id) && isCardReleased(id)).map(cardDef);
    let filtered = allCards.filter((c) => {
      if (cardFilter === 'all') return true;
      if (cardFilter === 'gunner') return c.id.startsWith('g_');
      if (cardFilter === 'fighter') return c.id.startsWith('f_');
      if (cardFilter === 'magician') return c.id.startsWith('m_');
      if (cardFilter === 'priest') return c.id.startsWith('p_');
      if (cardFilter === 'thief') return c.id.startsWith('t_');
      if (cardFilter === 'summoner') return c.id.startsWith('s_');
      if (cardFilter === 'engineer') return c.id.startsWith('n_');
      if (cardFilter === 'gambler') return c.id.startsWith('b_');
      if (cardFilter === 'blood_mage') return c.id.startsWith('v_');
      if (cardFilter === 'knight') return c.id.startsWith('k_');
      if (cardFilter === 'bard') return c.id.startsWith('r_');
      // 검사: 다른 직업 접두사가 없는 카드. 혈술사(v_)가 빠져 있어 혈술사 카드가 검사 칸에 섞였다.
      return !/^[gfmptsnbvkr]_/.test(c.id);
    });

    const shinySet = getShinyCards();
    if (rarityFilter === 'shiny') {
      filtered = filtered.filter((c) => shinySet.has(c.id));
    } else if (rarityFilter !== 'all') {
      filtered = filtered.filter((c) => c.rarity === rarityFilter);
    }

    if (searchText) {
      const q = searchText.toLowerCase();
      filtered = filtered.filter((c) =>
        c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
    }

    const seen = getSeenCards();
    const seenInFilter = filtered.filter((c) => seen.has(c.id)).length;
    const unlockedInFilter = filtered.filter((c) => isCardUnlocked(c)).length;

    const cardStats = el('div', { class: 'codex-stats' });
    cardStats.innerHTML = rarityFilter === 'shiny'
      ? `✦ ${t('반짝이 모음')} ${filtered.length} / ${allCards.length}`
      : `${t('발견')} ${seenInFilter} / ${filtered.length}  ·  ${ic('unlock')} ${unlockedInFilter} / ${filtered.length}  ·  ✦ ${filtered.filter((c) => shinySet.has(c.id)).length}`;
    wrapper.appendChild(cardStats);

    const rarityOrder: Record<string, number> = { starter: 0, common: 1, uncommon: 2, rare: 3 };
    const typeOrder: Record<string, number> = { attack: 0, skill: 1, power: 2 };
    const sorted = [...filtered].sort((a, b) => {
      const tp = (typeOrder[a.type] ?? 9) - (typeOrder[b.type] ?? 9);
      if (tp !== 0) return tp;
      const r = (rarityOrder[a.rarity] ?? 9) - (rarityOrder[b.rarity] ?? 9);
      if (r !== 0) return r;
      return a.cost - b.cost;
    });

    const grid = el('div', { class: 'codex-card-grid' });
    for (const def of sorted) {
      grid.appendChild(renderCardSlot(def, seen.has(def.id) || shinySet.has(def.id), shinySet.has(def.id)));
    }
    if (rarityFilter === 'shiny' && sorted.length === 0) {
      grid.appendChild(el('div', { class: 'codex-empty' }, t('카드 보상에 드물게 반짝이 카드가 나옵니다. 덱에 넣으면 여기에 모입니다.')));
    }
    wrapper.appendChild(grid);
  };

  const appendRelicsTab = () => {
    // 아직 안 나온 주차의 유물은 도감에도 없다
    const allRelics = Object.values(RELIC_DEFS).filter((r) => isRelicReleased(r.id)).map(localizeRelic);
    let filtered = allRelics;

    // Rarity filter for relics
    const rarityRow = el('div', { class: 'codex-filter-row' });
    const rarities: { key: RarityFilter; label: string }[] = [
      { key: 'all', label: t('전체') },
      { key: 'common', label: t('커먼') },
      { key: 'uncommon', label: t('언커먼') },
      { key: 'rare', label: t('레어') },
      { key: 'boss', label: t('보스') },
    ];
    for (const r of rarities) {
      rarityRow.appendChild(el('button', {
        class: rarityFilter === r.key ? 'codex-filter active' : 'codex-filter',
        onClick: () => { rarityFilter = r.key; rebuild(); },
      }, r.label));
    }
    wrapper.appendChild(rarityRow);

    if (rarityFilter !== 'all') {
      filtered = filtered.filter((r) => r.rarity === rarityFilter);
    }

    if (searchText) {
      const q = searchText.toLowerCase();
      filtered = filtered.filter((r) =>
        r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q));
    }

    const seen = getSeenRelics();
    const seenCount = filtered.filter((r) => seen.has(r.id)).length;
    const unlockedCount = filtered.filter((r) => isRelicUnlocked(r)).length;

    const relicStats = el('div', { class: 'codex-stats' });
    relicStats.innerHTML = `${t('발견')} ${seenCount} / ${filtered.length}  ·  ${ic('unlock')} ${unlockedCount} / ${filtered.length}`;
    wrapper.appendChild(relicStats);

    const rarityOrder: Record<string, number> = { starter: 0, common: 1, uncommon: 2, rare: 3, boss: 4 };
    const sorted = [...filtered].sort((a, b) => {
      const r = (rarityOrder[a.rarity] ?? 9) - (rarityOrder[b.rarity] ?? 9);
      if (r !== 0) return r;
      return enemyName(a.id).localeCompare(enemyName(b.id));
    });

    const grid = el('div', { class: 'codex-relic-grid' });
    for (const def of sorted) {
      grid.appendChild(renderRelicSlot(def, seen.has(def.id)));
    }
    wrapper.appendChild(grid);
  };

  // 시너지: 한 번이라도 완성한 세트만 이름·효과를 보여 준다. 짝 유물은 도감에서
  // 이미 발견한 것만 이름을 보여 줘서, 어떤 조합이 있는지 조금씩 드러난다.
  const appendSynergiesTab = () => {
    const seen = getSeenSynergies();
    const seenRelics = getSeenRelics();
    let sets = releasedSynergies().map(localizeSynergy);
    if (searchText) {
      const q = searchText.toLowerCase();
      sets = sets.filter((s) => seen.has(s.id)
        && [s.name, s.description, ...s.relics.map((r) => relicDef(r).name)].some((x) => x.toLowerCase().includes(q)));
    }
    const stats = el('div', { class: 'codex-stats' }, `${t('발견')} ${sets.filter((s) => seen.has(s.id)).length} / ${sets.length}`);
    wrapper.appendChild(stats);
    wrapper.appendChild(el('div', { class: 'codex-synergy-note' }, t('유물 두 개를 함께 가지면 시너지가 완성됩니다. 완성한 시너지만 효과가 공개됩니다.')));

    const grid = el('div', { class: 'codex-relic-grid' });
    const ordered = [...sets].sort((a, b) => Number(seen.has(b.id)) - Number(seen.has(a.id))); // 발견한 것 먼저
    for (const s of ordered) {
      const found = seen.has(s.id);
      const pair = el('div', { class: 'codex-synergy-pair' });
      s.relics.forEach((r, i) => {
        const known = found || seenRelics.has(r);
        const icon = el('span', { class: 'codex-synergy-icon' });
        icon.innerHTML = known ? (RELIC_SVG[r] ?? ic('gem')) : ic('lock');
        pair.appendChild(el('span', { class: 'codex-synergy-relic' }, icon, known ? relicDef(r).name : '???'));
        if (i === 0) pair.appendChild(el('span', { class: 'codex-synergy-plus' }, '+'));
      });
      grid.appendChild(el('div', { class: found ? 'codex-relic-slot codex-synergy found' : 'codex-relic-slot codex-synergy' },
        el('div', { class: 'codex-relic-name' }, found ? `⚡ ${s.name}` : '???'),
        pair,
        el('div', { class: 'codex-relic-desc' }, found ? s.description : t('아직 완성하지 못한 시너지'))));
    }
    wrapper.appendChild(grid);
  };

  const appendEnemiesTab = () => {
    const kills = getEnemyKills();
    // 아직 안 나온 주차의 적은 도감에도 없다 (src/release.ts RELEASES의 enemies)
    let entries = Object.values(ENEMY_DEFS).filter((e) => isEnemyReleased(e.id));

    const chapterRow = el('div', { class: 'codex-filter-row' });
    const chapters: { key: ChapterFilter; label: string }[] = [
      { key: 'all', label: t('전체') },
      { key: 1, label: `${t('챕터')} 1` },
      { key: 2, label: `${t('챕터')} 2` },
      { key: 3, label: `${t('챕터')} 3` },
      { key: 4, label: `${t('챕터')} 4` },
    ];
    for (const c of chapters) {
      chapterRow.appendChild(el('button', {
        class: chapterFilter === c.key ? 'codex-filter active' : 'codex-filter',
        onClick: () => { chapterFilter = c.key; rebuild(); },
      }, c.label));
    }
    wrapper.appendChild(chapterRow);

    if (chapterFilter !== 'all') {
      entries = entries.filter((e) => ENEMY_INDEX[e.id]?.chapter === chapterFilter);
    }
    if (searchText) {
      const q = searchText.toLowerCase();
      entries = entries.filter((e) => enemyName(e.id).toLowerCase().includes(q));
    }

    const killedCount = entries.filter((e) => (kills[e.id] ?? 0) > 0).length;
    const totalKills = entries.reduce((sum, e) => sum + (kills[e.id] ?? 0), 0);
    const stats = el('div', { class: 'codex-stats' });
    stats.innerHTML = `${t('처치')} ${killedCount} / ${entries.length}  ·  ${t('누적')} ${totalKills}`;
    wrapper.appendChild(stats);

    const kindOrder: Record<string, number> = { normal: 0, elite: 1, boss: 2 };
    const sorted = [...entries].sort((a, b) => {
      const ia = ENEMY_INDEX[a.id] ?? { chapter: 9, kind: 'normal' as const };
      const ib = ENEMY_INDEX[b.id] ?? { chapter: 9, kind: 'normal' as const };
      if (ia.chapter !== ib.chapter) return ia.chapter - ib.chapter;
      const k = (kindOrder[ia.kind] ?? 9) - (kindOrder[ib.kind] ?? 9);
      if (k !== 0) return k;
      return a.name.localeCompare(b.name);
    });

    const grid = el('div', { class: 'codex-relic-grid' });
    for (const def of sorted) {
      grid.appendChild(renderEnemySlot(def, kills[def.id] ?? 0));
    }
    wrapper.appendChild(grid);
  };

  /** 이벤트 — 만난 이벤트는 그림·제목·고른 선택지 수, 누르면 내가 골랐던 선택지와 결과 (2026-12-22) */
  const appendEventsTab = () => {
    const seen = getSeenEvents();
    // 계절 이벤트는 만났을 때만 보인다 (기간 한정이라 모두가 모을 수는 없다)
    let entries = EVENT_DEFS.filter((e) => isEventReleased(e.id) && (!e.season || seen[e.id]));
    if (searchText) {
      const q = searchText.toLowerCase();
      entries = entries.filter((e) => !!seen[e.id] && t(e.title).toLowerCase().includes(q));
    }
    const met = entries.filter((e) => seen[e.id]).length;
    const picked = entries.reduce((n, e) => n + (seen[e.id]?.length ?? 0), 0);
    const choices = entries.reduce((n, e) => n + e.choices.length, 0);
    const stats = el('div', { class: 'codex-stats' });
    stats.textContent = `${t('만남')} ${met} / ${entries.length}  ·  ${t('고른 선택지')} ${picked} / ${choices}`;
    wrapper.appendChild(stats);
    const grid = el('div', { class: 'codex-relic-grid' });
    for (const def of entries) grid.appendChild(renderEventSlot(def, seen[def.id]));
    wrapper.appendChild(grid);
  };

  /** 물약 — 손에 넣은 물약은 그림·이름·효과 */
  const appendPotionsTab = () => {
    const seen = getSeenPotions();
    let entries = POTION_LIST;
    if (searchText) {
      const q = searchText.toLowerCase();
      entries = entries.filter((p) => seen.has(p.id) && p.name.toLowerCase().includes(q));
    }
    const stats = el('div', { class: 'codex-stats' });
    stats.textContent = `${t('발견')} ${entries.filter((p) => seen.has(p.id)).length} / ${entries.length}`;
    wrapper.appendChild(stats);
    const grid = el('div', { class: 'codex-relic-grid' });
    for (const def of entries) grid.appendChild(renderPotionSlot(def, seen.has(def.id)));
    wrapper.appendChild(grid);
  };

  appendContent();
  fitCardNames(wrapper);
  return wrapper;
}

function renderEventSlot(def: EventDef, picks: number[] | undefined): HTMLElement {
  if (!picks) {
    return el('div', { class: 'codex-relic-slot unseen' },
      el('div', { class: 'codex-relic-name' }, '???'),
      el('div', { class: 'codex-relic-desc' }, t('아직 만나지 못했습니다')),
    );
  }
  const art = el('div', { class: 'codex-event-art' });
  art.innerHTML = EVENT_SVG[def.id] ?? def.emoji;
  const open = () => openEventDetail(def, picks);
  return el('div', {
    class: `codex-relic-slot codex-event-slot ${picks.length >= def.choices.length ? 'complete' : ''}`, role: 'button', tabindex: '0',
    onClick: open,
    onKeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } },
  },
    art,
    el('div', { class: 'codex-relic-name' }, t(def.title)),
    el('div', { class: 'codex-relic-desc' }, `${t('고른 선택지')} ${picks.length}/${def.choices.length}`),
    ...(def.thread ? [el('div', { class: 'codex-relic-rarity', style: { color: '#c8a0ff' } }, `📜 ${t('이어지는 이야기')}`)] : []),
    ...(def.season ? [el('div', { class: 'codex-relic-rarity', style: { color: '#9ad0ff' } }, `❄ ${t('기간 한정')}`)] : []),
  );
}

/** 이벤트 상세 — 그림·설명, 골랐던 선택지는 결과까지, 안 고른 것은 ??? */
export function openEventDetail(def: EventDef, picks: number[]): void {
  document.querySelector('.enemy-detail-overlay')?.remove();
  const close = () => { overlay.remove(); window.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const overlay = el('div', {
    class: 'enemy-detail-overlay',
    onClick: (e: MouseEvent) => { if (e.target === overlay) close(); },
  });
  const art = el('div', { class: 'enemy-detail-art event-detail-art' });
  art.innerHTML = EVENT_SVG[def.id] ?? def.emoji;
  const list = el('div', { class: 'enemy-detail-moves' });
  def.choices.forEach((c, i) => {
    const done = picks.includes(i);
    list.appendChild(el('div', { class: `edm-row event-choice-row ${done ? 'picked' : 'unpicked'}` },
      el('span', { class: 'edm-sym' }, done ? '✓' : '·'),
      done
        ? el('span', { class: 'edm-text' }, t(c.label), el('span', { class: 'event-choice-result' }, t(c.result)))
        : el('span', { class: 'edm-text' }, '???'),
    ));
  });
  const box = el('div', { class: 'enemy-detail event-detail' },
    el('button', { class: 'enemy-detail-close', 'aria-label': t('닫기'), onClick: close }, '✕'),
    art,
    el('div', { class: 'enemy-detail-name' }, t(def.title)),
    el('div', { class: 'enemy-detail-flavor' }, t(def.description)),
    el('div', { class: 'enemy-detail-sub' }, `${t('고른 선택지')} ${picks.length}/${def.choices.length}`),
    list,
    ...(picks.length < def.choices.length ? [el('div', { class: 'enemy-detail-note' }, t('다음에 만나면 다른 선택지를 골라 보세요'))] : []),
  );
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  window.addEventListener('keydown', onKey);
}

function renderPotionSlot(def: PotionDef, isSeen: boolean): HTMLElement {
  if (!isSeen) {
    return el('div', { class: 'codex-relic-slot unseen' },
      el('div', { class: 'codex-relic-name' }, '???'),
      el('div', { class: 'codex-relic-desc' }, t('미발견')),
    );
  }
  const art = el('div', { class: 'codex-potion-art' });
  art.innerHTML = POTION_SVG[def.id] ?? '';
  return el('div', { class: 'codex-relic-slot codex-potion-slot' },
    art,
    el('div', { class: 'codex-relic-name' }, def.name),
    el('div', { class: 'codex-relic-desc' }, def.description),
  );
}

const ENEMY_KIND_LABEL: Record<string, string> = { normal: '일반', elite: '엘리트', boss: '보스' };
const ENEMY_KIND_COLOR: Record<string, string> = { normal: '#888', elite: '#ff55aa', boss: '#ff8030' };

function renderEnemySlot(def: EnemyDef, killCount: number): HTMLElement {
  const info = ENEMY_INDEX[def.id];
  const kindColor = ENEMY_KIND_COLOR[info?.kind ?? 'normal'] ?? '#888';
  const kindLabel = t(ENEMY_KIND_LABEL[info?.kind ?? 'normal'] ?? '일반');
  const chapterLabel = info && info.chapter > 0 ? `${t('챕터')} ${info.chapter}` : '';
  const cls = `codex-relic-slot ${killCount > 0 ? '' : 'unseen'}`;
  if (killCount === 0) {
    return el('div', { class: cls },
      (() => { const d = el('div', { class: 'codex-relic-name' }); d.innerHTML = '???'; return d; })(),
      el('div', { class: 'codex-relic-desc' }, t('미처치')),
      el('div', { class: 'codex-relic-rarity', style: { color: kindColor } }, `${kindLabel} ${chapterLabel}`),
    );
  }
  const art = el('div', { class: 'codex-enemy-art' });
  art.innerHTML = enemySvg(def.id);
  return el('div', {
    class: `${cls} codex-enemy-slot`, role: 'button', tabindex: '0',
    onClick: () => openEnemyDetail(def, killCount),
    onKeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEnemyDetail(def, killCount); } },
  },
    art,
    el('div', { class: 'codex-relic-name' }, enemyName(def.id)),
    el('div', { class: 'codex-relic-desc', style: { whiteSpace: 'pre-line' } },
      `HP ${def.hpRange[0]}~${def.hpRange[1]}\n${t('처치')} ×${killCount}`),
    el('div', { class: 'codex-relic-rarity', style: { color: kindColor } }, `${kindLabel} ${chapterLabel}`),
  );
}

const INTENT_KIND_LABEL: Record<string, string> = {
  attack: '공격', attack_block: '공격·막기', attack_buff: '공격·자기 강화', block: '막기', buff: '자기 강화', debuff: '약화 걸기', flee: '도망', unknown: '알 수 없음',
};

/** 행동 한 줄의 글자 — 공격은 숫자(×타수), 덧붙은 효과가 있으면 그 예고 문구 그대로 */
function moveText(m: EnemyMove): string {
  const isAttack = m.kind === 'attack' || m.kind === 'attack_block' || m.kind === 'attack_buff';
  const label = m.label ?? '';
  if (isAttack && m.damage !== undefined && !/[^\d×x\s]/.test(label)) {
    const dmg = (m.hits ?? 1) > 1 ? `${m.damage}×${m.hits}` : `${m.damage}`;
    return m.kind === 'attack_block' && m.block ? `${dmg} · ${tIntent(`방어 ${m.block}`)}` : dmg;
  }
  return tIntent(label) || (m.damage !== undefined ? String(m.damage) : '');
}

/**
 * 도감 적 상세 (2026-12-21) — 큰 그림(움직임)·종류·챕터·하는 행동·페이즈·처치 수.
 * 행동은 content/enemy-moves.ts가 예고만 돌려서 모은 것 (등반 보정 없는 숫자).
 */
export function openEnemyDetail(def: EnemyDef, killCount: number): void {
  document.querySelector('.enemy-detail-overlay')?.remove();
  const info = ENEMY_INDEX[def.id];
  const kind = info?.kind ?? 'normal';
  const close = () => { overlay.remove(); window.removeEventListener('keydown', onKey); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const overlay = el('div', {
    class: 'enemy-detail-overlay',
    onClick: (e: MouseEvent) => { if (e.target === overlay) close(); },
  });
  const art = el('div', { class: 'enemy-detail-art enemy-art' });
  art.innerHTML = enemySvg(def.id);
  const moves = enemyMoves(def.id);
  const list = el('div', { class: 'enemy-detail-moves' });
  for (const m of moves) {
    const sym = el('span', { class: `edm-sym ${m.kind}` });
    sym.innerHTML = intentSymbol(m);
    list.appendChild(el('div', { class: `edm-row ${m.late ? 'late' : ''}` },
      sym,
      el('span', { class: 'edm-kind' }, t(INTENT_KIND_LABEL[m.kind] ?? '알 수 없음')),
      el('span', { class: 'edm-text' }, moveText(m)),
      ...(m.late ? [el('span', { class: 'edm-late' }, t('HP 절반 아래'))] : []),
    ));
  }
  const flavor = kind === 'boss' ? bossIntroFlavor(def.id, info?.chapter ?? 1) : '';
  const box = el('div', { class: `enemy-detail ${kind}` },
    el('button', { class: 'enemy-detail-close', 'aria-label': t('닫기'), onClick: close }, '✕'),
    art,
    el('div', { class: 'enemy-detail-name' }, enemyName(def.id)),
    el('div', { class: 'enemy-detail-meta', style: { color: ENEMY_KIND_COLOR[kind] } },
      `${t(ENEMY_KIND_LABEL[kind] ?? '일반')}${info && info.chapter > 0 ? ` · ${t('챕터')} ${info.chapter}` : ''} · HP ${def.hpRange[0]}~${def.hpRange[1]} · ${t('처치')} ×${killCount}`),
    ...(flavor ? [el('div', { class: 'enemy-detail-flavor' }, flavor)] : []),
    el('div', { class: 'enemy-detail-sub' }, t('하는 행동')),
    list,
    ...(def.onHalfHp ? [el('div', { class: 'enemy-detail-phase' }, `⚡ ${t('HP 절반 아래로 떨어지면 강해집니다')}`)] : []),
    el('div', { class: 'enemy-detail-note' }, t('등반 단계에 따라 숫자가 커집니다')),
  );
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  window.addEventListener('keydown', onKey);
}

function renderCardSlot(def: CardDef, isSeen: boolean, shiny = false): HTMLElement {
  const unlocked = isCardUnlocked(def);
  const lockText = unlocked ? '' : reqLabel(cardUnlockReq(def));
  const cls = `card ${def.type} rarity-${def.rarity} codex-card-slot ${isSeen ? '' : 'unseen'} ${unlocked ? '' : 'locked'}`;
  if (!isSeen) {
    return el('div', { class: cls, style: { cursor: 'default' } },
      el('div', { class: 'card-cost' }, '?'),
      el('div', { class: 'card-name' }, '???'),
      el('div', { class: 'card-desc' }, unlocked ? t('미발견') : lockText),
      (() => { const d = el('div', { class: 'card-type' }); d.innerHTML = unlocked ? '???' : ic('lock'); return d; })(),
    );
  }
  return el('div', { class: `${cls} ${shiny ? 'shiny' : ''}`, style: { cursor: 'default' } },
    el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
    el('div', { class: 'card-name' }, def.name),
    cardArt(def.id),
    el('div', { class: 'card-desc' }, kwDesc(def.description)),
    (() => { const d = el('div', { class: 'card-type' }); d.innerHTML = unlocked ? typeLabel(def.type) : ic('lock'); return d; })(),
    ...shinyBits(shiny),
  );
}

function renderRelicSlot(def: RelicDef, isSeen: boolean): HTMLElement {
  const rarityColor = RARITY_COLOR[def.rarity] ?? '#888';
  const unlocked = isRelicUnlocked(def);
  const lockText = unlocked ? '' : reqLabel(relicUnlockReq(def));
  const cls = `codex-relic-slot ${isSeen ? '' : 'unseen'} ${unlocked ? '' : 'locked'}`;
  if (!isSeen) {
    return el('div', { class: cls },
      (() => { const d = el('div', { class: 'codex-relic-name' }); d.innerHTML = unlocked ? '???' : ic('lock'); return d; })(),
      el('div', { class: 'codex-relic-desc' }, unlocked ? t('미발견') : lockText),
      el('div', { class: 'codex-relic-rarity', style: { color: rarityColor } },
        rarityLabel(def.rarity)),
    );
  }
  const synInfo = releasedSynergies().filter((s) => s.relics.includes(def.id)).map(localizeSynergy)
    .map((s) => {
      const partner = s.relics.find((r) => r !== def.id)!;
      const partnerDef = relicDef(partner);
      return `${ic('lightning')} ${partnerDef?.name ?? partner} → ${s.name}`;
    }).join('\n');
  const desc = unlocked
    ? (synInfo ? `${def.description}\n${synInfo}` : def.description)
    : lockText;
  return el('div', { class: cls },
    (() => { const d = el('div', { class: 'codex-relic-name' }); d.innerHTML = unlocked ? def.name : `${ic('lock')} ???`; return d; })(),
    (() => { const d = el('div', { class: 'codex-relic-desc', style: { whiteSpace: 'pre-line' } }); d.innerHTML = desc; return d; })(),
    el('div', { class: 'codex-relic-rarity', style: { color: rarityColor } },
      rarityLabel(def.rarity)),
  );
}

function typeLabel(tp: string): string {
  return tp === 'attack' ? t('공격') : tp === 'skill' ? t('방어') : t('효과');
}
