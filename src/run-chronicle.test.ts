// 런 기록 (2026-12-18): 층별 덱 변화·가장 많이 낸 카드·가장 아팠던 적
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, setScreen, makeCard, setCombat, getCombatOrNull } from './state';
import { startCombat } from './combat/combat';
import { playCard, dealDamage } from './combat/effects';
import { chronicleSummary } from './run-chronicle';

beforeEach(() => localStorage.clear());

describe('런 기록', () => {
  it('화면이 바뀔 때 덱이 바뀐 것을 그 층에 적는다 (얻음·버림·강화)', () => {
    startNewRun(11, 0, 'swordmaster');
    const run = getRun();
    expect(run.chronicle?.log).toEqual([]);
    run.player.deck.push(makeCard('inflame'));
    setScreen('map');
    run.floor = 3;
    const strike = run.player.deck.find((c) => c.defId === 'strike')!;
    run.player.deck.splice(run.player.deck.indexOf(strike), 1);
    run.player.deck.find((c) => c.defId === 'bash')!.upgraded = 1;
    setScreen('shop');
    setScreen('map'); // 바뀐 게 없으면 줄을 더하지 않는다
    expect(run.chronicle!.log).toEqual([
      { ch: 1, fl: 0, add: ['inflame'] },
      { ch: 1, fl: 3, remove: ['strike'], up: ['bash'] },
    ]);
    const s = chronicleSummary(run);
    expect([s.added, s.removed, s.upgraded]).toEqual([1, 1, 1]);
  });

  it('전투에서 낸 카드와 적이 깎은 HP를 전투를 떠날 때 더한다', () => {
    startNewRun(12, 0, 'swordmaster');
    const run = getRun();
    const cs = startCombat(run.player, ['jaw_worm'], 1);
    setCombat(cs);
    setScreen('combat');
    const e = cs.enemies[0];
    e.hp = 999;
    for (let i = 0; i < 3; i++) {
      const strike = makeCard('strike');
      cs.player.hand.push(strike);
      playCard(cs, strike, e, () => {});
    }
    cs.player.block = 2;
    dealDamage(cs, e, cs.player, 7, false); // 방어도 2 막고 HP 5
    dealDamage(cs, e, cs.player, 4, false);
    setCombat(null);
    expect(getCombatOrNull()).toBeNull();
    const s = chronicleSummary(run);
    expect(s.mostPlayed).toEqual({ id: 'strike', n: 3 });
    expect(s.cruelest).toEqual({ id: 'jaw_worm', n: 9 });
    // 같은 전투를 두 번 더하지 않는다
    setScreen('map');
    expect(chronicleSummary(run).mostPlayed).toEqual({ id: 'strike', n: 3 });
  });

  it('HP보다 큰 피해는 깎인 만큼만 센다', () => {
    startNewRun(13, 0, 'swordmaster');
    const run = getRun();
    const cs = startCombat(run.player, ['jaw_worm'], 1);
    setCombat(cs);
    cs.player.hp = 6;
    cs.player.block = 0;
    dealDamage(cs, cs.enemies[0], cs.player, 50, false);
    setScreen('lose');
    expect(chronicleSummary(run).cruelest?.n).toBe(6);
  });
});
