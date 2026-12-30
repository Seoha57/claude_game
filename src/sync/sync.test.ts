import { describe, it, expect, beforeEach } from 'vitest';
import { mergeSnapshots, captureLocal, applySnapshot } from './sync';
import { isTutorialDone } from '../ui/tutorial-overlay';

// 2026-12-01: 튜토리얼을 봤다는 표시가 기기마다 따로라, 기종을 바꿔 접속할 때마다 튜토리얼이 다시 떴다.
describe('본 안내 표시는 기기를 따라간다', () => {
  beforeEach(() => localStorage.clear());

  it('어느 쪽이든 봤으면 합친 결과도 봤다', () => {
    const snap = (store: Record<string, unknown>) => ({ store, updatedAt: 0 });
    const m = mergeSnapshots(snap({ dod_tut_combat: 1 }), snap({ dod_tut_reward: 1, dod_rebrand_seen: 1 })).store;
    expect([m.dod_tut_combat, m.dod_tut_reward, m.dod_rebrand_seen, m.dod_tut_rest]).toEqual([1, 1, 1, null]);
  });

  it('동기화로 받은 표시가 이 기기의 튜토리얼을 끈다', () => {
    localStorage.setItem('dod_tut_combat', '1');
    const snap = captureLocal();
    expect(snap.store.dod_tut_combat).toBe(1);
    localStorage.clear();
    expect(isTutorialDone()).toBe(false);
    applySnapshot(snap);
    expect(localStorage.getItem('dod_tut_combat')).toBe('1');
    expect(isTutorialDone()).toBe(true);
  });

  it('런을 끝낸 기록이 있으면 표시가 없어도 튜토리얼을 띄우지 않는다', () => {
    expect(isTutorialDone()).toBe(false);
    // 런을 시작만 한 기록(totalRuns)은 세지 않는다 — 첫 런 첫 전투가 바로 그 상태다 (2026-12-03)
    localStorage.setItem('dod_stats', JSON.stringify({ totalRuns: 1 }));
    expect(isTutorialDone()).toBe(false);
    localStorage.setItem('dod_stats', JSON.stringify({ totalRuns: 1, totalLosses: 1 }));
    expect(isTutorialDone()).toBe(true);
  });
});

// 2026-12-30: 클라우드 쪽이 통째로 이겨서, 끊긴 채 저장한 덱·깬 단계가 다시 연결되면 사라졌다
describe('시련의 탑·무한 던전 기록 합치기', () => {
  beforeEach(() => localStorage.clear());
  const snap = (store: Record<string, unknown>) => ({ store, updatedAt: 0 });
  const deck = (id: string, savedAt: number, extra = {}) => ({ id, cls: 'thief', cards: [{ defId: 't_slicer' }], relics: [], maxHp: 70, maxEnergy: 3, ascension: 0, savedAt, ...extra });
  const decks = (l: unknown, r: unknown) => mergeSnapshots(snap({ dod_saved_decks: l }), snap({ dod_saved_decks: r })).store.dod_saved_decks as any[];

  it('이 기기에서 막 저장한 덱은 클라우드의 빈 칸·옛 덱에 덮이지 않는다', () => {
    const m = decks([deck('new', 20), deck('mine', 30), null], [null, deck('old', 10), deck('theirs', 5)]);
    expect(m.map((d) => d?.id)).toEqual(['new', 'mine', 'theirs']);
  });

  it('다른 기기에서 나중에 덮어쓴 덱은 받는다. 같은 덱이면 더 자란 쪽에 가장 높은 기록', () => {
    const m = decks([deck('a', 10), deck('b', 10, { grown: [1, 2], best: 2 }), null], [deck('c', 20), deck('b', 10, { grown: [1], best: 5 }), null]);
    expect(m[0].id).toBe('c');
    expect(m[1]).toMatchObject({ grown: [1, 2], best: 5 });
  });

  it('지운 칸은 다른 기기의 옛 덱으로 되살아나지 않고, 빈 칸으로 읽힌다', async () => {
    const { deleteSavedDeck, loadSavedDecks, writeSavedDecks } = await import('../tower');
    writeSavedDecks([deck('x', 10) as any, deck('y', 10) as any, null]);
    deleteSavedDeck(0);
    writeSavedDecks(loadSavedDecks()); // 다른 덱이 자라 다시 써도 지운 표시는 남는다
    const local = JSON.parse(localStorage.getItem('dod_saved_decks')!);
    localStorage.setItem('dod_saved_decks', JSON.stringify(decks(local, [deck('x', 10), deck('y', 10), null])));
    expect(loadSavedDecks().map((d) => d?.id ?? null)).toEqual([null, 'y', null]);
  });

  it('깬 단계·최고 웨이브는 큰 쪽', () => {
    const m = mergeSnapshots(snap({ dod_tower_best: 7, dod_endless_best: 12 }), snap({ dod_tower_best: 4, dod_endless_best: 20 })).store;
    expect([m.dod_tower_best, m.dod_endless_best]).toEqual([7, 20]);
  });

  it('같은 무한 던전 런이면 더 나간 웨이브', () => {
    const save = (wave: number) => ({ version: 2, runState: { seed: 5, chapter: 3, floor: 12, endless: { wave } } });
    const m = (l: number, r: number) => (mergeSnapshots(snap({ dod_save: save(l) }), snap({ dod_save: save(r) })).store.dod_save as any).runState.endless.wave;
    expect([m(2, 10), m(10, 2)]).toEqual([10, 10]);
  });
});
