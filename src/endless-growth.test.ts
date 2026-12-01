// 무한 던전 새 성장 길 (2026-12-01): 단련·독술·판금이 실제로 효과를 내는지, 언제 나오는지.
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, enterEndless, ENDLESS_ENTRY_HP } from './state';
import { startCombat } from './combat/combat';
import { applyEffect } from './combat/effects';
import {
  applyEndlessReward, applyEndlessScaling, endlessRewardChoices, temperableCards, defaultTemperTarget,
  ENDLESS_TEMPER, ENDLESS_PLATING,
} from './run/rules';
import { getEffectiveDef } from './content/cards';
import type { Effect } from './types';

function endlessRun() {
  startNewRun(4242, 0, 'thief');
  const run = getRun();
  run.endless = { wave: 5, score: 0 };
  return run;
}
const noLog = () => {};
const dmgOf = (c: Parameters<typeof getEffectiveDef>[0]) =>
  getEffectiveDef(c).effects.find((e): e is Extract<Effect, { kind: 'damage' }> => e.kind === 'damage')?.amount ?? 0;

describe('무한 던전 새 성장 길', () => {
  beforeEach(() => localStorage.clear());

  it('단련: 고른 공격 카드에 영구 데미지가 붙고, 설명에도 보인다', () => {
    const run = endlessRun();
    const target = temperableCards(run)[0];
    const before = dmgOf(target);
    const r = applyEndlessReward(run, 'temper', target.uid);
    expect(r.cardUid).toBe(target.uid);
    expect(dmgOf(target)).toBe(before + ENDLESS_TEMPER);
    applyEndlessReward(run, 'temper', target.uid);
    expect(dmgOf(target)).toBe(before + ENDLESS_TEMPER * 2);
    expect(getEffectiveDef(target).description).toContain(`+${ENDLESS_TEMPER * 2}`);
  });

  it('단련: 고르지 않으면(봇·자동) 데미지가 가장 큰 공격 카드', () => {
    const run = endlessRun();
    const auto = defaultTemperTarget(run)!;
    expect(temperableCards(run).every((c) => dmgOf(c) <= dmgOf(auto) || getEffectiveDef(c).exhaust)).toBe(true);
  });

  it('독술: 플레이어 카드가 거는 중독·화상에만 더한다', () => {
    const run = endlessRun();
    applyEndlessReward(run, 'venom');
    applyEndlessReward(run, 'venom');
    const cs = startCombat(run.player, ['jaw_worm'], 1);
    applyEndlessScaling(run, cs, 6);
    const enemy = cs.enemies[0];
    applyEffect(cs, { kind: 'apply_enemy', status: 'poison', amount: 3 } as Effect, cs.player, enemy, noLog);
    expect(enemy.statuses.poison).toBe(5);
    applyEffect(cs, { kind: 'apply_enemy', status: 'weak', amount: 1 } as Effect, cs.player, enemy, noLog);
    expect(enemy.statuses.weak).toBe(1); // 다른 상태는 그대로
    // 적이 거는 건 그대로
    applyEffect(cs, { kind: 'apply_enemy', status: 'burn', amount: 2 } as Effect, enemy, enemy, noLog);
    expect(enemy.statuses.burn).toBe(2);
  });

  it('판금: 무한 던전 전투를 시작할 때 금속화가 붙는다', () => {
    const run = endlessRun();
    applyEndlessReward(run, 'plating');
    const cs = startCombat(run.player, ['jaw_worm'], 1);
    applyEndlessScaling(run, cs, 6);
    expect(cs.player.statuses.metallicize).toBe(ENDLESS_PLATING);
  });

  it('독술은 덱에 중독·화상 카드가 있을 때만, 단련은 공격 카드가 있을 때만 나온다', () => {
    const run = endlessRun();
    const seen = new Set<string>();
    for (let w = 5; w <= 400; w += 5) { run.endless!.wave = w; for (const id of endlessRewardChoices(run)) seen.add(id); }
    expect(seen.has('temper')).toBe(true);
    expect(seen.has('plating')).toBe(true);
    const hasDot = run.player.deck.some((c) => getEffectiveDef(c).effects.some((e) =>
      (e.kind === 'apply_enemy' || e.kind === 'apply_all') && (e.status === 'poison' || e.status === 'burn')));
    expect(seen.has('venom')).toBe(hasDot);
    // 공격 카드를 다 빼면 단련이 안 나온다
    run.player.deck = run.player.deck.filter((c) => temperableCards(run).every((t) => t.uid !== c.uid));
    const seen2 = new Set<string>();
    for (let w = 5; w <= 400; w += 5) { run.endless!.wave = w; for (const id of endlessRewardChoices(run)) seen2.add(id); }
    expect(seen2.has('temper')).toBe(false);
  });

  it('새 성장 보상은 한 칸 더 얹는다 — 기존 후보 수(3, 보스 4)는 그대로', () => {
    const run = endlessRun();
    const growth = new Set(['temper', 'venom', 'plating']);
    for (const w of [5, 10, 15, 20, 25, 30]) {
      run.endless!.wave = w;
      const c = endlessRewardChoices(run);
      expect(c.filter((id) => growth.has(id))).toHaveLength(1);
      expect(c.filter((id) => !growth.has(id))).toHaveLength(w % 10 === 0 ? 4 : 3);
    }
  });

  it('입장 보정: 직업별 최대 HP를 얹고 만피로 시작한다 (본편 최대 HP는 그대로였다가 입장 때만)', () => {
    for (const cls of Object.keys(ENDLESS_ENTRY_HP) as (keyof typeof ENDLESS_ENTRY_HP)[]) {
      startNewRun(4242, 0, cls);
      const run = getRun();
      run.player.hp = 10;
      const before = run.player.maxHp;
      enterEndless(run);
      expect(run.player.maxHp).toBe(before + ENDLESS_ENTRY_HP[cls]);
      expect(run.player.hp).toBe(run.player.maxHp);
      expect(run.endless?.entryHp ?? 0).toBe(ENDLESS_ENTRY_HP[cls]);
    }
  });
});
