// 다시 할 이유 — 두 번째 시작·2챕터 갈림길·진엔딩 보스 넷에 걸린 업적·프레임·칭호 (2026-12-30)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  checkWin, checkTrueWin, checkVictoryFoes, isUnlocked, isAchievementReleased, reconcileAchievements, releasedAchievements,
  altClearCount, regionClearCount, trueBossCount, ALT_CLASSES_GOAL, ALL_CLASSES, TRUE_BOSSES, ACHIEVEMENTS,
} from './achievements';
import { FRAMES, visibleFrames } from './card-frame';
import { TITLES, visibleTitles } from './titles';
import { recordEnemyKills } from './codex';
import { CH4_BOSS_ENCOUNTERS } from './content/enemies';
import { REGION_IDS } from './run/regions';
import { RELEASES, setReleaseOverride } from './release';
import { mergeSnapshots } from './sync/sync';
import { startNewRun, getRun, setScreen, startNextChapter } from './state';

const frame = (id: string) => FRAMES.find((f) => f.id === id)!;
const title = (id: string) => TITLES.find((x) => x.id === id)!;

describe('다시 할 이유', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => setReleaseOverride('all'));

  it('기본 시작으로 깨면 두 번째 시작 업적은 안 열리고, 두 번째 시작으로 깨면 열린다', () => {
    checkWin('thief', 5);
    expect(['alt_win', 'alt_asc5', 'foundry_win', 'archive_win'].filter(isUnlocked)).toEqual([]);
    checkWin('thief', 4, { start: 'alt' });
    expect(isUnlocked('alt_win')).toBe(true);
    expect(isUnlocked('alt_asc5')).toBe(false);
    checkWin('thief', 5, { start: 'alt' });
    expect(isUnlocked('alt_asc5')).toBe(true);
    expect(title('second_face').check()).toBe(true);
  });

  it('두 번째 시작으로 여섯 직업 — 같은 직업을 여러 번 깨도 하나로 센다', () => {
    for (let i = 0; i < 9; i++) checkWin('knight', 0, { start: 'alt' });
    expect(altClearCount()).toBe(1);
    ALL_CLASSES.filter((c) => c !== 'knight').slice(0, ALT_CLASSES_GOAL - 2).forEach((c) => checkWin(c, 0, { start: 'alt' }));
    expect(frame('twin').check()).toBe(false);
    expect(frame('twin').progress!()).toEqual([ALT_CLASSES_GOAL - 1, ALT_CLASSES_GOAL]);
    checkTrueWin(ALL_CLASSES.filter((c) => c !== 'knight')[ALT_CLASSES_GOAL - 2], 0, { start: 'alt' });
    expect(isUnlocked('alt_six')).toBe(true);
    expect(frame('twin').check()).toBe(true);
  });

  it('지역마다 업적이 있고, 둘 다 지나면 프레임·칭호', () => {
    for (const r of REGION_IDS) expect(ACHIEVEMENTS.some((a) => a.id === `${r}_win`), r).toBe(true);
    checkWin('priest', 0, { region: 'foundry' });
    expect([isUnlocked('foundry_win'), isUnlocked('archive_win'), regionClearCount()]).toEqual([true, false, 1]);
    expect(frame('crossroads').check()).toBe(false);
    checkWin('priest', 0, { region: 'archive' });
    expect(frame('crossroads').check()).toBe(true);
    expect(title('both_roads').check()).toBe(true);
  });

  it('실제 런: 고른 지역이 3챕터까지 남아 승리 화면에서 업적이 열린다', () => {
    startNewRun(7, 0, 'priest', { start: 'alt' });
    startNextChapter('archive');
    startNextChapter();
    expect(getRun().chapter).toBe(3);
    setScreen('win');
    expect(['alt_win', 'archive_win', 'foundry_win'].map(isUnlocked)).toEqual([true, true, false]);
  });

  it('진엔딩 보스 넷 — 목록이 조우 표와 같고, 다 잡으면 업적·프레임·칭호', () => {
    expect([...TRUE_BOSSES].sort()).toEqual(CH4_BOSS_ENCOUNTERS.flat().sort());
    recordEnemyKills(TRUE_BOSSES.slice(1));
    expect(trueBossCount()).toBe(TRUE_BOSSES.length - 1);
    expect(isUnlocked('true_bosses')).toBe(false);
    recordEnemyKills([TRUE_BOSSES[0]]);
    expect(isUnlocked('true_bosses')).toBe(true);
    expect(frame('finale').check()).toBe(true);
    expect(title('four_ends').check()).toBe(true);
  });

  it('업적이 생기기 전에 이미 넷을 잡았으면 켤 때 채워 준다', () => {
    localStorage.setItem('dod_codex', JSON.stringify({ version: 1, cards: [], relics: [], enemies: Object.fromEntries(TRUE_BOSSES.map((id) => [id, 1])) }));
    reconcileAchievements();
    expect(isUnlocked('true_bosses')).toBe(true);
  });

  it('이름 잃은 왕', () => {
    checkVictoryFoes(['nameless_king'], { goblinBlasts: 0, phoenixUsed: false });
    expect(isUnlocked('nameless')).toBe(true);
  });

  it('그 주차가 되기 전에는 업적·프레임·칭호가 안 보인다', () => {
    const shown = () => new Set<string>([...releasedAchievements().map((a) => a.id), ...visibleFrames().map((f) => f.id), ...visibleTitles().map((x) => x.id)]);
    const alt = ['alt_win', 'alt_six', 'alt_asc5', 'twin', 'second_face'];
    const region = ['foundry_win', 'archive_win', 'crossroads', 'both_roads'];
    const altStage = RELEASES.findIndex((r) => r.altStarts);
    const regionStage = RELEASES.findIndex((r) => r.regions);
    setReleaseOverride(altStage - 1);
    expect([...alt, ...region, 'nameless'].filter((id) => shown().has(id))).toEqual([]);
    setReleaseOverride(altStage);
    expect(alt.every((id) => shown().has(id))).toBe(true);
    expect(region.some((id) => shown().has(id))).toBe(false);
    setReleaseOverride(regionStage);
    expect(region.every((id) => shown().has(id))).toBe(true);
    expect(isAchievementReleased('nameless')).toBe(false);
    setReleaseOverride(RELEASES.length - 1);
    expect(isAchievementReleased('nameless')).toBe(true);
  });

  it('두 기기의 기록은 합쳐진다 — 폰에서 제련소, 컴퓨터에서 기록고', () => {
    const snap = (a: object) => ({ store: { dod_achievements: { version: 1, unlocked: [], perCharClear: {}, perCharTrue: {}, ...a } }, updatedAt: 0 });
    const m = mergeSnapshots(
      snap({ perAltClear: { thief: true }, regionClear: { foundry: true } }),
      snap({ perAltClear: { knight: true }, regionClear: { archive: true } }),
    ).store.dod_achievements as { perAltClear: object; regionClear: object };
    expect(m.perAltClear).toEqual({ thief: true, knight: true });
    expect(m.regionClear).toEqual({ foundry: true, archive: true });
    // 예전 기록(칸이 없던 때)과 합쳐도 남는다
    const old = mergeSnapshots(snap({}), snap({ regionClear: { archive: true } })).store.dod_achievements as { regionClear: object };
    expect(old.regionClear).toEqual({ archive: true });
  });
});
