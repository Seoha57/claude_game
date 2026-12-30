// 적 턴 미리 보기 (2026-12-13 제보: 진보스전 예고와 실제 피해가 달랐다) — 미리 본 값이 실제 적 턴과 같아야 한다
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun } from '../state';
import { startCombat, endPlayerTurn } from './combat';
import { applyStatus, getStatus } from './statuses';
import { previewEnemyTurn } from './preview';
import { ENEMY_DEFS } from '../content/enemies';
import type { CombatState } from '../types';

function fight(boss: string): CombatState {
  startNewRun(1, 0, 'priest');
  const p = getRun().player; p.maxHp = 500; p.hp = 500;
  const s = startCombat(p, [boss], 1);
  s.player.hand = []; s.player.energy = 0;
  return s;
}
/** 실제로 적 턴을 돌려 적에게 잃은 HP(방어도로 막고 남은 것) */
function realLoss(s: CombatState): number {
  const before = s.player.hp;
  endPlayerTurn(s);
  return before - s.player.hp;
}

beforeEach(() => localStorage.clear());

describe('적 턴 미리 보기', () => {
  it('내 취약 1은 적이 친 뒤에 풀린다 — 적 공격은 1.5배, 다음 내 턴엔 없다 (2026-12-13 취약 시점 변경)', () => {
    const s = fight('star_devourer');
    s.enemies[0].intent = { kind: 'attack', damage: 40, hits: 1 };
    s.player.statuses = {};
    applyStatus(s.player, 'vulnerable', 1);
    const str = s.enemies[0].statuses.strength ?? 0;
    const pv = previewEnemyTurn(s);
    expect(pv.total).toBe(Math.floor((40 + str) * 1.5));
    expect(realLoss(s)).toBe(pv.after);
    expect(s.player.statuses.vulnerable ?? 0).toBe(0);
  });

  it('턴 끝에 생기는 방어도(금속화)도 막는 데 센다', () => {
    const s = fight('star_devourer');
    s.enemies[0].intent = { kind: 'attack', damage: 20, hits: 1 };
    s.player.block = 5;
    s.player.statuses = {};
    applyStatus(s.player, 'metallicize', 6);
    const pv = previewEnemyTurn(s);
    expect(pv.block).toBe(11);
    expect(pv.after).toBe(9);
    expect(realLoss(s)).toBe(9);
  });

  it('적 턴 시작 중독으로 보스가 절반을 넘으면 강해진 뒤의 피해로 센다 — 방어도가 예고보다 많아도 뚫리던 것', () => {
    const s = fight('abyss_lord');
    const b = s.enemies[0];
    b.hp = Math.floor(b.maxHp / 2) + 5;
    applyStatus(b, 'poison', 10);
    b.intent = { kind: 'attack', damage: 11, hits: 3 };
    s.player.block = 40;
    const pv = previewEnemyTurn(s);
    expect(pv.byEnemy.get(b)!.phase).toBe(true);
    expect(pv.total).toBeGreaterThan(40); // 지금 상태로 세면 33 — 다 막는 줄 알았다
    expect(realLoss(s)).toBe(pv.after);
    expect(b.phaseTriggered).toBe(true);
  });

  it('성직자 재생 + 신성한 인장의 턴 끝 방어도도 센다', () => {
    const s = fight('star_devourer');
    s.enemies[0].intent = { kind: 'attack', damage: 20, hits: 1 };
    if (!getRun().player.relics.includes('holy_seal')) getRun().player.relics.push('holy_seal');
    s.player.statuses = {};
    applyStatus(s.player, 'regen', 3);
    s.player.block = 10;
    const pv = previewEnemyTurn(s);
    expect(pv.block).toBe(12);
    expect(realLoss(s)).toBe(pv.after); // HP가 가득이라 재생 회복은 0
  });

  it('앞 적이 공격하며 거는 취약은 뒤에 치는 적부터 1.5배로 센다', () => {
    startNewRun(1, 0, 'priest');
    const p = getRun().player; p.maxHp = 500; p.hp = 500;
    const s = startCombat(p, ['wandering_swordsman', 'cultist'], 1);
    s.player.statuses = {}; s.player.block = 0; s.player.hand = []; s.player.energy = 0;
    const [sw, cu] = s.enemies;
    sw.turn = 3; sw.intent = { kind: 'attack', damage: 5, hits: 1, label: '5 + 취약' };
    cu.intent = { kind: 'attack', damage: 10, hits: 1 };
    const pv = previewEnemyTurn(s);
    expect(pv.byEnemy.get(cu)!.hits[0]).toBe(Math.floor((10 + getStatus(cu.statuses, 'strength')) * 1.5));
    expect(realLoss(s)).toBe(pv.after);
  });

  it('미리 보기는 실제 상태를 건드리지 않는다', () => {
    const s = fight('abyss_lord');
    const b = s.enemies[0];
    b.hp = Math.floor(b.maxHp / 2) + 1;
    applyStatus(b, 'poison', 5);
    applyStatus(s.player, 'vulnerable', 2);
    const snap = JSON.stringify({ p: s.player.statuses, b: b.statuses, hp: b.hp, blk: s.player.block });
    previewEnemyTurn(s);
    expect(JSON.stringify({ p: s.player.statuses, b: b.statuses, hp: b.hp, blk: s.player.block })).toBe(snap);
    expect(b.phaseTriggered).toBeFalsy();
  });
});

