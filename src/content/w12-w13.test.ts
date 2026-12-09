// 12주차 새 보스(시계탑 파수꾼)·13주차 오늘의 도전 새 제약 (2026-12-09)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun } from '../state';
import { startCombat, endPlayerTurn } from '../combat/combat';
import { getStatus } from '../combat/statuses';
import { RELEASES, setReleaseOverride, releasedEncounters } from '../release';
import { CH2_BOSS_ENCOUNTERS } from './enemies';
import { getDailySetup, type DailyConstraint } from '../daily';
import type { CombatState } from '../types';

beforeEach(() => localStorage.clear());
afterEach(() => setReleaseOverride('all'));

function pass(s: CombatState, turns = 1): void {
  for (let i = 0; i < turns && s.phase === 'player'; i++) { s.player.block = 0; endPlayerTurn(s); }
}

describe('시계탑 파수꾼', () => {
  it('종소리가 세 턴마다 울리고 울릴수록 커진다, 절반 아래면 두 턴마다', () => {
    startNewRun(1, 0, 'swordmaster');
    const s = startCombat(getRun().player, ['clockwork_warden'], 1);
    s.player.hp = s.player.maxHp = 9999;
    const w = s.enemies[0];
    expect(w.intent.kind).toBe('block');
    const bells: number[] = [];
    for (let t = 0; t < 7; t++) {
      pass(s);
      if (w.intent.label?.startsWith('종소리')) bells.push(w.intent.damage!);
    }
    expect(bells.length).toBe(2);
    expect(bells[1]).toBeGreaterThan(bells[0]);
    // 절반 아래 — 다음 주기부터 두 턴마다
    w.hp = Math.floor(w.maxHp / 2) - 1;
    w.phaseTriggered = true;
    let n = 0;
    for (let t = 0; t < 6; t++) { pass(s); if (w.intent.label?.startsWith('종소리')) n++; }
    expect(n).toBe(3);
  });

  it('12주차 전에는 챕터 2 보스 표에서 빠지고 표는 예전 그대로다', () => {
    const stage = RELEASES.findIndex((r) => r.enemies?.includes('clockwork_warden'));
    setReleaseOverride(stage - 1);
    expect(releasedEncounters(CH2_BOSS_ENCOUNTERS).flat()).toEqual(['the_collector', 'karnak_runemaster', 'sirocco_phantom', 'mirror_queen']);
    setReleaseOverride(stage);
    expect(releasedEncounters(CH2_BOSS_ENCOUNTERS).flat()).toContain('clockwork_warden');
  });
});

describe('오늘의 도전 13주차 제약', () => {
  const daily = (c: Partial<DailyConstraint>) =>
    startNewRun(42, 0, 'swordmaster', { daily: { date: '2027-01-01', constraint: { id: 'test', name: '', desc: '', ...c } as DailyConstraint } });

  it('출시 전(LAUNCH_AT 없음)에는 새 제약이 로테이션에 안 나온다 — 예전 날짜 결과가 그대로', () => {
    const ids = new Set<string>();
    for (let d = 0; d < 400; d++) ids.add(getDailySetup(new Date(Date.UTC(2027, 0, 1) + d * 86_400_000).toISOString().slice(0, 10)).constraint.id);
    for (const id of RELEASES.flatMap((r) => r.dailyRules ?? [])) expect(ids.has(id)).toBe(false);
  });

  it('13주차가 열린 날부터는 새 제약도 로테이션에 든다', () => {
    const stage = RELEASES.findIndex((r) => r.dailyRules?.length);
    // 점검용 출시 시각(localhost에서만 읽는다): 2027-01-01이 그 주차가 되게
    localStorage.setItem('dod_launch_at', new Date(Date.UTC(2027, 0, 1) - stage * 7 * 86_400_000).toISOString());
    const ids = new Set<string>();
    for (let d = 0; d < 60; d++) ids.add(getDailySetup(new Date(Date.UTC(2027, 0, 1) + d * 86_400_000).toISOString().slice(0, 10)).constraint.id);
    for (const id of RELEASES[stage].dailyRules!) expect(ids.has(id), id).toBe(true);
  });

  it('시작 골드·유물·물약', () => {
    daily({ startGold: 200, startRelics: 2, startPotions: 3 });
    const p = getRun().player;
    expect(p.gold).toBeGreaterThanOrEqual(200);
    expect(p.relics.length).toBe(4); // 시작·시그니처 + 2
    expect(p.potions.length).toBe(3);
    // 같은 날 같은 시드면 모두 같은 유물
    const relics = p.relics.slice();
    daily({ startGold: 200, startRelics: 2, startPotions: 3 });
    expect(getRun().player.relics).toEqual(relics);
  });

  it('적 시작 상태·매 전투 플레이어 상태·시작 힘(광전사 — 예전엔 첫 전투에서 지워졌다)', () => {
    daily({ enemyStartStatus: { status: 'metallicize', amount: 3 }, combatStartStatus: { status: 'regen', amount: 3 }, startStr: 3 });
    for (let k = 0; k < 2; k++) {
      const s = startCombat(getRun().player, ['jaw_worm'], 1 + k);
      expect(getStatus(s.enemies[0].statuses, 'metallicize')).toBe(3);
      expect(getStatus(s.player.statuses, 'regen')).toBe(3);
      expect(getStatus(s.player.statuses, 'strength')).toBe(3);
    }
  });
});
