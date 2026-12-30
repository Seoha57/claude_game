// 첫 모험 과제(제목 화면)와 패배 화면의 다음 목표 (2026-12-30)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { FIRST_QUESTS, QUEST_RELICS, QUEST_TITLE_AT, doneQuests, nextQuest, updateFirstQuests, markQuest } from './first-quests';
import { nextGoals, MAX_GOALS } from './next-goals';
import { recordEnemyKills } from './codex';
import { recordWin, recordLoss } from './stats';
import { CLASS_UNLOCK_RUNS } from './class-unlocks';
import { ENEMY_INDEX } from './content/enemies';
import { RELIC_LIST } from './content/relics';
import { FRAMES } from './card-frame';
import { TITLES } from './titles';
import { startNewRun, getRun } from './state';
import { setReleaseOverride } from './release';
import { mergeSnapshots } from './sync/sync';
import { renderTitle } from './ui/title-ui';
import { renderLose } from './ui/end-ui';

const foe = (kind: string, chapter: number) => Object.keys(ENEMY_INDEX).find((id) => ENEMY_INDEX[id].kind === kind && ENEMY_INDEX[id].chapter === chapter)!;
const ids = (qs: { id: string }[]) => qs.map((q) => q.id);
const pathfinder = () => FRAMES.find((f) => f.id === 'pathfinder')!.check();

beforeEach(() => { localStorage.clear(); setReleaseOverride(4); });
afterEach(() => { localStorage.clear(); setReleaseOverride('all'); });

describe('첫 모험 과제', () => {
  it('하나씩 이루면 한 번만 알리고, 넷이면 칭호·모두면 카드 프레임', () => {
    updateFirstQuests(null); // 게임을 처음 켠 화면
    startNewRun(3, 0, 'priest');
    const run = getRun();
    expect(updateFirstQuests(run)).toEqual([]);
    recordEnemyKills([foe('normal', 1)]);
    expect(ids(updateFirstQuests(run))).toEqual(['fight']);
    expect(updateFirstQuests(run)).toEqual([]);
    run.player.deck[0].upgraded = 1;
    run.player.relics = RELIC_LIST.slice(0, QUEST_RELICS).map((r) => r.id);
    expect(ids(updateFirstQuests(run))).toEqual(['upgrade', 'relics']);
    expect(TITLES.find((x) => x.id === 'pathfinder')!.check()).toBe(false);
    expect(markQuest('potion')?.id).toBe('potion');
    expect(markQuest('potion')).toBeNull();
    expect(doneQuests().size).toBe(QUEST_TITLE_AT);
    expect(TITLES.find((x) => x.id === 'pathfinder')!.check()).toBe(true);
    expect(nextQuest()?.id).toBe('elite');
    recordEnemyKills([foe('elite', 1), foe('boss', 1)]);
    expect(ids(updateFirstQuests(run))).toEqual(['elite', 'boss1']);
    expect(pathfinder()).toBe(false);
    recordEnemyKills([foe('boss', 2)]);
    expect(ids(updateFirstQuests(null))).toEqual(['boss2']);
    expect(pathfinder()).toBe(true);
    expect(nextQuest()).toBeNull();
    startNewRun(4, 0, 'priest'); // 새 판을 시작해도 남는다
    expect(doneQuests().size).toBe(FIRST_QUESTS.length);
  });
  it('과제가 생기기 전부터 하던 사람: 이미 이룬 것은 조용히 적고, 깬 사람은 다 이룬 것으로 본다', () => {
    recordEnemyKills([foe('normal', 1), foe('elite', 1)]);
    expect(updateFirstQuests(null)).toEqual([]);
    expect([...doneQuests()]).toEqual(['fight', 'elite']);
    recordWin('priest', 0);
    expect(nextQuest()).toBeNull();
    expect(pathfinder()).toBe(true);
    recordEnemyKills([foe('boss', 1)]);
    expect(updateFirstQuests(null)).toEqual([]); // 깬 뒤에는 알리지 않는다
  });
  it('기기끼리는 합치고, 망가진 저장은 빈 것으로 본다', () => {
    const snap = (v: unknown) => ({ store: { dod_first_quests: v }, updatedAt: 1 });
    expect(mergeSnapshots(snap(['fight']), snap(['fight', 'elite'])).store.dod_first_quests).toEqual(['fight', 'elite']);
    expect(mergeSnapshots(snap(null), snap(['elite'])).store.dod_first_quests).toEqual(['elite']);
    localStorage.setItem('dod_first_quests', '{"a":');
    expect(doneQuests().size).toBe(0);
    localStorage.setItem('dod_first_quests', '["fight","없는과제"]');
    expect([...doneQuests()]).toEqual(['fight']);
  });
  it('제목 화면: 처음 깰 때까지만 보이고 다음 과제를 알려 준다', () => {
    const panel = () => renderTitle().querySelector('.quest-panel');
    expect(panel()!.querySelector('.quest-head')!.textContent).toContain(`0/${FIRST_QUESTS.length}`);
    expect(panel()!.querySelector('.quest-next')!.textContent).toContain(FIRST_QUESTS[0].name);
    expect(panel()!.querySelectorAll('li')).toHaveLength(FIRST_QUESTS.length);
    recordWin('priest', 0);
    expect(panel()).toBeNull();
  });
});

