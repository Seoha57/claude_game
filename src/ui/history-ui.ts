import { SEAL_DEFS, type SealId } from '../content/seals';
import { el } from './dom';
import { setScreen } from '../state';
import { getRunHistory, clearRunHistory } from '../run-history';
import type { RunHistoryEntry } from '../run-history';
import type { CharacterClass } from '../types';
import { CHARACTER_SVG, artEl, ic } from './art';
import { t, tNames } from '../i18n';
import { CARD_DEFS, cardDef } from '../content/cards';
import { RELIC_DEFS, relicDef } from '../content/relics';
import { RELIC_SVG } from './art-relics';
import { RARITY_COLOR } from './rarity';

const CHAR_INFO: Record<CharacterClass, { name: string }> = {
  swordmaster: { name: '검사' },
  gunner:      { name: '총잡이' },
  fighter:     { name: '격투가' },
  magician:    { name: '마법사' },
  priest:      { name: '성직자' },
  thief:       { name: '도적' },
  summoner:    { name: '정령술사' },
  engineer:    { name: '공학자' },
  gambler:     { name: '갬블러' },
  blood_mage:  { name: '혈술사' },
  knight:      { name: '방패기사' },
  bard:        { name: '음유시인' },
};

export function renderHistory(): HTMLElement {
  const wrapper = el('div', { class: 'rest-screen' });

  const rebuild = () => {
    wrapper.innerHTML = '';
    append();
  };

  const append = () => {
    wrapper.appendChild(el('h2', { style: { color: 'var(--accent)' } }, `📜 ${t('런 기록')}`));

    const entries = getRunHistory();
    if (entries.length === 0) {
      wrapper.appendChild(
        el('div', { style: { color: 'var(--muted)', marginTop: '20px' } }, t('아직 기록된 런이 없습니다.')),
      );
    } else {
      // 간단 요약 (승률)
      const wins = entries.filter((e) => e.outcome === 'won' || e.outcome === 'true_won').length;
      const trueWins = entries.filter((e) => e.outcome === 'true_won').length;
      wrapper.appendChild(
        el(
          'div',
          { style: { color: 'var(--muted)', fontSize: '12px', marginBottom: '12px' } },
          `${t('최근')} ${entries.length}${t('판')} · ${wins}${t('승')} ${entries.length - wins}${t('패')}${trueWins > 0 ? ` · ${t('진엔딩')} ${trueWins}${t('회')}` : ''}`,
        ),
      );

      const list = el('div', { style: { width: '92%', maxWidth: '540px', display: 'flex', flexDirection: 'column', gap: '6px' } });
      for (const e of entries) list.appendChild(renderEntry(e));
      wrapper.appendChild(list);
    }

    const footer = el('div', { style: { display: 'flex', gap: '10px', marginTop: '24px' } });
    footer.appendChild(
      el('button', {
        style: { background: 'transparent', color: 'var(--muted)', border: '1px solid var(--border)' },
        onClick: () => setScreen('title'),
      }, t('← 제목으로')),
    );
    if (entries.length > 0) {
      footer.appendChild(
        el('button', {
          style: { background: 'transparent', color: 'var(--bad)', border: '1px solid var(--bad)' },
          onClick: () => {
            if (confirm(t('런 기록을 모두 삭제합니다. 계속할까요?'))) {
              clearRunHistory();
              rebuild();
            }
          },
        }, t('기록 삭제')),
      );
    }
    wrapper.appendChild(footer);
  };

  append();
  return wrapper;
}

function renderEntry(e: RunHistoryEntry): HTMLElement {
  const info = CHAR_INFO[e.characterClass] ?? { name: e.characterClass, emoji: '?' };
  const isWin = e.outcome === 'won' || e.outcome === 'true_won';
  const outcomeIcon = e.outcome === 'true_won' ? ic('trophy') : e.outcome === 'won' ? '✓' : '✗';
  const outcomeColor = isWin ? 'var(--good)' : 'var(--bad)';
  const borderColor = e.outcome === 'true_won' ? 'var(--accent)' : isWin ? 'rgba(80,180,80,0.4)' : 'rgba(180,80,80,0.35)';

  const locText = e.outcome === 'true_won' ? t('챕터 4 클리어')
    : e.outcome === 'won' ? t('챕터 3 보스 클리어')
    : `${t('챕터')} ${e.chapter} · ${e.floor}${t('층')}`;

  const main = el(
    'div',
    { style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } },
    artEl(CHARACTER_SVG[e.characterClass], 22),
    el('span', { style: { fontWeight: 'bold', minWidth: '54px' } }, t(info.name)),
    (() => { const s = el('span', { style: { color: outcomeColor, fontWeight: 'bold' } }); s.innerHTML = outcomeIcon; return s; })(),
    el('span', { style: { color: 'var(--fg)', fontSize: '13px' } }, locText),
    e.ascension > 0 ? el('span', { style: { color: 'var(--accent)', fontSize: '12px' } }, `A${e.ascension}`) : el('span'),
    e.daily ? (() => { const s = el('span', { style: { color: 'var(--accent)', fontSize: '11px' } }); s.innerHTML = ic('daily'); return s; })() : el('span'),
  );

  const sub = el(
    'div',
    { style: { color: 'var(--muted)', fontSize: '11px', marginTop: '3px', display: 'flex', gap: '10px', flexWrap: 'wrap' } },
    el('span', {}, formatTime(e.timestamp)),
    (() => { const s = el('span', {}); s.innerHTML = `${ic('card')} ${e.deckSize}${t('장')}`; return s; })(),
    (() => { const s = el('span', {}); s.innerHTML = `${ic('gold')} ${e.gold}`; return s; })(),
    ...(e.killerName ? [(() => { const s = el('span', { style: { color: 'var(--bad)' } }); s.innerHTML = `${ic('poison')} ${tNames(e.killerName!)}`; return s; })()] : []),
  );

  // 덱·유물을 남긴 런(2026-12-22부터)은 눌러서 자세히 본다
  const canOpen = !!e.deck?.length;
  if (canOpen) sub.appendChild(el('span', { class: 'history-open-hint' }, `${t('덱 보기')} ›`));
  return el(
    'div',
    {
      class: `history-entry ${canOpen ? 'openable' : ''}`,
      style: {
        padding: '8px 12px',
        border: `1px solid ${borderColor}`,
        borderRadius: '8px',
        background: 'rgba(0,0,0,0.18)',
      },
      ...(canOpen ? {
        role: 'button', tabindex: '0',
        onClick: () => openRunDetail(e),
        onKeydown: (ev: KeyboardEvent) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openRunDetail(e); } },
      } : {}),
    },
    main,
    sub,
  );
}