// 2026-12-30: 아무 덱·유물·적으로 12만 판을 돌려 찾은 어긋남
describe('적 턴 미리 보기 — 다른 적과 얽힐 때', () => {
  function group(ids: string[]): CombatState {
    startNewRun(1, 0, 'priest');
    const p = getRun().player; p.maxHp = 500; p.hp = 500;
    const s = startCombat(p, ids, 1);
    s.player.hand = []; s.player.energy = 0; s.player.statuses = {};
    return s;
  }

  it('퇴마 사냥꾼의 정화 + 데미지도 받을 피해에 세고, 약화를 풀고 친다', () => {
    const s = group(['exorcist_hunter']);
    const e = s.enemies[0];
    e.turn = 1;
    e.intent = ENEMY_DEFS.exorcist_hunter.decideIntent(s, e, 1);
    applyStatus(e, 'weak', 2);
    const pv = previewEnemyTurn(s);
    expect(pv.total).toBe(8);
    expect(realLoss(s)).toBe(8);
  });

  it('앞 적이 모두의 힘을 올리면 뒤 적은 오른 힘으로 센다', () => {
    const s = group(['candle_scribe', 'bone_archer']);
    s.enemies[1].intent = { kind: 'attack', damage: 4, hits: 3 };
    s.enemies[1].statuses = {};
    const pv = previewEnemyTurn(s);
    expect(pv.total).toBe(18);
    expect(realLoss(s)).toBe(pv.after);
  });

  it('방패 광휘로 적이 움직이기 전에 쓰러지면 그 공격은 세지 않는다', () => {
    const s = group(['jaw_worm', 'jaw_worm']);
    for (const e of s.enemies) { e.intent = { kind: 'attack', damage: 10, hits: 1 }; e.block = 0; }
    s.enemies[0].hp = 3;
    s.player.block = 10;
    applyStatus(s.player, 'radiant_shield', 50);
    const pv = previewEnemyTurn(s);
    expect(pv.total).toBe(10);
    expect(realLoss(s)).toBe(pv.after);
  });

  it('점액 군주가 적 턴에 갈라져도 새끼는 다음 턴부터 친다. 미리 보기는 전투의 난수를 쓰지 않는다', () => {
    const s = group(['slime_lord']);
    const e = s.enemies[0];
    e.intent = { kind: 'attack', damage: 13, hits: 1 };
    e.hp = Math.floor(e.maxHp / 2) + 3;
    applyStatus(e, 'poison', 5);
    let used = 0; const rng = s.rng; s.rng = () => { used++; return rng(); };
    const pv = previewEnemyTurn(s);
    expect(used).toBe(0);
    expect(s.enemies).toHaveLength(1);
    expect(realLoss(s)).toBe(pv.after);
    expect(s.enemies).toHaveLength(3);
    // 다음 턴 예고가 떠 있고, 그 턴에는 친다
    const pv2 = previewEnemyTurn(s);
    expect(pv2.byEnemy.get(s.enemies[1])!.hits).toHaveLength(1);
  });
});