describe('다음 목표', () => {
  it('진 사람에게 곧 열릴 직업과 남은 판 수, 다음 과제를 보여 준다', () => {
    startNewRun(5, 0, 'priest');
    recordLoss('priest'); // 한 판 → 총잡이는 열렸고 다음은 공학자
    const [cls, quest] = nextGoals(getRun());
    expect(cls).toMatchObject({ kind: 'class', cls: 'engineer', have: 1, need: CLASS_UNLOCK_RUNS.engineer });
    expect(cls.how).toBe('한 판만 더 하면 열립니다');
    expect(quest).toMatchObject({ kind: 'quest', how: FIRST_QUESTS[0].name, have: 0 });
    const rows = renderLose().querySelectorAll('.next-goal');
    expect(rows[0].textContent).toContain('공학자 해금');
    expect(rows[0].textContent).toContain(`1/${CLASS_UNLOCK_RUNS.engineer}`);
  });
  it('아직 안 나온 직업은 말하지 않는다', () => {
    setReleaseOverride(1); // 총잡이까지
    startNewRun(5, 0, 'priest');
    recordLoss('priest');
    expect(nextGoals(getRun()).some((g) => g.kind === 'class')).toBe(false);
  });
  it('깬 사람에게는 다음 등반과 가장 가까운 카드 프레임, 셋까지', () => {
    startNewRun(5, 0, 'priest');
    recordWin('priest', 0);
    localStorage.setItem('dod_ascension', '1');
    getRun().ascension = 1;
    localStorage.setItem('dod_codex', JSON.stringify({ version: 1, cards: Array.from({ length: 60 }, (_, i) => `c${i}`), relics: [], enemies: {} }));
    const goals = nextGoals(getRun());
    expect(goals.length).toBe(MAX_GOALS);
    expect(goals.some((g) => g.kind === 'quest')).toBe(false);
    expect(goals.find((g) => g.kind === 'ascension')!.how).toContain('A2');
    expect(goals.find((g) => g.kind === 'frame')!.frame).toBe('gold'); // 60/62가 1승/5승보다 가깝다
    localStorage.removeItem('dod_codex'); // 도감 몇 종뿐이면 프리즘(수백 종)은 아직 말하지 않는다
    expect(nextGoals(getRun()).some((g) => g.frame === 'prism')).toBe(false);
    localStorage.setItem('dod_codex', JSON.stringify({ version: 1, cards: ['strike', 'defend'], relics: [], enemies: {} }));
    expect(nextGoals(getRun()).some((g) => g.frame === 'prism')).toBe(false);
    getRun().ascension = 0; // 이미 깬 단계에서 지면 다음 등반 이야기는 하지 않는다
    expect(nextGoals(getRun()).some((g) => g.kind === 'ascension')).toBe(false);
  });
  it('다 얻은 사람에게는 칸을 그리지 않는다', () => {
    startNewRun(5, 0, 'priest');
    recordWin('priest', 0);
    for (let i = 0; i < 20; i++) recordLoss('priest');
    getRun().ascension = 0;
    localStorage.setItem('dod_ascension', '1');
    localStorage.removeItem('dod_codex'); localStorage.removeItem('dod_achievements');
    const goals = nextGoals(getRun());
    expect(goals.every((g) => g.kind === 'frame' && g.have > 0 && g.have < g.need)).toBe(true);
  });
});
