import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun, starterDeck } from '../state';
import { startCombat, endPlayerTurn, TOWER_SHIELD_BULWARK } from '../combat/combat';
import { applyEffect, playCard } from '../combat/effects';
import { applyStatus, getStatus, getStatusTooltip, BULWARK_MAX } from '../combat/statuses';
import { getEffectiveDef } from './cards';
import { KNIGHT_CARD_DEFS } from './knight-cards';
import { RELIC_DEFS } from './relics';
import { setLang } from '../i18n';
import { tDesc } from '../i18n-desc';
import { tName } from '../i18n';
import type { CombatState, Effect } from '../types';

beforeEach(() => localStorage.clear());
afterEach(() => setLang('ko'));

function fight(enemies = ['jaw_worm']): CombatState {
  startNewRun(1, 0, 'knight');
  return startCombat(getRun().player, enemies, 1);
}
const apply = (s: CombatState, effect: Effect) => applyEffect(s, effect, s.player, s.enemies[0], () => {});
/** 적이 죽지 않게 — 방어도 계산만 보려고 (행동은 빙결로 막는다) */
const idle = (s: CombatState) => { for (const e of s.enemies) e.hp = 9999; };

describe('방패기사 — 견고', () => {
  it('탑 방패로 전투를 시작하면 견고가 붙고, 턴이 넘어가도 방어도 절반이 남는다', () => {
    const s = fight();
    expect(getStatus(s.player.statuses, 'bulwark')).toBe(TOWER_SHIELD_BULWARK);
    idle(s);
    s.player.block = 21;
    // 적이 때리지 않게 행동을 막는다
    for (const e of s.enemies) applyStatus(e, 'freeze', 5);
    endPlayerTurn(s);
    expect(s.player.block).toBe(Math.floor((21 * TOWER_SHIELD_BULWARK) / 100));
  });

  it('견고는 아무리 쌓아도 최대치까지만 남긴다', () => {
    const s = fight();
    idle(s);
    applyStatus(s.player, 'bulwark', 200);
    for (const e of s.enemies) applyStatus(e, 'freeze', 5);
    s.player.block = 100;
    endPlayerTurn(s);
    expect(s.player.block).toBe(BULWARK_MAX);
  });
});

describe('방패기사 — 방어도로 치기', () => {
  it('방어도만큼 데미지 (방어도는 그대로)', () => {
    const s = fight();
    const e = s.enemies[0];
    const hp = e.hp;
    s.player.block = 12;
    apply(s, { kind: 'damage_from_block', percent: 100 });
    expect(hp - e.hp).toBe(12);
    expect(s.player.block).toBe(12);
  });

  it('consume이면 방어도를 모두 잃고 그 배수로 친다', () => {
    const s = fight();
    const e = s.enemies[0];
    e.hp = 999;
    s.player.block = 10;
    apply(s, { kind: 'damage_from_block', percent: 200, consume: true });
    expect(999 - e.hp).toBe(20);
    expect(s.player.block).toBe(0);
  });

  it('힘이 붙는다 (공격이라서)', () => {
    const s = fight();
    const e = s.enemies[0];
    e.hp = 999;
    applyStatus(s.player, 'strength', 3);
    s.player.block = 10;
    apply(s, { kind: 'damage_from_block', percent: 50 });
    expect(999 - e.hp).toBe(8);
  });

  it('방패 강타는 방어도를 먼저 얻고 그만큼 친다', () => {
    const s = fight();
    const e = s.enemies[0];
    e.hp = 999;
    s.player.block = 5;
    const bash = { uid: 'x', defId: 'k_shield_bash' };
    s.player.hand.push(bash);
    playCard(s, bash, e, () => {});
    expect(s.player.block).toBe(8);
    expect(999 - e.hp).toBe(8);
  });

  it('참호는 방어도를 두 배로', () => {
    const s = fight();
    s.player.block = 7;
    apply(s, { kind: 'block_multiply', factor: 2 });
    expect(s.player.block).toBe(14);
  });

  it('방패 광휘는 턴 끝에 방어도의 N%로 모든 적을 친다', () => {
    const s = fight(['jaw_worm', 'cultist']);
    for (const e of s.enemies) { e.hp = 999; applyStatus(e, 'freeze', 5); }
    applyStatus(s.player, 'radiant_shield', 30);
    s.player.block = 20;
    endPlayerTurn(s);
    for (const e of s.enemies) expect(999 - e.hp).toBe(6);
  });

  it('반격 태세는 방어도 카드를 낼 때마다 무작위 적을 친다', () => {
    const s = fight();
    const e = s.enemies[0];
    e.hp = 999;
    applyStatus(s.player, 'counter_stance', 4);
    const guard = { uid: 'g', defId: 'k_guard' };
    s.player.hand.push(guard);
    playCard(s, guard, null, () => {});
    expect(999 - e.hp).toBe(4);
  });

  it('앙갚음은 방어도가 15 이상일 때만 더 친다', () => {
    const s = fight();
    const e = s.enemies[0];
    e.hp = 999;
    const blow = { uid: 'v', defId: 'k_vengeful_blow' };
    s.player.hand.push(blow);
    s.player.block = 15;
    playCard(s, blow, e, () => {});
    expect(999 - e.hp).toBe(16);
  });
});

