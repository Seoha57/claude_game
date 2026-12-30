// 10주차 새 보스(시계탑 파수꾼)·12주차 오늘의 도전 새 제약 (2026-12-09)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun } from '../state';
import { startCombat, endPlayerTurn } from '../combat/combat';
import { playCard } from '../combat/effects';
import { getStatus } from '../combat/statuses';
import { RELEASES, PRELAUNCH_OPENS, setReleaseOverride, releasedEncounters } from '../release';
import { CH2_BOSS_ENCOUNTERS, CLOCKWORK_JAM_AT } from './enemies';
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

  it('한 턴에 카드를 4장 내면 톱니가 걸려 종소리가 절반, 힘을 얻지 못한다', () => {
    startNewRun(1, 0, 'swordmaster');
    const s = startCombat(getRun().player, ['clockwork_warden'], 1);
    s.player.hp = s.player.maxHp = 9999;
    const w = s.enemies[0];
    expect(getStatus(w.statuses, 'clock_gears')).toBe(CLOCKWORK_JAM_AT);
    pass(s, 3); // 태엽 감기 → 손 → 톱니 6×3 → 다음이 종
    expect(w.intent.label).toMatch(/^종소리/);
    const full = w.intent.damage!;
    s.player.energy = 99;
    s.player.hand = Array.from({ length: CLOCKWORK_JAM_AT }, (_, i) => ({ uid: 'g' + i, defId: 'defend' }));
    for (const c of [...s.player.hand]) playCard(s, c, w, () => {});
    expect(getStatus(w.statuses, 'gears_jammed')).toBe(1);
    expect(w.intent.damage).toBe(Math.floor(full / 2));
    const str = getStatus(w.statuses, 'strength');
    pass(s);
    expect(getStatus(w.statuses, 'strength')).toBe(str);
    expect(getStatus(w.statuses, 'clock_gears')).toBe(CLOCKWORK_JAM_AT); // 다음 턴 다시 감는다
    expect(getStatus(w.statuses, 'gears_jammed')).toBe(0);
  });

  it('나오기 전 주에는 챕터 2 보스 표에서 빠지고 표는 예전 그대로다', () => {
    const stage = RELEASES.findIndex((r) => r.enemies?.includes('clockwork_warden'));
    setReleaseOverride(stage - 1);
    expect(releasedEncounters(CH2_BOSS_ENCOUNTERS).flat()).toEqual(['the_collector', 'karnak_runemaster', 'sirocco_phantom', 'mirror_queen']);
    setReleaseOverride(stage);
    expect(releasedEncounters(CH2_BOSS_ENCOUNTERS).flat()).toContain('clockwork_warden');
  });
});

describe('오늘의 도전 12주차 제약', () => {
  const daily = (c: Partial<DailyConstraint>) =>
    startNewRun(42, 0, 'swordmaster', { daily: { date: '2027-01-01', constraint: { id: 'test', name: '', desc: '', ...c } as DailyConstraint } });

  it('정한 날짜(PRELAUNCH_OPENS) 전에는 새 제약이 로테이션에 안 나오고, 그날부터 든다', () => {
    const stage = RELEASES.findIndex((r) => r.dailyRules?.length);
    const open = Date.parse(PRELAUNCH_OPENS.find((o) => o.stage === stage)!.at) + 9 * 3_600_000; // 한국 날짜의 0시를 UTC로
    const idOn = (ms: number) => getDailySetup(new Date(ms).toISOString().slice(0, 10)).constraint.id;
    const before = new Set<string>();
    const after = new Set<string>();
    for (let d = 1; d <= 400; d++) before.add(idOn(open - d * 86_400_000));
    for (let d = 0; d < 60; d++) after.add(idOn(open + d * 86_400_000));
    for (const id of RELEASES[stage].dailyRules!) {
      expect(before.has(id), id).toBe(false);
      expect(after.has(id), id).toBe(true);
    }
  });

  it('12주차가 열린 날부터는 새 제약도 로테이션에 든다', () => {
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
