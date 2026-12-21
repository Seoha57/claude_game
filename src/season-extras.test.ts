// 겨울 축제·도감 이벤트/물약·지난 런 자세히·카드별 기록 (2026-12-22)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun, setScreen, saveRun } from './state';
import { setLang } from './i18n';
import { activeSeason, setSeasonOverride, SEASONS } from './season';
import { eventFor } from './run/rules';
import { EVENT_DEFS } from './content/events';
import { POTION_LIST } from './content/potions';
import { recordEvent, getSeenEvents, getSeenPotions } from './codex';
import { renderCodex, openEventDetail } from './ui/codex-ui';
import { enemySvg, seasonTitleBits } from './ui/season-ui';
import { ENEMY_SVG } from './ui/art-enemies';
import { mergeSnapshots } from './sync/sync';
import { loadStats, recordDeckResult } from './stats';
import { getRunHistory } from './run-history';
import { renderHistory, groupDeck, parseDeckEntry } from './ui/history-ui';
import { renderStats, topCards } from './ui/stats-ui';

const HANGUL = /[가-힣]/;
const kst = (y: number, m: number, d: number, h = 0, min = 0) => Date.UTC(y, m - 1, d, h - 9, min);

beforeEach(() => { localStorage.clear(); setLang('ko'); document.body.innerHTML = ''; setSeasonOverride('off'); });
afterEach(() => { setLang('ko'); setSeasonOverride('off'); });

describe('겨울 축제', () => {
  it('한국 시간 12월 22일 0시부터 1월 1일 끝까지만 켜진다', () => {
    setSeasonOverride(null);
    expect(activeSeason(kst(2026, 12, 21, 23, 59))).toBeNull();
    expect(activeSeason(kst(2026, 12, 22, 0, 0))?.id).toBe('winter');
    expect(activeSeason(kst(2026, 12, 25, 12))?.id).toBe('winter');
    expect(activeSeason(kst(2027, 1, 1, 23, 59))?.id).toBe('winter');
    expect(activeSeason(kst(2027, 1, 2, 0, 0))).toBeNull();
    expect(activeSeason(kst(2027, 7, 1))).toBeNull();
  });

  it('기간에는 런마다 첫 이벤트 칸이 선물 상자이고, 다시 그려도 같고, 다음 칸부터는 평소 이벤트다', () => {
    setSeasonOverride('winter');
    startNewRun(7, 0, 'swordmaster');
    const run = getRun();
    run.currentNodeId = 'ev1' as never;
    expect(eventFor(run).id).toBe('winter_gift');
    expect(eventFor(run).id).toBe('winter_gift');
    run.currentNodeId = 'ev2' as never;
    expect(eventFor(run).id).not.toBe('winter_gift');
    // 고른 뒤 첫 칸 화면을 다시 그려도 같은 이벤트
    run.currentNodeId = 'ev1' as never;
    expect(eventFor(run).id).toBe('winter_gift');
  });

  it('기간이 아니면 선물 상자는 평소 뽑기에 나오지 않는다', () => {
    for (let seed = 1; seed <= 40; seed++) {
      startNewRun(seed, 0, 'fighter');
      const run = getRun();
      for (let n = 0; n < 6; n++) {
        run.currentNodeId = `n${n}` as never;
        expect(eventFor(run).id).not.toBe('winter_gift');
      }
    }
  });

  it('무한 던전에는 없다', () => {
    setSeasonOverride('winter');
    startNewRun(3, 0, 'priest');
    const run = getRun();
    run.endless = { wave: 1 } as never;
    run.currentNodeId = 'ev1' as never;
    expect(eventFor(run).id).not.toBe('winter_gift');
  });

  it('보물 고블린이 산타 모자를 쓰고, 제목 화면에 눈·배지가 뜬다 (기간에만)', () => {
    expect(enemySvg('treasure_goblin')).toBe(ENEMY_SVG.treasure_goblin);
    expect(seasonTitleBits()).toEqual([]);
    setSeasonOverride('winter');
    const hat = enemySvg('treasure_goblin');
    expect(hat.length).toBeGreaterThan(ENEMY_SVG.treasure_goblin.length);
    expect(hat.endsWith('</svg>')).toBe(true);
    expect(enemySvg('jaw_worm')).toBe(ENEMY_SVG.jaw_worm ?? '');
    const bits = seasonTitleBits();
    expect(bits.map((b) => b.className)).toEqual(['season-snow', 'season-badge']);
    setLang('en');
    expect(seasonTitleBits()[1].textContent).not.toMatch(HANGUL);
    expect(seasonTitleBits()[1].textContent).toContain(`${SEASONS[0].to[0]}/${SEASONS[0].to[1]}`);
  });
});

