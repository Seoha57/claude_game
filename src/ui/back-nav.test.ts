// 안드로이드 뒤로 가기 (2026-12-02) — 화면마다 무엇을 하는지.
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, setScreen, getScreen, getRunOrNull } from '../state';
import { handleBack } from './back-nav';

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; });

async function show() {
  const { render } = await import('./router');
  render();
}

describe('뒤로 가기', () => {
  it('열린 창이 있으면 그 창부터 닫는다', async () => {
    setScreen('title'); await show();
    const { openDeckOverlay } = await import('./deck-overlay');
    startNewRun(1, 0, 'thief');
    setScreen('map'); await show();
    openDeckOverlay(getRun().player.deck);
    expect(document.querySelector('.card-list-overlay')).not.toBeNull();
    expect(handleBack()).toBe('handled');
    expect(document.querySelector('.card-list-overlay')).toBeNull();
    expect(getScreen()).toBe('map');
  });

  it('"← …" 버튼이 있는 화면은 그 버튼 (도감 → 제목)', async () => {
    setScreen('codex'); await show();
    handleBack();
    expect(getScreen()).toBe('title');
  });

  it('지도에서는 제목으로 (런은 남는다), 전투 중에는 나가지 않는다', async () => {
    startNewRun(2, 0, 'gunner');
    setScreen('map'); await show();
    handleBack();
    expect(getScreen()).toBe('title');
    expect(getRunOrNull()).not.toBeNull();
    const { startCombat } = await import('../combat/combat');
    const { setCombat } = await import('../state');
    setCombat(startCombat(getRun().player, ['jaw_worm'], 1));
    setScreen('combat'); await show();
    expect(handleBack()).toBe('handled');
    expect(getScreen()).toBe('combat');
    expect(document.querySelector('.back-toast')?.textContent).toContain('나갈 수 없습니다');
  });

  it('제목 화면은 2초 안에 두 번 눌러야 종료', async () => {
    setScreen('title'); await show();
    expect(handleBack(10_000)).toBe('handled');
    expect(document.querySelector('.back-toast')).not.toBeNull();
    expect(handleBack(13_000)).toBe('handled'); // 3초 뒤 — 다시 처음
    expect(handleBack(14_000)).toBe('exit');
  });
});
