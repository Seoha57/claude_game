// 10주차 적·6주차 유물에 걸린 업적 (2026-12-08)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { checkVictoryFoes, isUnlocked, releasedAchievements, ACHIEVEMENTS, isAchievementReleased } from './achievements';
import { RELEASES, setReleaseOverride } from './release';

describe('새 적·유물 업적', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => setReleaseOverride('all'));

  it('혈월 사냥꾼을 잡으면 혈월 사냥', () => {
    checkVictoryFoes(['jaw_worm'], { goblinBlasts: 0, phoenixUsed: false });
    expect(isUnlocked('moon_hunter')).toBe(false);
    checkVictoryFoes(['blood_moon_hunter'], { goblinBlasts: 0, phoenixUsed: false });
    expect(isUnlocked('moon_hunter')).toBe(true);
  });

  it('화약 고블린이 하나라도 터졌으면 불발이 아니다', () => {
    checkVictoryFoes(['powder_goblin', 'powder_goblin'], { goblinBlasts: 1, phoenixUsed: false });
    expect(isUnlocked('defuse')).toBe(false);
    checkVictoryFoes(['powder_goblin'], { goblinBlasts: 0, phoenixUsed: false });
    expect(isUnlocked('defuse')).toBe(true);
  });

  it('불사조의 재로 일어선 전투를 이기면 재에서 일어서다', () => {
    checkVictoryFoes(['jaw_worm'], { goblinBlasts: 0, phoenixUsed: true });
    expect(isUnlocked('phoenix_rise')).toBe(true);
  });

  it('그 적·유물이 나오기 전 주차에는 업적 화면·전체 수에서 빠진다', () => {
    const relicStage = RELEASES.findIndex((r) => r.relics?.includes('phoenix_ash'));
    const enemyStage = RELEASES.findIndex((r) => r.enemies?.includes('powder_goblin'));
    const three = ['moon_hunter', 'defuse', 'phoenix_rise'];
    setReleaseOverride(relicStage - 1);
    expect(three.filter((id) => isAchievementReleased(id))).toEqual([]);
    setReleaseOverride(relicStage);
    expect(isAchievementReleased('phoenix_rise')).toBe(true);
    expect(isAchievementReleased('defuse')).toBe(false);
    setReleaseOverride(enemyStage);
    expect(three.every((id) => isAchievementReleased(id))).toBe(true);
    setReleaseOverride('all');
    expect(releasedAchievements().length).toBe(ACHIEVEMENTS.length);
  });

  // 2026-12-11: 1주차에 안 나온 직업 클리어·"12 캐릭터 모두"·A10·시련의 탑 업적이 보였다
  it('안 나온 직업·등반·모드에 묶인 업적은 그 주차 전에는 빠진다', () => {
    setReleaseOverride(0);
    const shown = new Set(releasedAchievements().map((a) => a.id));
    expect(['sword_clear', 'fight_clear', 'priest_clear', 'asc5'].every((id) => shown.has(id))).toBe(true);
    expect(['gun_clear', 'knight_clear', 'bard_clear', 'all_classes_win', 'all_classes_true', 'asc10', 'tower_1'].some((id) => shown.has(id))).toBe(false);
    const last = RELEASES.length - 1;
    setReleaseOverride(last);
    expect(releasedAchievements().length).toBe(ACHIEVEMENTS.length);
  });

  it('화약 고블린이 터지면 전투에 그 횟수가 남는다', async () => {
    const { ENEMY_DEFS } = await import('./content/enemies');
    const { startNewRun, getRun } = await import('./state');
    const { startCombat } = await import('./combat/combat');
    startNewRun(7, 0, 'swordmaster');
    const cs = startCombat(getRun().player, ['powder_goblin'], 1);
    const g = cs.enemies[0];
    g.intent = ENEMY_DEFS.powder_goblin.decideIntent(cs, g, 3);
    cs.player.hp = 999; cs.player.maxHp = 999;
    ENEMY_DEFS.powder_goblin.act(cs, g);
    expect(g.hp).toBe(0);
    expect(cs.flags.goblinBlasts).toBe(1);
  });
});
