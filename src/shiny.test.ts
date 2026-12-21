// 반짝이 카드 (2026-12-21)
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, makeCard, setCombat, setScreen } from './state';
import { rollShinySlots, SHINY_CHANCE } from './shiny';
import { recordShiny, getShinyCards } from './codex';
import { startCombat } from './combat/combat';
import { renderCombat } from './ui/combat-ui';
import { cardFace } from './ui/card-face';

beforeEach(() => localStorage.clear());

describe('반짝이 카드', () => {
  it('같은 런·같은 칸·같은 리롤이면 같고, 드물다', () => {
    startNewRun(11, 0, 'swordmaster');
    const run = getRun();
    expect(rollShinySlots(run, 3)).toEqual(rollShinySlots(run, 3));
    let shiny = 0, n = 0;
    for (let s = 1; s <= 400; s++) {
      startNewRun(s, 0, 'swordmaster');
      const r = getRun();
      for (let f = 0; f < 10; f++) { r.floor = f; for (const b of rollShinySlots(r, 3)) { n++; if (b) shiny++; } }
    }
    expect(shiny / n).toBeGreaterThan(SHINY_CHANCE * 0.6);
    expect(shiny / n).toBeLessThan(SHINY_CHANCE * 1.4);
  });

  it('도감 반짝이 모음에 한 번씩 남는다', () => {
    recordShiny('strike');
    recordShiny('strike');
    recordShiny('bash');
    expect([...getShinyCards()].sort()).toEqual(['bash', 'strike']);
  });

  it('손패·카드 앞면에 금박과 ✦가 붙는다', () => {
    startNewRun(5, 0, 'swordmaster');
    const run = getRun();
    const c = makeCard('strike'); c.shiny = true;
    run.player.deck = [c, makeCard('defend')];
    const cs = startCombat(run.player, ['cultist'], 1);
    cs.player.hand = [c, run.player.deck[1]];
    setCombat(cs); setScreen('combat');
    document.body.innerHTML = '<div id="app"></div>';
    const root = renderCombat();
    document.getElementById('app')!.appendChild(root);
    const shinyCards = root.querySelectorAll('.hand .card.shiny, .card.shiny');
    expect(shinyCards.length).toBe(1);
    expect(shinyCards[0].querySelector('.shiny-tag')?.textContent).toBe('✦');
    expect(cardFace(c).classList.contains('shiny')).toBe(true);
    expect(cardFace(makeCard('strike')).classList.contains('shiny')).toBe(false);
  });
});
