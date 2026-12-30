// 카드 프레임 해금 조건과 화면 문구가 어긋나지 않는지.
// 2026-12-01: 황금은 "도감 50%"라 적혀 있었지만 실제 조건은 62종(지금 도감의 14%)이었고,
// 에메랄드는 직업이 열 개인데 "7캐릭"이라 적혀 있었고, 진홍("A7 클리어")은 A6만 깨도 열렸다.
import { describe, it, expect, beforeEach } from 'vitest';
import { FRAMES } from './card-frame';
import { ALL_CLASSES } from './achievements';
import { recordWin } from './stats';
import { CARD_DEFS } from './content/cards';
import { RELIC_LIST } from './content/relics';

const frame = (id: string) => FRAMES.find((f) => f.id === id)!;

describe('카드 프레임 해금', () => {
  beforeEach(() => localStorage.clear());

  it('id가 겹치지 않고, 기본 말고는 모두 조건 문구가 있고 처음엔 잠겨 있다', () => {
    expect(new Set(FRAMES.map((f) => f.id)).size).toBe(FRAMES.length);
    for (const f of FRAMES) {
      if (f.id === 'default') { expect(f.check()).toBe(true); continue; }
      expect(f.unlockLabel, f.id).not.toBe('');
      expect(f.check(), f.id).toBe(false);
      const p = f.progress?.();
      if (p) { expect(p[0], f.id).toBe(0); expect(p[1], f.id).toBeGreaterThan(0); }
    }
  });

  it('문구의 숫자가 실제 조건과 같다', () => {
    expect(frame('emerald').unlockLabel).toContain(String(ALL_CLASSES.length));
    expect(frame('crown').unlockLabel).toContain(String(ALL_CLASSES.length));
    const gold = frame('gold');
    const [, goal] = gold.progress!();
    expect(gold.unlockLabel).toContain(String(goal));
    localStorage.setItem('dod_codex', JSON.stringify({ version: 1, cards: Array.from({ length: goal - 1 }, (_, i) => `c${i}`), relics: [] }));
    expect(gold.check()).toBe(false);
    localStorage.setItem('dod_codex', JSON.stringify({ version: 1, cards: Array.from({ length: goal }, (_, i) => `c${i}`), relics: [] }));
    expect(gold.check()).toBe(true);
  });

  it('진홍은 등반 A7을 깨야 열린다 (A7이 열리기만 해서는 안 된다)', () => {
    localStorage.setItem('dod_ascension', '7'); // A6을 깨서 A7이 열린 상태
    expect(frame('crimson').check()).toBe(false);
    recordWin('swordmaster', 6);
    expect(frame('crimson').check()).toBe(false);
    recordWin('swordmaster', 7);
    expect(frame('crimson').check()).toBe(true);
  });

  it('프리즘은 도감 화면과 같은 기준(저주 뺀 카드 + 모든 유물)을 다 모아야 열린다', () => {
    const cards = Object.keys(CARD_DEFS).filter((id) => !['wound', 'decay', 'parasite', 'doubt'].includes(id));
    const relics = RELIC_LIST.map((r) => r.id);
    const prism = frame('prism');
    expect(prism.progress!()[1]).toBe(cards.length + relics.length);
    localStorage.setItem('dod_codex', JSON.stringify({ version: 1, cards: cards.slice(1), relics }));
    expect(prism.check()).toBe(false);
    // 예전에 있다가 빠진 카드 id는 세지 않는다
    localStorage.setItem('dod_codex', JSON.stringify({ version: 1, cards: [...cards.slice(1), 'removed_card'], relics }));
    expect(prism.check()).toBe(false);
    localStorage.setItem('dod_codex', JSON.stringify({ version: 1, cards, relics }));
    expect(prism.check()).toBe(true);
  });
});

