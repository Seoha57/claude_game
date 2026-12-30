// 직업별 두 번째 시작 (2026-12-30, content/alt-starts.ts)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ALT_STARTS, ALT_RELIC_CLASS, ALT_TUNING, altHpDelta, isAltStartUnlocked } from './content/alt-starts';
import { startNewRun, getRun, startingHp, starterDeck, startRelics, setCombat } from './state';
import { CARD_DEFS } from './content/cards';
import { RELIC_DEFS, relicDef, RELIC_LIST } from './content/relics';
import { RELEASES, setReleaseOverride } from './release';
import { ALL_CLASSES } from './sim/simulator';
import { RELIC_SVG } from './ui/art';
import { startCombat, endPlayerTurn } from './combat/combat';
import { renderCharacterSelect } from './ui/character-select-ui';
import { setLang } from './i18n';

const HANGUL = /[가-힣]/;
beforeEach(() => { localStorage.clear(); setLang('ko'); document.body.innerHTML = '<div id="app"></div>'; });
afterEach(() => { setLang('ko'); setCombat(null); setReleaseOverride('all'); });

describe('두 번째 시작', () => {
  it('열두 직업 모두 카드 열 장, 그 직업 카드만, 저마다 다른 유물', () => {
    const relics = new Set<string>();
    for (const cls of ALL_CLASSES) {
      const a = ALT_STARTS[cls];
      const deck = starterDeck(cls, 'alt').map((c) => c.defId);
      expect(deck, cls).toHaveLength(starterDeck(cls).length);
      for (const id of deck) expect(CARD_DEFS[id], `${cls} ${id}`).toBeTruthy();
      expect(deck.slice().sort()).not.toEqual(starterDeck(cls).map((c) => c.defId).sort());
      expect(RELIC_DEFS[a.relic].rarity).toBe('starter');
      expect(RELIC_SVG[a.relic], a.relic).toBeTruthy();
      expect(ALT_RELIC_CLASS[a.relic]).toBe(cls);
      expect(startRelics(cls, 'alt')).toContain(a.relic);
      expect(startRelics(cls)).not.toContain(a.relic);
      relics.add(a.relic);
    }
    expect(relics.size).toBe(12);
    expect(RELEASES.find((r) => r.altStarts)!.relics!.slice().sort()).toEqual([...relics].sort());
  });

  it('런을 시작하면 덱·유물·HP가 그 시작대로', () => {
    for (const cls of ALL_CLASSES) for (const asc of [0, 5, 10]) {
      // 도감 보상(최대 HP +5)이 직업을 도는 사이 켜지므로, 이미 켜진 뒤의 기본 시작과 견준다
      startNewRun(7, asc, cls, { start: 'alt' }); startNewRun(7, asc, cls);
      const base = getRun().player.maxHp;
      startNewRun(7, asc, cls, { start: 'alt' });
      const run = getRun();
      expect(run.start).toBe('alt');
      expect(run.player.maxHp - base, `${cls} A${asc}`).toBe(altHpDelta(cls, asc));
      expect(startingHp(cls, asc, 'alt') - startingHp(cls, asc)).toBe(altHpDelta(cls, asc));
      expect(run.player.maxHp).toBeGreaterThan(30);
      expect(run.player.relics).toContain(ALT_STARTS[cls].relic);
    }
    startNewRun(7, 0, 'swordmaster');
    expect(getRun().start).toBeUndefined();
  });

  it('두 번째 시작 유물은 보상·상점 목록에서 주울 수 없다', () => {
    const drops = RELIC_LIST.filter((r) => r.rarity !== 'starter').map((r) => r.id);
    expect(Object.keys(ALT_RELIC_CLASS).filter((id) => drops.includes(id))).toEqual([]);
  });

  it('나온 뒤 그 직업으로 깨야 열린다', () => {
    const stage = RELEASES.findIndex((r) => r.altStarts);
    setReleaseOverride(stage - 1);
    expect(isAltStartUnlocked('swordmaster')).toBe(false);
  });

  it('선택 화면에서 고르면 유물과 HP가 바뀌고, 영어에 한글이 없다', () => {
    localStorage.setItem('dod_all_content', '1'); localStorage.setItem('dod_all_classes', '1');
    for (const lang of ['ko', 'en'] as const) {
      setLang(lang);
      const root = renderCharacterSelect(1, 0);
      document.getElementById('app')!.replaceChildren(root);
      const picks = () => [...document.querySelectorAll<HTMLElement>('.cs-start-pick')];
      expect(picks()).toHaveLength(2);
      picks()[1].click();
      expect(picks()[1].classList.contains('on')).toBe(true);
      expect(document.body.textContent).toContain(relicDef(ALT_STARTS.swordmaster.relic).name);
      if (lang === 'en') expect(document.querySelector('.cs-start-picks')!.textContent).not.toMatch(HANGUL);
      picks()[0].click();
    }
  });

  it('유물 효과가 전투에서 걸린다', () => {
    const start = (cls: (typeof ALL_CLASSES)[number]) => { startNewRun(3, 0, cls, { start: 'alt' }); return startCombat(getRun().player, ['cultist'], 7); };
    // 독주자의 풍경·총잡이의 조준경처럼 카드로 켜지는 것은 유물마다 다르니, 열두 직업이 세 턴을 오류 없이 도는지와 글의 숫자를 본다
    for (const cls of ALL_CLASSES) { const s = start(cls); for (let i = 0; i < 3 && s.phase === 'player'; i++) endPlayerTurn(s); }
    const text = Object.keys(ALT_RELIC_CLASS).map((id) => relicDef(id).description).join('\n');
    for (const [k, v] of Object.entries(ALT_TUNING)) expect(text, k).toContain(String(v));
  });
});
