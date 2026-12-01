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
