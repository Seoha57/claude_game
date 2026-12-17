// 시련의 탑 층 (2026-12-09): 15층, 층마다 규칙, 5·10·15층 보스 고정, 보스 깨면 회복, 엘리트·보스 층에서 보상.
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, setScreen, getScreen, startTowerRun, getCombat, setCombat } from './state';
import { saveRunDeck } from './tower';
import { startCombat, beginPlayerTurn } from './combat/combat';
import { towerEncounterIds, towerBossEncounter, afterWaveCleared, hasWaveReward, isRestWave, isTowerTop, endlessRewardChoices, chooseTowerPath, isTowerRisky, towerEnemyHpMult } from './run/rules';
import {
  TOWER_FLOORS, TOWER_RULES, TOWER_BOSS_FLOORS, TOWER_ELITE_FLOORS, TOWER_BOSS_HEAL, towerRules, towerFloorRule, towerFloorKind,
  towerHasBranch, TOWER_FLOOR_TUNING,
} from './tower-floors';
import { ENEMY_DEFS, ELITE_ENCOUNTERS, CH2_ELITE_ENCOUNTERS, CH3_ELITE_ENCOUNTERS, CH4_ELITE_ENCOUNTERS } from './content/enemies';
import { setLang } from './i18n';

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setLang('ko'); });

function towerRun(level: number, seed = 5) {
  startNewRun(4242, 3, 'thief');
  const run = getRun();
  run.chapter = 3;
  setScreen('win');
  startTowerRun(saveRunDeck(run, 0), level, seed);
  return getRun();
}

describe('층 구성', () => {
  it('15층 — 엘리트 3·8·13, 보스 5·10·15', () => {
    expect(TOWER_FLOORS).toBe(15);
    expect(Array.from({ length: 15 }, (_, i) => towerFloorKind(i + 1)).filter((k) => k === 'boss').length).toBe(3);
    for (const f of TOWER_BOSS_FLOORS) expect(towerFloorKind(f)).toBe('boss');
    for (const f of TOWER_ELITE_FLOORS) expect(towerFloorKind(f)).toBe('elite');
  });

  it('단계마다 규칙 열두 개가 한 번씩, 보스 층은 규칙 없음, 같은 단계는 늘 같은 배치', () => {
    for (const level of [1, 7, 20]) {
      const rules = towerRules(level);
      expect(rules.length).toBe(TOWER_FLOORS);
      for (const f of TOWER_BOSS_FLOORS) expect(rules[f - 1]).toBeNull();
      const ids = rules.filter(Boolean).map((r) => r!.id);
      expect(new Set(ids).size).toBe(TOWER_RULES.length);
      expect(towerRules(level).map((r) => r?.id)).toEqual(rules.map((r) => r?.id));
    }
    expect(towerRules(1).map((r) => r?.id)).not.toEqual(towerRules(2).map((r) => r?.id));
  });

  it('보스는 단계로 정해진다 — 시드가 달라도 같은 보스, 실제 보스 적', () => {
    for (const level of [1, 12]) {
      for (const f of TOWER_BOSS_FLOORS) {
        const a = towerEncounterIds(towerRun(level, 1), f);
        const b = towerEncounterIds(towerRun(level, 999), f);
        expect(a).toEqual(b);
        expect(a).toEqual(towerBossEncounter(level, f));
        expect(a.every((id) => ENEMY_DEFS[id])).toBe(true);
      }
    }
  });

  it('보상은 엘리트·보스 층(마지막 빼고), 휴식 층은 없다, 보스 층 보상은 네 개 중에서', () => {
    const run = towerRun(1);
    const rewarded = Array.from({ length: TOWER_FLOORS }, (_, i) => i + 1).filter((f) => hasWaveReward(run, f));
    expect(rewarded).toEqual([3, 5, 8, 10, 13]);
    expect(Array.from({ length: TOWER_FLOORS }, (_, i) => isRestWave(run, i + 1)).some(Boolean)).toBe(false);
    run.endless!.wave = 5;
    expect(endlessRewardChoices(run).length).toBe(5); // 기본 네 개 + 성장 칸
    run.endless!.wave = 3;
    expect(endlessRewardChoices(run).length).toBe(4);
  });

  it('보스 층(마지막 빼고)을 깨면 회복, 다른 층은 아니다', () => {
    const run = towerRun(1);
    run.player.hp = 10;
    run.endless!.wave = 4;
    expect(afterWaveCleared(run)).toBe(0);
    run.endless!.wave = 5;
    const heal = afterWaveCleared(run);
    expect(heal).toBe(Math.ceil(run.player.maxHp * TOWER_BOSS_HEAL));
    expect(run.player.hp).toBe(10 + heal);
    run.endless!.wave = TOWER_FLOORS;
    expect(afterWaveCleared(run)).toBe(0);
    expect(isTowerTop(run)).toBe(true);
  });
});

