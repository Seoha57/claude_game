// 안 나온 직업·모드·등반에 묶인 칭호·프레임은 목록에서 빠진다 (2026-12-11 — 1주차에 방패기사·음유시인 칭호가 보였다)
import { describe, it, expect, afterEach } from 'vitest';
import { visibleTitles } from './titles';
import { visibleFrames } from './card-frame';
import { RELEASES, setReleaseOverride } from './release';

describe('출시 전 칭호·프레임', () => {
  afterEach(() => setReleaseOverride('all'));

  it('1주차에는 나온 직업 칭호만, A10·무한·모든 직업 칭호는 없다', () => {
    setReleaseOverride(0);
    const ids = new Set(visibleTitles().map((x) => x.id));
    expect(['mastery_swordmaster', 'mastery_fighter', 'mastery_priest', 'climber'].every((id) => ids.has(id))).toBe(true);
    expect(['mastery_gunner', 'mastery_knight', 'mastery_bard', 'unbroken', 'endless', 'allrounder'].some((id) => ids.has(id))).toBe(false);
  });

  it('1주차에는 무한·탑·A7·A10·모든 직업 프레임이 없다', () => {
    setReleaseOverride(0);
    const ids = new Set(visibleFrames().map((f) => f.id));
    expect(['default', 'bronze', 'ruby', 'amethyst', 'dawn'].every((id) => ids.has(id as never))).toBe(true);
    expect(['sapphire', 'abyss', 'spire', 'zenith', 'crimson', 'celestial', 'emerald', 'crown'].some((id) => ids.has(id as never))).toBe(false);
  });

  it('마지막 주차에는 전부 보인다', async () => {
    setReleaseOverride(RELEASES.length - 1);
    const { TITLES } = await import('./titles');
    const { FRAMES } = await import('./card-frame');
    expect(visibleTitles().length).toBe(TITLES.length);
    expect(visibleFrames().length).toBe(FRAMES.length);
  });
});
