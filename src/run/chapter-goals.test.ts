// 챕터 도전 과제 (2026-12-21)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun } from '../state';
import { ensureGoal, goalOnEnter, goalOnRest, goalOnEliteWin, goalOnBossWin, goalProgressText, GOAL_DEFS, GOAL_IDS, GOAL_TUNING } from './chapter-goals';
import { setLang } from '../i18n';
import type { GoalId } from './chapter-goals';

function runWith(id: GoalId) {
  startNewRun(42, 0, 'swordmaster');
  const run = getRun();
  ensureGoal(run);
  run.goal!.id = id;
  return run;
}

beforeEach(() => { localStorage.clear(); setLang('ko'); });
afterEach(() => { setLang('ko'); GOAL_TUNING.relics = false; });

describe('챕터 도전 과제', () => {
  it('같은 런·같은 챕터면 같은 과제, 챕터가 바뀌면 새로 정한다. 4챕터·무한 던전엔 없다', () => {
    startNewRun(7, 0, 'swordmaster');
    const run = getRun();
    const a = ensureGoal(run)!;
    expect(GOAL_IDS).toContain(a.id);
    a.progress = 1;
    expect(ensureGoal(run)).toBe(a); // 다시 불러도 그대로 (진행 유지)
    run.chapter = 2;
    const b = ensureGoal(run)!;
    expect(b.ch).toBe(2);
    expect(b.progress).toBe(0);
    run.chapter = 4;
    expect(ensureGoal(run)).toBeNull();
    const seen = new Set<string>();
    for (let s = 1; s <= 60; s++) { startNewRun(s, 0, 'swordmaster'); seen.add(ensureGoal(getRun())!.id); }
    expect([...seen].sort()).toEqual([...GOAL_IDS].sort());
  });

  it('엘리트 둘을 잡고 보스를 잡으면 골드 (유물 보상을 켜면 유물)', () => {
    const g = runWith('elites2');
    goalOnEliteWin(g); goalOnEliteWin(g);
    expect(goalOnBossWin(g)).toEqual({ id: 'elites2', gold: GOAL_TUNING.gold, relic: null });

    GOAL_TUNING.relics = true;
    const run = runWith('elites2');
    goalOnEliteWin(run);
    expect(goalProgressText(run.goal!)).toBe('1/2');
    goalOnEliteWin(run);
    const relics = run.player.relics.length;
    const r = goalOnBossWin(run)!;
    expect(r.relic).toBeTruthy();
    expect(run.player.relics.length).toBe(relics + 1);
    expect(run.goalsDone).toBe(1);
    expect(goalOnBossWin(run)).toBeNull(); // 한 번만
    GOAL_TUNING.relics = false;
  });

  it('엘리트 하나뿐이면 보상 없음', () => {
    const run = runWith('elites2');
    goalOnEliteWin(run);
    expect(goalOnBossWin(run)).toBeNull();
    expect(run.goalsDone ?? 0).toBe(0);
  });

  it('상점에 들르면 실패, 쉬면 실패 — 대장간만 쓰면 괜찮다', () => {
    const run = runWith('no_shop');
    goalOnEnter(run, 'event');
    goalOnEnter(run, 'shop');
    expect(run.goal!.failed).toBe(true);
    expect(goalOnBossWin(run)).toBeNull();

    const run2 = runWith('no_rest');
    goalOnEnter(run2, 'rest'); // 모닥불에 들어가는 것만으로는 안 깨진다 (대장간·정화는 된다)
    expect(run2.goal!.failed).toBeFalsy();
    const gold = run2.player.gold;
    expect(goalOnBossWin(run2)!.gold).toBe(GOAL_TUNING.gold);
    expect(run2.player.gold).toBe(gold + GOAL_TUNING.gold);

    const run3 = runWith('no_rest');
    goalOnRest(run3);
    expect(goalOnBossWin(run3)).toBeNull();
  });

  it('보스 처치 순간의 HP·골드로 판정', () => {
    const run = runWith('boss_healthy');
    run.player.hp = Math.ceil(run.player.maxHp / 2) - 1;
    expect(goalOnBossWin(run)).toBeNull();
    const run2 = runWith('boss_healthy');
    run2.player.hp = Math.ceil(run2.player.maxHp / 2);
    expect(goalOnBossWin(run2)).not.toBeNull();
    const run3 = runWith('gold_hoard');
    run3.player.gold = GOAL_TUNING.hoard;
    expect(goalOnBossWin(run3)).not.toBeNull();
    const run4 = runWith('events3');
    for (let i = 0; i < GOAL_TUNING.events; i++) goalOnEnter(run4, 'event');
    expect(goalOnBossWin(run4)).not.toBeNull();
  });

  it('과제 이름은 영어가 있다', () => {
    setLang('en');
    for (const id of GOAL_IDS) expect(GOAL_DEFS[id].name, id).not.toMatch(/[가-힣]/);
  });
});