// 프리즘(카드·유물 도감 완성)과 신화(업적 전부)는 하나라도 얻을 길이 없으면 아무도 못 연다.
// 2026-12-01에 확인한 것을 고정한다 — 카드·유물·적·시너지를 새로 넣을 때 여기서 걸린다.
describe('가장 어려운 프레임도 열 수 있다', () => {
  it('프리즘: 모든 카드가 어떤 직업의 보상 풀이나 시작 덱에 있다', async () => {
    const { cardPools } = await import('./run/rules');
    const { starterDeck } = await import('./state');
    const seen = new Set<string>();
    for (const cls of ALL_CLASSES) {
      const p = cardPools({ characterClass: cls, dailyConfig: {} } as never);
      for (const c of [...p.common, ...p.uncommon, ...p.rare]) seen.add(c.id);
      for (const c of starterDeck(cls)) seen.add(c.defId);
    }
    const missing = Object.keys(CARD_DEFS).filter((id) => !['wound', 'decay', 'parasite', 'doubt'].includes(id) && !seen.has(id));
    expect(missing).toEqual([]);
  });

  it('프리즘: 모든 유물이 시작·시그니처·두 번째 시작·상점/이벤트·엘리트·보스 중 하나로 나온다', async () => {
    const { PICKABLE_RELICS, ELITE_RELICS, BOSS_RELICS } = await import('./content/relics');
    const { STARTING_RELICS, SIGNATURE_RELICS } = await import('./state');
    const { ALT_STARTS } = await import('./content/alt-starts');
    const sources = new Set([...Object.values(STARTING_RELICS), ...Object.values(SIGNATURE_RELICS), ...Object.values(ALT_STARTS).map((a) => a.relic),
      ...[...PICKABLE_RELICS, ...ELITE_RELICS, ...BOSS_RELICS].map((r) => r.id)]);
    expect(RELIC_LIST.filter((r) => !sources.has(r.id)).map((r) => r.id)).toEqual([]);
  });

  it('신화: 시너지마다 한 직업으로 다 모을 수 있다 (직업 전용 유물이 두 직업에 걸치지 않는다)', async () => {
    const { SYNERGY_SETS, ELITE_RELICS } = await import('./content/relics');
    const { STARTING_RELICS, SIGNATURE_RELICS } = await import('./state');
    const only: Record<string, string> = {};
    for (const [c, id] of [...Object.entries(STARTING_RELICS), ...Object.entries(SIGNATURE_RELICS)]) only[id] = c;
    for (const r of ELITE_RELICS) if (r.forClass) only[r.id] = r.forClass;
    const split = SYNERGY_SETS.filter((s) => new Set(s.relics.map((id) => only[id]).filter(Boolean)).size > 1).map((s) => s.id);
    expect(split).toEqual([]);
  });

  it('신화: 모든 적이 어느 전투 조우표에 있다 (도감 완성 업적)', async () => {
    const { ENEMY_DEFS, ENEMY_INDEX, SUMMONED_BY, SPECIAL_SPAWNS, EASY_ENCOUNTERS, NORMAL_ENCOUNTERS, ELITE_ENCOUNTERS, BOSS_ENCOUNTERS,
      CH2_NORMAL_ENCOUNTERS, CH2_ELITE_ENCOUNTERS, CH2_BOSS_ENCOUNTERS, CH3_NORMAL_ENCOUNTERS, CH3_ELITE_ENCOUNTERS,
      CH3_BOSS_ENCOUNTERS, CH4_NORMAL_ENCOUNTERS, CH4_ELITE_ENCOUNTERS, CH4_BOSS_ENCOUNTERS, REGION_ENCOUNTERS } = await import('./content/enemies');
    const inTables = new Set([EASY_ENCOUNTERS, NORMAL_ENCOUNTERS, ELITE_ENCOUNTERS, BOSS_ENCOUNTERS, CH2_NORMAL_ENCOUNTERS,
      CH2_ELITE_ENCOUNTERS, CH2_BOSS_ENCOUNTERS, CH3_NORMAL_ENCOUNTERS, CH3_ELITE_ENCOUNTERS, CH3_BOSS_ENCOUNTERS,
      CH4_NORMAL_ENCOUNTERS, CH4_ELITE_ENCOUNTERS, CH4_BOSS_ENCOUNTERS,
      ...Object.values(REGION_ENCOUNTERS).flatMap((r) => [r.normal, r.elite, r.boss])].flat(2));
    // 조우 표에 있거나, 표에 있는 적이 불러내거나, 일반 전투에 끼어든다(보물 고블린)
    expect(Object.keys(ENEMY_DEFS).filter((id) => !inTables.has(id) && !inTables.has(SUMMONED_BY[id]) && !SPECIAL_SPAWNS.includes(id))).toEqual([]);
    expect(Object.keys(ENEMY_DEFS).filter((id) => ENEMY_INDEX[id].chapter === 0)).toEqual([]);
  });
});
