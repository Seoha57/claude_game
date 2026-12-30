import { el, isTouchOnly } from './dom';
import { cardName } from './card-name';
import { cardArt } from './art-cards';
import { getEffectiveDef } from '../content/cards';
import { cardFlavor } from '../content/lore';
import type { CardInstance } from '../types';
import { kwDesc } from './keywords';
import { shinyBits } from './shiny-ui';
import { sealBits } from './seal-ui';
import { t } from '../i18n';

export interface CardListOptions {
  title?: string;
  emptyText?: string;
  shuffleHint?: boolean;
  showFilter?: boolean;
}

type FilterType = 'all' | 'attack' | 'skill' | 'power' | 'curse';
type SortType = 'type' | 'cost' | 'name';

/** 덱 통계 한 줄의 숫자 — 저주·상태 카드는 비용에서 뺀다. X 비용은 따로 센다 */
export function deckStats(deck: CardInstance[]): { curve: number[]; x: number; avg: number; upgraded: number; attack: number; skill: number; power: number } {
  const curve = [0, 0, 0, 0];
  let x = 0, sum = 0, n = 0, upgraded = 0, attack = 0, skill = 0, power = 0;
  for (const c of deck) {
    const def = getEffectiveDef(c);
    if ((c.upgraded ?? 0) > 0) upgraded++;
    if (isCurseLike(def.id)) continue;
    if (def.type === 'attack') attack++;
    else if (def.type === 'skill') skill++;
    else if (def.type === 'power') power++;
    if (def.cost < 0) { x++; continue; }
    curve[Math.min(3, def.cost)]++;
    sum += def.cost;
    n++;
  }
  return { curve, x, avg: n ? Math.round((sum / n) * 10) / 10 : 0, upgraded, attack, skill, power };
}

/** 덱 통계 (2026-12-21) — 비용 곡선 막대·평균 비용·공격/스킬/파워 비율·강화 수 */
function deckStatsEl(deck: CardInstance[]): HTMLElement {
  const s = deckStats(deck);
  const max = Math.max(1, ...s.curve, s.x);
  const bars = el('div', { class: 'deck-curve' });
  const cols: [string, number][] = [['0', s.curve[0]], ['1', s.curve[1]], ['2', s.curve[2]], ['3+', s.curve[3]]];
  if (s.x) cols.push(['X', s.x]);
  for (const [label, n] of cols) {
    bars.appendChild(el('div', { class: 'deck-curve-col' },
      el('span', { class: 'deck-curve-n' }, String(n)),
      el('div', { class: 'deck-curve-bar', style: { height: `${Math.round((n / max) * 100)}%` } }),
      el('span', { class: 'deck-curve-cost' }, label),
    ));
  }
  const total = s.attack + s.skill + s.power || 1;
  const ratio = el('div', { class: 'deck-ratio' });
  for (const [k, n] of [['attack', s.attack], ['skill', s.skill], ['power', s.power]] as const) {
    if (n) ratio.appendChild(el('div', { class: `deck-ratio-seg ${k}`, style: { flexGrow: String(n) }, title: `${typeLabelText(k)} ${n}` }));
  }
  const pct = (n: number) => `${Math.round((n / total) * 100)}%`;
  return el('div', { class: 'deck-stats' },
    el('div', { class: 'deck-stats-curve' },
      el('div', { class: 'deck-stats-label' }, `${t('비용 곡선')} · ${t('평균')} ${s.avg}`),
      bars,
    ),
    el('div', { class: 'deck-stats-side' },
      ratio,
      el('div', { class: 'deck-ratio-legend' },
        el('span', { class: 'attack' }, `${typeLabelText('attack')} ${pct(s.attack)}`),
        el('span', { class: 'skill' }, `${typeLabelText('skill')} ${pct(s.skill)}`),
        ...(s.power ? [el('span', { class: 'power' }, `${typeLabelText('power')} ${pct(s.power)}`)] : []),
      ),
      el('div', { class: 'deck-stats-up' }, t('강화 {n}장').replace('{n}', String(s.upgraded))),
    ),
  );
}