/** "카드id+2" → 카드 id와 강화 단계 */
export function parseDeckEntry(raw: string): { id: string; up: number; seal?: SealId } {
  const [s, seal] = raw.split('@') as [string, SealId | undefined];
  const m = /^(.*)\+(\d+)$/.exec(s);
  const base = m ? { id: m[1], up: Number(m[2]) } : { id: s, up: 0 };
  return seal && SEAL_DEFS[seal] ? { ...base, seal } : base;
}

/** 같은 카드·같은 강화끼리 묶어 장수를 센다 — 희귀도 높은 것부터 */
export function groupDeck(deck: string[]): { id: string; up: number; n: number; seal?: SealId }[] {
  const map = new Map<string, { id: string; up: number; n: number; seal?: SealId }>();
  for (const raw of deck) {
    const { id, up, seal } = parseDeckEntry(raw);
    if (!CARD_DEFS[id]) continue;
    const k = `${id}+${up}@${seal ?? ''}`;
    const g = map.get(k);
    if (g) g.n++; else map.set(k, { id, up, n: 1, ...(seal ? { seal } : {}) });
  }
  const order: Record<string, number> = { boss: 0, rare: 1, elite: 2, uncommon: 3, common: 4, starter: 5 };
  return [...map.values()].sort((a, b) =>
    (order[CARD_DEFS[a.id].rarity] ?? 9) - (order[CARD_DEFS[b.id].rarity] ?? 9) || b.up - a.up || a.id.localeCompare(b.id));
}

/** 지난 런 자세히 — 최종 덱(묶어서)·유물 */
function openRunDetail(e: RunHistoryEntry): void {
  document.querySelector('.enemy-detail-overlay')?.remove();
  const close = () => { overlay.remove(); window.removeEventListener('keydown', onKey); };
  const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close(); };
  const overlay = el('div', {
    class: 'enemy-detail-overlay',
    onClick: (ev: MouseEvent) => { if (ev.target === overlay) close(); },
  });
  const info = CHAR_INFO[e.characterClass] ?? { name: e.characterClass };
  const deck = el('div', { class: 'run-detail-deck' });
  for (const g of groupDeck(e.deck ?? [])) {
    const def = cardDef(g.id);
    deck.appendChild(el('span', {
      class: `run-detail-card type-${def.type}`,
      style: { borderColor: RARITY_COLOR[def.rarity] ?? 'var(--border)' },
      ...(g.seal ? { 'data-tooltip': `${SEAL_DEFS[g.seal].name} — ${SEAL_DEFS[g.seal].line}` } : {}),
    }, `${g.seal ? `${SEAL_DEFS[g.seal].icon} ` : ''}${def.name}${g.up > 0 ? '+'.repeat(g.up) : ''}`, ...(g.n > 1 ? [el('b', {}, ` ×${g.n}`)] : [])));
  }
  const relics = el('div', { class: 'run-detail-relics' });
  for (const id of e.relics ?? []) {
    if (!RELIC_DEFS[id]) continue;
    const icon = el('span', { class: 'run-detail-relic-icon' });
    icon.innerHTML = RELIC_SVG[id] ?? '';
    relics.appendChild(el('span', { class: 'run-detail-relic', title: relicDef(id).description }, icon, relicDef(id).name));
  }
  const isWin = e.outcome === 'won' || e.outcome === 'true_won';
  const box = el('div', { class: 'enemy-detail run-detail' },
    el('button', { class: 'enemy-detail-close', 'aria-label': t('닫기'), onClick: close }, '✕'),
    el('div', { class: 'run-detail-head' },
      artEl(CHARACTER_SVG[e.characterClass], 40),
      el('div', {},
        el('div', { class: 'enemy-detail-name' }, t(info.name)),
        el('div', { class: 'enemy-detail-meta', style: { color: isWin ? 'var(--good)' : 'var(--bad)' } },
          [e.outcome === 'true_won' ? t('진엔딩') : isWin ? t('승리') : `${t('챕터')} ${e.chapter} · ${e.floor}${t('층')}`,
           e.ascension > 0 ? `A${e.ascension}` : '', formatTime(e.timestamp)].filter(Boolean).join(' · ')),
      ),
    ),
    el('div', { class: 'enemy-detail-sub' }, `${t('최종 덱')} ${e.deck?.length ?? 0}${t('장')}`),
    deck,
    ...(e.relics?.length ? [el('div', { class: 'enemy-detail-sub' }, `${t('유물')} ${e.relics.length}`), relics] : []),
  );
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  window.addEventListener('keydown', onKey);
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const yesterday = new Date(now.getTime() - 86400000).toDateString() === d.toDateString();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (sameDay) return `${t('오늘')} ${hm}`;
  if (yesterday) return `${t('어제')} ${hm}`;
  return `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}
