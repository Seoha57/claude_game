// 처음 온 사람에게 권하는 직업 (2026-12-29)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderCharacterSelect } from './character-select-ui';
import { RECOMMENDED_CLASS, STARTER_CLASSES } from '../class-unlocks';
import { setReleaseOverride } from '../release';

const order = (root: HTMLElement) => [...root.querySelectorAll('.cs-item')].map((i) => i.getAttribute('data-class'));
const stats = (totalWins: number, totalLosses: number) =>
  localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalWins, totalLosses, perCharacter: {} }));

describe('처음이라면 추천', () => {
  beforeEach(() => { localStorage.clear(); setReleaseOverride(4); });
  afterEach(() => { localStorage.clear(); setReleaseOverride('all'); });

  it('추천 직업은 처음부터 열려 있다', () => expect(STARTER_CLASSES).toContain(RECOMMENDED_CLASS));

  it('처음 온 사람에게는 맨 앞에, 골라진 채로, 표시와 함께 나온다', () => {
    const root = renderCharacterSelect(1, 0);
    expect(order(root).slice(0, 3)).toEqual(['priest', 'swordmaster', 'fighter']);
    expect(root.querySelector('.cs-item--active')!.getAttribute('data-class')).toBe('priest');
    expect(root.querySelectorAll('.cs-rec')).toHaveLength(1);
    expect(root.querySelector('.cs-tag-rec')!.textContent).toBe('처음이라면 추천');
    root.querySelector<HTMLElement>('.cs-item[data-class="fighter"]')!.click();
    expect(root.querySelector('.cs-tag-rec')).toBeNull(); // 다른 직업의 설명에는 없다
  });
  it('졌어도 아직 못 깼으면 남고, 마지막에 고른 직업은 지킨다', () => {
    stats(0, 3);
    localStorage.setItem('dod_last_class', 'fighter');
    const root = renderCharacterSelect(1, 0);
    expect(root.querySelector('.cs-rec')).toBeTruthy();
    expect(root.querySelector('.cs-item--active')!.getAttribute('data-class')).toBe('fighter');
  });
  it('한 번 깨면 사라지고 원래 순서로 돌아간다', () => {
    stats(1, 3);
    const root = renderCharacterSelect(1, 0);
    expect(root.querySelector('.cs-rec')).toBeNull();
    expect(order(root)[0]).toBe('swordmaster');
  });
});