function typeLabelText(k: 'attack' | 'skill' | 'power'): string {
  return k === 'attack' ? t('공격') : k === 'skill' ? t('방어') : t('효과');
}

export function openDeckOverlay(deck: CardInstance[], options: CardListOptions = {}): void {
  const title = options.title ?? t('덱 보기');
  const showFilter = options.showFilter !== false;

  let currentFilter: FilterType = 'all';
  let currentSort: SortType = 'type';

  const overlay = el('div', {
    class: 'card-list-overlay',
    style: {
      position: 'fixed', inset: '0', background: 'rgba(8,6,10,0.94)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'flex-start', padding: '32px 16px', zIndex: '100',
      overflowY: 'auto',
    },
    onClick: (e: MouseEvent) => { if (e.target === overlay) overlay.remove(); },
  });

  const header = el('div', {
    style: { display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px', width: '100%', maxWidth: '900px' },
  });
  header.appendChild(el('h2', { style: { margin: '0', color: 'var(--accent)' } }, `${title} (${deck.length}${t('장')})`));
  // 휴대폰에는 Esc 키가 없다
  header.appendChild(el('button', { onClick: () => overlay.remove() }, isTouchOnly() ? t('닫기') : `${t('닫기')} (Esc)`));
  overlay.appendChild(header);

  if (options.shuffleHint) {
    overlay.appendChild(
      el('div', { style: { color: 'var(--muted)', fontSize: '12px', marginBottom: '12px' } },
        t('⚠ 드로우 순서는 매번 섞입니다. 어떤 카드가 들어있는지만 표시합니다.')),
    );
  }

  // Filter + Sort controls
  let controlsEl: HTMLElement | null = null;
  if (showFilter && deck.length > 0) {
    controlsEl = el('div', {
      style: {
        display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px',
        width: '100%', maxWidth: '900px', alignItems: 'center',
      },
    });
    overlay.appendChild(controlsEl);
  }

  if (showFilter && deck.length >= 3) overlay.appendChild(deckStatsEl(deck));

  const grid = el('div', {
    style: { display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', maxWidth: '900px' },
  });
  overlay.appendChild(grid);

  function countByType(type: FilterType): number {
    if (type === 'all') return deck.length;
    if (type === 'curse') return deck.filter((c) => isCurseLike(getEffectiveDef(c).id)).length;
    return deck.filter((c) => {
      const def = getEffectiveDef(c);
      return !isCurseLike(def.id) && def.type === type;
    }).length;
  }

  function renderControls(): void {
    if (!controlsEl) return;
    controlsEl.innerHTML = '';

    const filters: { key: FilterType; label: string }[] = [
      { key: 'all', label: t('전체') },
      { key: 'attack', label: t('공격') },
      { key: 'skill', label: t('방어') },
      { key: 'power', label: t('효과') },
      { key: 'curse', label: t('저주') },
    ];

    for (const f of filters) {
      const count = countByType(f.key);
      if (f.key !== 'all' && count === 0) continue;
      const active = currentFilter === f.key;
      controlsEl.appendChild(el('button', {
        style: {
          fontSize: '12px', padding: '4px 10px', borderRadius: '12px',
          background: active ? 'var(--accent)' : 'rgba(255,255,255,0.08)',
          color: active ? 'white' : 'var(--muted)',
          border: 'none', cursor: 'pointer',
        },
        onClick: () => { currentFilter = f.key; renderControls(); renderGrid(); },
      }, `${f.label} ${count}`));
    }

    // Separator
    controlsEl.appendChild(el('span', { style: { width: '1px', height: '16px', background: 'var(--border)', margin: '0 4px' } }));

    const sorts: { key: SortType; label: string }[] = [
      { key: 'type', label: t('타입순') },
      { key: 'cost', label: t('코스트순') },
      { key: 'name', label: t('이름순') },
    ];

    for (const s of sorts) {
      const active = currentSort === s.key;
      controlsEl.appendChild(el('button', {
        style: {
          fontSize: '12px', padding: '4px 10px', borderRadius: '12px',
          background: active ? 'var(--accent-2, var(--accent))' : 'rgba(255,255,255,0.08)',
          color: active ? 'white' : 'var(--muted)',
          border: 'none', cursor: 'pointer',
        },
        onClick: () => { currentSort = s.key; renderControls(); renderGrid(); },
      }, s.label));
    }
  }

  function renderGrid(): void {
    grid.innerHTML = '';

    let filtered = [...deck];
    if (currentFilter === 'curse') {
      filtered = filtered.filter((c) => isCurseLike(getEffectiveDef(c).id));
    } else if (currentFilter !== 'all') {
      filtered = filtered.filter((c) => {
        const def = getEffectiveDef(c);
        return !isCurseLike(def.id) && def.type === currentFilter;
      });
    }

    filtered.sort((a, b) => {
      const da = getEffectiveDef(a);
      const db = getEffectiveDef(b);

      if (currentSort === 'cost') {
        if (da.cost !== db.cost) return da.cost - db.cost;
        return da.name.localeCompare(db.name, 'ko');
      }
      if (currentSort === 'name') {
        return da.name.localeCompare(db.name, 'ko');
      }
      // type sort (default)
      const ca = isCurseLike(da.id) ? 1 : 0;
      const cb = isCurseLike(db.id) ? 1 : 0;
      if (ca !== cb) return ca - cb;
      const order = { attack: 0, skill: 1, power: 2 } as const;
      const oa = order[da.type] ?? 3;
      const ob = order[db.type] ?? 3;
      if (oa !== ob) return oa - ob;
      return da.cost - db.cost;
    });

    if (filtered.length === 0) {
      grid.appendChild(
        el('div', { style: { color: 'var(--muted)', marginTop: '32px' } },
          options.emptyText ?? t('비어있습니다.')),
      );
      return;
    }

    for (const card of filtered) {
      const def = getEffectiveDef(card);
      const curse = isCurseLike(def.id);
      const lvl = card.upgraded ?? 0;
      const upgradeLabel = lvl >= 2 ? t('★★ 이중 강화') : lvl === 1 ? t('★ 강화됨') : null;
      const outline = lvl >= 2 ? '2px solid var(--gold, #f5c542)' : lvl === 1 ? '2px solid var(--good)' : 'none';
      const flavor = cardFlavor(card.defId);
      grid.appendChild(
        el('div',
          {
            class: `card ${def.type} rarity-${def.rarity} ${curse ? 'curse' : ''} ${lvl >= 2 ? 'upgraded upgraded-plus' : lvl === 1 ? 'upgraded' : ''} ${card.shiny ? 'shiny' : ''}`,
            style: { cursor: 'default', outline },
          },
          el('div', { class: 'card-cost' }, def.cost < 0 ? 'X' : String(def.cost)),
          cardName(def.name),
          cardArt(def.id),
          el('div', { class: 'card-desc' }, kwDesc(def.description)),
          ...(flavor ? [el('div', { class: 'card-flavor' }, flavor)] : []),
          el('div', { class: 'card-type' }, upgradeLabel ?? (curse ? t('저주') : typeLabel(def.type))),
          ...shinyBits(card.shiny), ...sealBits(card, { progress: true }),
        ),
      );
    }
  }

  if (deck.length === 0) {
    grid.appendChild(
      el('div', { style: { color: 'var(--muted)', marginTop: '32px' } },
        options.emptyText ?? t('비어있습니다.')),
    );
  } else {
    renderControls();
    renderGrid();
  }

  // Esc to close
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      overlay.remove();
      window.removeEventListener('keydown', onKey);
    }
  };
  window.addEventListener('keydown', onKey);

  document.body.appendChild(overlay);
}

const CURSE_IDS = new Set(['wound', 'decay', 'parasite', 'doubt']);
export function isCurseLike(id: string): boolean {
  return CURSE_IDS.has(id);
}

function typeLabel(type: string): string {
  if (type === 'attack') return t('공격');
  if (type === 'skill') return t('방어');
  return t('효과');
}
