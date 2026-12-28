// 별점 부탁 (2026-12-28) — 앱에서, 정식 출시 뒤, 처음 깬 다음 한 번만
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { shouldAskRating } from './rate-app';
import { OFFICIAL_LAUNCH_AT } from './release';
import { renderTitle } from './ui/title-ui';

const native = (on: boolean) => { (window as unknown as { Capacitor?: unknown }).Capacitor = on ? { isNativePlatform: () => true } : undefined; };
const wins = (n: number) => localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalWins: n, totalRuns: 5, totalLosses: 4, perCharacter: {} }));
const T = OFFICIAL_LAUNCH_AT + 1000;

describe('별점 부탁', () => {
  beforeEach(() => { localStorage.clear(); native(true); });
  afterEach(() => { native(false); vi.useRealTimers(); });

  it('깬 적이 있을 때만, 웹·출시 전에는 안 묻는다', () => {
    wins(0); expect(shouldAskRating(T)).toBe(false);
    wins(1); expect(shouldAskRating(T)).toBe(true);
    expect(shouldAskRating(OFFICIAL_LAUNCH_AT - 1)).toBe(false);
    native(false); expect(shouldAskRating(T)).toBe(false);
  });
  it('제목 화면에 뜨고, "괜찮아요"를 누르면 다시 안 뜬다', () => {
    vi.useFakeTimers({ now: T });
    wins(1);
    const title = renderTitle();
    title.querySelector<HTMLElement>('.rate-app .app-update-later')!.click();
    expect(title.querySelector('.rate-app')).toBeNull();
    expect(renderTitle().querySelector('.rate-app')).toBeNull();
  });
});