describe('층 규칙이 전투에 걸린다', () => {
  /** 이 규칙이 걸린 층으로 옮긴다 */
  function onRule(id: string) {
    const run = towerRun(3);
    const floor = towerRules(3).findIndex((r) => r?.id === id) + 1;
    run.endless!.wave = floor;
    expect(towerFloorRule(run)?.id).toBe(id);
    return run;
  }

  it('적 상태 (가시덤불)', () => {
    const run = onRule('thorn_wood');
    const cs = startCombat(run.player, ['jaw_worm'], 1);
    expect(cs.enemies[0].statuses.thorns).toBe(TOWER_RULES.find((r) => r.id === 'thorn_wood')!.enemyStatus!.amount);
  });

  it('적 HP (거인의 층)', () => {
    const run = onRule('giants');
    const withRule = startCombat(run.player, ['jaw_worm'], 1).enemies[0].maxHp;
    run.endless!.wave = 5; // 보스 층 — 규칙 없음
    const without = startCombat(run.player, ['jaw_worm'], 1).enemies[0].maxHp;
    expect(withRule).toBe(Math.round(without * 1.3));
  });

  it('플레이어 상태 (무방비)', () => {
    const run = onRule('exposed');
    const cs = startCombat(run.player, ['jaw_worm'], 1);
    expect(cs.player.statuses.vulnerable).toBeGreaterThan(0);
  });

  it('손패·에너지 (서두름, 넘치는 힘)', () => {
    let run = onRule('haste');
    let cs = startCombat(run.player, ['jaw_worm'], 1);
    const handHaste = cs.player.hand.length;
    run.endless!.wave = 5;
    cs = startCombat(run.player, ['jaw_worm'], 1);
    expect(handHaste).toBe(Math.min(10, cs.player.hand.length + 2));
    run = onRule('surge');
    cs = startCombat(run.player, ['jaw_worm'], 1);
    expect(cs.player.energy).toBeGreaterThanOrEqual(run.player.maxEnergy + 1);
    beginPlayerTurn(cs);
    expect(cs.player.energy).toBeGreaterThanOrEqual(run.player.maxEnergy + 1);
  });

  it('탑이 아니면 아무 규칙도 없다', () => {
    startNewRun(1, 0, 'thief');
    expect(towerFloorRule(getRun())).toBeNull();
  });

  it('규칙 이름·설명이 영어로 바뀌고 숫자는 값에서 읽는다', () => {
    setLang('en');
    for (const r of TOWER_RULES) {
      expect(r.name).not.toMatch(/[가-힣]/);
      expect(r.desc).not.toMatch(/[가-힣]/);
      expect(r.desc).toMatch(/\d/);
    }
    setLang('ko');
  });
});

describe('갈림길 (2026-12-17)', () => {
  const floors = Array.from({ length: TOWER_FLOORS }, (_, i) => i + 1);

  it('일반 층에만 갈림길 — 엘리트·보스 층은 고를 게 없다', () => {
    expect(floors.filter((f) => towerHasBranch(f))).toEqual(floors.filter((f) => towerFloorKind(f) === 'normal'));
    const run = towerRun(3);
    chooseTowerPath(run, 3, true);
    chooseTowerPath(run, 5, true);
    expect(run.endless!.tower!.risky ?? []).toEqual([]);
  });

  it('험한 길 = 그 구간 엘리트 적·HP ×riskyHpMult·깨면 보상, 평탄한 길로 다시 고르면 지금 그대로', () => {
    const run = towerRun(6);
    const elites = new Set([...ELITE_ENCOUNTERS, ...CH2_ELITE_ENCOUNTERS, ...CH3_ELITE_ENCOUNTERS, ...CH4_ELITE_ENCOUNTERS].map((e) => e.join(',')));
    for (const f of floors.filter((x) => towerHasBranch(x))) {
      const safe = towerEncounterIds(run, f);
      expect(elites.has(safe.join(','))).toBe(false);
      expect(hasWaveReward(run, f)).toBe(false);
      chooseTowerPath(run, f, true);
      expect(isTowerRisky(run, f)).toBe(true);
      expect(elites.has(towerEncounterIds(run, f).join(','))).toBe(true);
      expect(hasWaveReward(run, f)).toBe(true);
      expect(towerEnemyHpMult(6, f, true) / towerEnemyHpMult(6, f)).toBeCloseTo(TOWER_FLOOR_TUNING.eliteHpMult * TOWER_FLOOR_TUNING.riskyHpMult);
      chooseTowerPath(run, f, false);
      expect(isTowerRisky(run, f)).toBe(false);
      expect(towerEncounterIds(run, f)).toEqual(safe);
    }
    expect(TOWER_FLOOR_TUNING.riskyHpMult).toBeGreaterThan(1);
  });

  it('화면 — 탑 첫 화면과 층 사이에 길 버튼 둘, 험한 길을 누르면 그 층 전투가 엘리트·배수로 열린다', async () => {
    const { renderEndlessWaveClear } = await import('./ui/endless-ui');
    const run = towerRun(4);
    const root = renderEndlessWaveClear();
    const btns = root.querySelectorAll<HTMLButtonElement>('.tower-path-btn');
    expect(btns).toHaveLength(2);
    expect(btns[1].textContent).toContain('험한 길');
    expect(btns[1].textContent).toContain(`×${towerEnemyHpMult(4, 1, true).toFixed(1)}`);
    btns[1].click();
    expect(getScreen()).toBe('combat');
    expect(isTowerRisky(run, 1)).toBe(true);
    const cs = getCombat()!;
    expect(cs.enemies.map((e) => e.defId).join(',')).toBe(towerEncounterIds(run, 1).join(','));
    // 1층(일반)을 깬 화면 → 2층(일반) 앞에 길 둘, 2층을 깬 화면 → 3층(엘리트) 앞엔 시작 버튼 하나
    setCombat(null);
    run.endless!.wave = 1;
    run.endless!.tower!.risky = [];
    expect(renderEndlessWaveClear().querySelectorAll('.tower-path-btn')).toHaveLength(2);
    run.endless!.wave = 2;
    expect(renderEndlessWaveClear().querySelectorAll('.tower-path-btn')).toHaveLength(0);
  });
});
