// 보물 고블린 (2026-12-21)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun } from '../state';
import { startCombat, endPlayerTurn } from '../combat/combat';
import { dealDamage } from '../combat/effects';
import { encounterFor, goblinLoot, applyNodeMods, MAP_GOBLIN } from '../run/rules';
import { TREASURE_GOBLIN } from './enemies';
import type { MapNode } from '../types';

beforeEach(() => localStorage.clear());
afterEach(() => { MAP_GOBLIN.on = true; TREASURE_GOBLIN.potion = false; });

const node = (kind: MapNode['kind'], x: number, y: number): MapNode => ({ id: `n_${y}_${x}`, kind, x, y, next: [], visited: false });

describe('보물 고블린', () => {
  it('일반 전투에만, 적이 둘 이하일 때 드물게 끼어든다. 고블린이 없는 전투의 적 조합은 예전과 같다', () => {
    let fights = 0, gob = 0;
    for (let s = 1; s <= 80; s++) {
      startNewRun(s, 0, 'swordmaster');
      const run = getRun();
      for (const ch of [1, 2, 3]) {
        run.chapter = ch;
        for (let y = 2; y < 12; y++) {
          const n = node('combat', s % 7, y);
          const enc = encounterFor(run, n);
          MAP_GOBLIN.on = false;
          const plain = encounterFor(run, n);
          MAP_GOBLIN.on = true;
          fights++;
          if (enc.includes('treasure_goblin')) {
            gob++;
            expect(enc.slice(0, -1)).toEqual(plain);
            expect(plain.length).toBeLessThanOrEqual(2);
          } else expect(enc).toEqual(plain);
          for (const k of ['elite', 'boss'] as const) expect(encounterFor(run, node(k, s % 7, y))).not.toContain('treasure_goblin');
        }
      }
    }
    expect(gob / fights).toBeGreaterThan(TREASURE_GOBLIN.chance * 0.5);
    expect(gob / fights).toBeLessThan(TREASURE_GOBLIN.chance * 1.5);
  });

  it('치지 않고 세 번째 적 턴에 달아난다 — 처치가 아니고 자루도 없다', () => {
    startNewRun(3, 0, 'swordmaster');
    const run = getRun();
    const p = run.player; p.hp = 999; p.maxHp = 999;
    const cs = startCombat(p, ['treasure_goblin'], 1);
    const g = cs.enemies[0];
    for (let i = 0; i < TREASURE_GOBLIN.fleeTurn; i++) {
      expect(g.intent.kind).toBe('block');
      cs.player.hand = [];
      endPlayerTurn(cs);
      expect(g.hp).toBeGreaterThan(0);
    }
    expect(g.intent.kind).toBe('flee');
    expect(cs.player.hp).toBe(999);
    endPlayerTurn(cs);
    expect(g.fled).toBe(true);
    expect(cs.phase).toBe('won');
    const gold = run.player.gold;
    expect(goblinLoot(run, cs)).toBeNull();
    expect(run.player.gold).toBe(gold);
  });

  it('잡으면 골드와 (칸이 있으면) 물약, 챕터가 깊으면 HP가 늘고 골드도 는다', () => {
    startNewRun(4, 0, 'swordmaster');
    const run = getRun();
    run.chapter = 2;
    run.player.potions = [];
    const cs = startCombat(run.player, ['jaw_worm', 'treasure_goblin'], 1);
    const before = cs.enemies[1].maxHp;
    applyNodeMods(node('combat', 0, 5), cs, 2);
    expect(cs.enemies[1].maxHp).toBe(before + TREASURE_GOBLIN.hpPerCh);
    dealDamage(cs, cs.player, cs.enemies[1], 999, false);
    const gold = run.player.gold;
    const loot = goblinLoot(run, cs)!;
    expect(loot.gold).toBe(TREASURE_GOBLIN.gold + TREASURE_GOBLIN.goldPerCh * 2);
    expect(run.player.gold).toBe(gold + loot.gold);
    expect(loot.potion).toBeNull(); // 물약은 꺼 두었다 (승률)
    // 켜면 칸이 빈 만큼 물약도
    TREASURE_GOBLIN.potion = true;
    const cs2 = startCombat(run.player, ['treasure_goblin'], 3);
    dealDamage(cs2, cs2.player, cs2.enemies[0], 999, false);
    const loot2 = goblinLoot(run, cs2)!;
    expect(loot2.potion).toBeTruthy();
    expect(run.player.potions).toEqual([loot2.potion]);
  });
});
