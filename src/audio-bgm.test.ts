// 배경음악 (2026-12-18): 기본 켜짐, 직접 고른 값은 지킨다, 챕터 곡
import { describe, it, expect, beforeEach, vi } from 'vitest';

beforeEach(() => { localStorage.clear(); vi.resetModules(); });

describe('배경음악', () => {
  it('처음이면 켜져 있다', async () => {
    const a = await import('./audio');
    expect(a.getBgmMuted()).toBe(false);
  });
  it('예전 기본값(꺼짐)이 저장돼 있어도 직접 고른 적이 없으면 켠다', async () => {
    localStorage.setItem('dod_audio', JSON.stringify({ muted: false, volume: 0.3, bgmMuted: true, bgmVolume: 0.35 }));
    const a = await import('./audio');
    expect(a.getBgmMuted()).toBe(false);
    expect(a.getVolume()).toBe(0.3);
  });
  it('직접 끈 사람은 꺼진 채로, 다시 켜도 기억한다', async () => {
    localStorage.setItem('dod_audio', JSON.stringify({ muted: false, volume: 0.5, bgmMuted: true, bgmVolume: 0.35, bgmChosen: true }));
    const a = await import('./audio');
    expect(a.getBgmMuted()).toBe(true);
    a.setBgmMuted(false);
    expect(JSON.parse(localStorage.getItem('dod_audio')!)).toMatchObject({ bgmMuted: false, bgmChosen: true });
  });
  it('끄기를 누르면 고른 것으로 남는다', async () => {
    const a = await import('./audio');
    a.setBgmMuted(true);
    vi.resetModules();
    const b = await import('./audio');
    expect(b.getBgmMuted()).toBe(true);
  });
  it('챕터 곡: 2~4챕터 전투·지도는 따로, 없는 곡은 기본으로', async () => {
    const { trackKeyFor } = await import('./audio');
    expect(trackKeyFor('combat', 1)).toBe('combat');
    expect(trackKeyFor('combat', 2)).toBe('combat:2');
    expect(trackKeyFor('combat', 4)).toBe('combat:4');
    expect(trackKeyFor('map', 3)).toBe('map:3');
    expect(trackKeyFor('boss', 2)).toBe('boss');
    expect(trackKeyFor('boss', 4)).toBe('boss:4');
    expect(trackKeyFor('shop', 3)).toBe('shop');
    expect(trackKeyFor('combat')).toBe('combat');
  });
});