describe('방패기사 — 카드 정의', () => {
  it('시작 덱 10장, 카드 38장(스타터 3·커먼 12·언커먼 15·레어 8 — 11주차에 둘)', () => {
    expect(starterDeck('knight')).toHaveLength(10);
    const by = (r: string) => Object.values(KNIGHT_CARD_DEFS).filter((c) => c.rarity === r).length;
    expect([by('starter'), by('common'), by('uncommon'), by('rare')]).toEqual([3, 12, 15, 8]);
  });

  it('두 번 강화(++)하면 설명의 숫자와 효과가 같이 오른다 — 조건부 데미지·반격 태세까지', () => {
    const lance = getEffectiveDef({ uid: 'a', defId: 'k_lance_charge', upgraded: 2 });
    expect(lance.description).toBe('24 데미지. 방어도가 15 이상이면 에너지 +1.');
    expect(lance.effects).toEqual([
      { kind: 'damage', amount: 24 },
      { kind: 'conditional', condition: { kind: 'block_at_least', n: 15 }, then: [{ kind: 'energy', amount: 1 }] },
    ]);
    const counter = getEffectiveDef({ uid: 'b', defId: 'k_counter_stance', upgraded: 2 });
    expect(counter.description).toContain('9 데미지');
    expect(counter.effects[0]).toEqual({ kind: 'apply_self', status: 'counter_stance', amount: 9 });
    const wall = getEffectiveDef({ uid: 'c', defId: 'k_bulwark', upgraded: 2 });
    // 견고는 %라 그대로, 탑 방패와 합치면 이미 상한이라 ++는 방어도를 얹는다
    expect(wall.description).toBe('견고 +25. 방어도 +6.');
    expect(wall.effects).toEqual([{ kind: 'apply_self', status: 'bulwark', amount: 25 }, { kind: 'block', amount: 6 }]);
  });

  it('영어 모드에서 카드(강화 셋 다)·유물·상태 설명에 한글이 없다', () => {
    setLang('en');
    const hangul = /[가-힣]/;
    for (const id of Object.keys(KNIGHT_CARD_DEFS)) {
      for (const upgraded of [0, 1, 2]) {
        const d = getEffectiveDef({ uid: id, defId: id, upgraded });
        expect(d.name, id).not.toMatch(hangul);
        expect(d.description, `${id}+${upgraded}: ${d.description}`).not.toMatch(hangul);
      }
    }
    for (const id of ['knight_crest', 'tower_shield']) {
      expect(tName(RELIC_DEFS[id].name)).not.toMatch(hangul);
      expect(tDesc(RELIC_DEFS[id].description)).not.toMatch(hangul);
    }
    for (const k of ['bulwark', 'radiant_shield', 'counter_stance'] as const) {
      expect(getStatusTooltip(k, 50)).not.toMatch(hangul);
    }
  });
});
