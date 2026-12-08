// 10주차 새 적 (2026-12-08) — 스스로 터지는 고블린, 갈라지는 점액 군주, 버린 더미에만 섞이는 저주.
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun } from '../state';
import { startCombat, endPlayerTurn } from '../combat/combat';
import { dealDamage } from '../combat/effects';
import { getStatus } from '../combat/statuses';
import { POWDER_GOBLIN_BLAST } from './enemies';
import type { CombatState } from '../types';

beforeEach(() => localStorage.clear());

function fight(enemies: string[]): CombatState {
  startNewRun(1, 0, 'swordmaster');
  const s = startCombat(getRun().player, enemies, 1);
  s.player.hp = s.player.maxHp = 999;
  return s;
}
/** 손을 비우고 턴만 넘긴다 */
function pass(s: CombatState, turns = 1): void {
  for (let i = 0; i < turns && s.phase === 'player'; i++) { s.player.block = 0; endPlayerTurn(s); }
}

describe('화약 고블린', () => {
  it('도화선 3·2·1을 예고하고 넷째 턴에 터져 크게 치고 죽는다', () => {
    const s = fight(['powder_goblin', 'jaw_worm']);
    const g = s.enemies[0];
    expect(g.intent.label).toBe('도화선 3');
    pass(s, 3);
    expect(g.intent.kind).toBe('attack');
    expect(g.intent.damage).toBe(POWDER_GOBLIN_BLAST);
    s.enemies[1].hp = 9999;
    const hp = s.player.hp;
    pass(s);
    expect(g.hp).toBe(0);
    expect(hp - s.player.hp).toBeGreaterThanOrEqual(POWDER_GOBLIN_BLAST);
  });
});

describe('점액 군주', () => {
  it('반피가 되면 새끼 둘을 낳는다 (적은 셋까지)', () => {
    const s = fight(['slime_lord']);
    const lord = s.enemies[0];
    dealDamage(s, s.player, lord, lord.hp - Math.floor(lord.maxHp / 2) + lord.block, false);
    expect(s.enemies.map((e) => e.defId)).toEqual(['slime_lord', 'slime_spawn', 'slime_spawn']);
    expect(s.enemies[1].intent.kind).not.toBe('unknown');
  });

  it('상처 2장은 이번 전투의 버린 더미에만 들어가고 덱에는 남지 않는다', () => {
    const s = fight(['slime_lord']);
    s.enemies[0].hp = 9999;
    const deck = getRun().player.deck.length;
    pass(s, 2); // 0턴 13 데미지 → 1턴 7 + 상처 2장
    const wounds = [...s.player.discard, ...s.player.draw, ...s.player.hand].filter((c) => c.defId === 'wound');
    expect(wounds.length).toBe(2);
    expect(getRun().player.deck.length).toBe(deck);
    expect(getRun().player.deck.some((c) => c.defId === 'wound')).toBe(false);
  });
});

describe('늪 마녀·사슬 간수·혈월 사냥꾼', () => {
  it('늪 마녀는 첫 턴에 중독을 건다', () => {
    const s = fight(['bog_witch']);
    pass(s);
    expect(getStatus(s.player.statuses, 'poison')).toBeGreaterThan(0);
  });

  it('사슬 간수는 첫 턴에 쇠약을 건다', () => {
    const s = fight(['chain_jailer']);
    pass(s);
    expect(getStatus(s.player.statuses, 'frail')).toBeGreaterThan(0);
  });

  it('혈월 사냥꾼은 표식 → 연타 → 처형 순서로 예고한다', () => {
    const s = fight(['blood_moon_hunter']);
    const h = s.enemies[0];
    h.hp = 9999;
    const kinds: string[] = [];
    for (let i = 0; i < 3; i++) { kinds.push(h.intent.label ?? ''); pass(s); }
    expect(kinds[0]).toContain('표식');
    expect(kinds[1]).toBe('9×2');
    expect(kinds[2]).toContain('처형');
  });
});
