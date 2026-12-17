// 지도 특수 칸 (2026-12-18): 강한 엘리트·잠긴 상자
import { describe, it, expect, beforeEach } from 'vitest';
import { generateMap } from './map';
import { makeRng as makeSeedRng } from '../rng';
import { startNewRun, getRun } from '../state';
import { startCombat } from '../combat/combat';
import { getStatus } from '../combat/statuses';
import { applyNodeMods, rollReward, openVault, vaultCost, MAP_NODE_TUNING } from '../run/rules';

beforeEach(() => localStorage.clear());

describe('지도 특수 칸', () => {
  it('챕터 1~3에 강한 엘리트(4층부터)·잠긴 상자(2층부터)가 많아야 하나씩, 4챕터엔 없다', () => {
    let strong = 0, vault = 0;
    for (let seed = 1; seed <= 200; seed++) for (const ch of [1, 2, 3]) {
      const map = generateMap(makeSeedRng(seed), ch);
      const s = map.filter((n) => n.mod === 'strong');
      const v = map.filter((n) => n.mod === 'vault');
      expect(s.length).toBeLessThanOrEqual(1);
      expect(v.length).toBeLessThanOrEqual(1);
      for (const n of s) { expect(n.kind).toBe('elite'); expect(n.y).toBeGreaterThanOrEqual(4); }
      for (const n of v) { expect(n.kind).toBe('reward'); expect(n.y).toBeGreaterThanOrEqual(2); }
      strong += s.length; vault += v.length;
    }
    // 대부분의 지도에 하나씩은 있다
    expect(strong / 600).toBeGreaterThan(0.7);
    expect(vault / 600).toBeGreaterThan(0.5);
    for (let seed = 1; seed <= 50; seed++) expect(generateMap(makeSeedRng(seed), 4).some((n) => n.mod)).toBe(false);
  });

  it('특수 칸 표시는 지도를 다 만든 뒤에 정한다 — 칸 배치·종류는 전과 같다', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const map = generateMap(makeSeedRng(seed), 2).map(({ mod: _m, ...rest }) => rest);
      // 같은 시드로 두 번 만들면 같다 (표시 포함)
      expect(generateMap(makeSeedRng(seed), 2).map(({ mod: _m, ...rest }) => rest)).toEqual(map);
    }
  });

  it('강한 엘리트: 적 HP ×배수·힘 +N, 보상에 다른 유물 하나 더와 골드', () => {
    startNewRun(5, 0, 'swordmaster');
    const run = getRun();
    const node = { id: 'x', kind: 'elite' as const, x: 0, y: 5, next: [], visited: true, mod: 'strong' as const };
    const base = startCombat(run.player, ['gremlin_nob'], 1);
    const cs = startCombat(run.player, ['gremlin_nob'], 1);
    applyNodeMods(node, cs);
    expect(cs.enemies[0].maxHp).toBe(Math.round(base.enemies[0].maxHp * MAP_NODE_TUNING.strongHpMult));
    expect(getStatus(cs.enemies[0].statuses, 'strength') - getStatus(base.enemies[0].statuses, 'strength')).toBe(MAP_NODE_TUNING.strongStr);
    // 보통 엘리트는 그대로
    const plain = startCombat(run.player, ['gremlin_nob'], 1);
    applyNodeMods({ ...node, mod: undefined }, plain);
    expect(plain.enemies[0].maxHp).toBe(base.enemies[0].maxHp);

    const normal = rollReward(run, true, false);
    const strong = rollReward(run, true, true);
    expect(normal.relicId2 ?? null).toBeNull();
    expect(strong.relicId).toBe(normal.relicId);
    expect(strong.relicId2).toBeTruthy();
    expect(strong.relicId2).not.toBe(strong.relicId);
    expect(strong.gold).toBe(normal.gold + MAP_NODE_TUNING.strongGold);
  });

  it('잠긴 상자: HP를 내고 유물을 받는다, HP가 값 이하면 못 연다', () => {
    startNewRun(7, 0, 'priest');
    const run = getRun();
    const cost = vaultCost(run);
    expect(cost).toBe(Math.ceil(run.player.maxHp * MAP_NODE_TUNING.vaultHpCost));
    const hp = run.player.hp;
    const relics = run.player.relics.length;
    const id = openVault(run);
    expect(id).toBeTruthy();
    expect(run.player.hp).toBe(hp - cost);
    expect(run.player.relics.length).toBe(relics + 1);
    run.player.hp = cost;
    expect(openVault(run)).toBeNull();
    expect(run.player.hp).toBe(cost);
  });
});