describe('도감 이벤트·물약', () => {
  it('만난 이벤트와 고른 선택지, 가진 물약을 남기고 기기를 합치면 합쳐진다', () => {
    recordEvent('old_altar');
    expect(getSeenEvents()).toEqual({ old_altar: [] });
    recordEvent('old_altar', 1);
    recordEvent('old_altar', 0);
    recordEvent('old_altar', 1);
    expect(getSeenEvents()).toEqual({ old_altar: [0, 1] });
    startNewRun(5, 0, 'gunner');
    getRun().player.potions = ['fire_potion', 'fire_potion', 'block_potion'];
    saveRun();
    expect([...getSeenPotions()].sort()).toEqual(['block_potion', 'fire_potion']);
    const a = JSON.parse(localStorage.getItem('dod_codex')!);
    const b = { ...a, events: { old_altar: [2], bat_cave: [0] }, potions: ['iron_potion'] };
    const m = mergeSnapshots({ store: { dod_codex: a }, updatedAt: 0 }, { store: { dod_codex: b }, updatedAt: 0 }).store.dod_codex as { events: Record<string, number[]>; potions: string[] };
    expect(m.events).toEqual({ old_altar: [0, 1, 2], bat_cave: [0] });
    expect(m.potions.sort()).toEqual(['block_potion', 'fire_potion', 'iron_potion']);
  });

  it('탭이 보이고, 영어로 모든 이벤트 상세·물약을 그려도 한글이 없다', () => {
    for (const e of EVENT_DEFS) for (let i = 0; i < e.choices.length; i++) recordEvent(e.id, i);
    startNewRun(5, 0, 'gunner');
    getRun().player.potions = POTION_LIST.map((p) => p.id);
    saveRun();
    setLang('en');
    const codex = renderCodex();
    document.body.appendChild(codex);
    const tabs = [...codex.querySelectorAll<HTMLButtonElement>('.codex-tab')];
    expect(tabs).toHaveLength(6);
    tabs[4].click();
    expect(codex.querySelectorAll('.codex-event-slot').length).toBeGreaterThan(60);
    expect(codex.querySelector('.codex-event-slot.complete')).not.toBeNull();
    expect(codex.textContent).not.toMatch(HANGUL);
    for (const e of EVENT_DEFS) {
      openEventDetail(e, e.choices.map((_, i) => i));
      const box = document.querySelector('.event-detail')!;
      expect(box.textContent, e.id).not.toMatch(HANGUL);
    }
    codex.querySelectorAll<HTMLButtonElement>('.codex-tab')[5].click();
    expect(codex.querySelectorAll('.codex-potion-slot')).toHaveLength(POTION_LIST.length);
    expect(codex.textContent).not.toMatch(HANGUL);
  });

  it('안 고른 선택지는 ???로 감춘다', () => {
    const ev = EVENT_DEFS.find((e) => e.id === 'old_altar')!;
    openEventDetail(ev, [0]);
    const rows = document.querySelectorAll('.event-choice-row');
    expect(rows).toHaveLength(ev.choices.length);
    expect(rows[0].textContent).toContain(ev.choices[0].label);
    expect(rows[1].textContent).toContain('???');
  });
});

describe('지난 런 자세히·카드별 기록', () => {
  it('런이 끝나면 최종 덱·유물이 기록에 남고, 카드마다 런 수·승리 수를 센다', () => {
    startNewRun(11, 0, 'swordmaster');
    const run = getRun();
    run.player.deck[0].upgraded = 1;
    setScreen('lose');
    const [h] = getRunHistory();
    expect(h.deck).toHaveLength(run.player.deck.length);
    expect(h.deck![0]).toBe(`${run.player.deck[0].defId}+1`);
    expect(h.relics).toEqual(run.player.relics);
    const cards = loadStats().cards!;
    expect(cards[run.player.deck[0].defId]).toEqual([1, 0]);
  });

  it('덱 묶기와 지난 런 창', () => {
    expect(parseDeckEntry('strike+2')).toEqual({ id: 'strike', up: 2 });
    expect(parseDeckEntry('strike')).toEqual({ id: 'strike', up: 0 });
    startNewRun(12, 0, 'fighter');
    const run = getRun();
    const g = groupDeck(run.player.deck.map((c) => c.defId).concat('no_such_card'));
    expect(g.reduce((n, x) => n + x.n, 0)).toBe(run.player.deck.length);
    setScreen('lose');
    setLang('en');
    const page = renderHistory();
    document.body.appendChild(page);
    const entry = page.querySelector<HTMLElement>('.history-entry.openable')!;
    expect(entry).not.toBeNull();
    entry.click();
    const box = document.querySelector('.run-detail')!;
    expect(box.querySelectorAll('.run-detail-card').length).toBe(g.length);
    expect(box.textContent).not.toMatch(HANGUL);
  });

  it('통계 "자주 든 카드"는 시작 카드를 빼고 든 런 수 순', () => {
    recordDeckResult(['strike', 'bash', 'cleave', 'cleave'], true);
    recordDeckResult(['strike', 'cleave'], false);
    expect(loadStats().cards!.cleave).toEqual([2, 1]);
    const top = topCards(loadStats().cards!);
    expect(top.map((r) => r.id)).not.toContain('strike');
    expect(top[0].id).toBe('cleave');
    setLang('en');
    const page = renderStats();
    expect(page.querySelector('.stats-cards')).not.toBeNull();
    expect(page.textContent).not.toMatch(HANGUL);
    // 기기를 합치면 카드마다 런 수가 많은 쪽
    const a = JSON.parse(localStorage.getItem('dod_stats')!);
    const b = { ...a, cards: { cleave: [5, 4], bash: [0, 0] } };
    const m = mergeSnapshots({ store: { dod_stats: a }, updatedAt: 0 }, { store: { dod_stats: b }, updatedAt: 0 }).store.dod_stats as { cards: Record<string, number[]> };
    expect(m.cards.cleave).toEqual([5, 4]);
    expect(m.cards.bash).toEqual([1, 1]);
  });
});
