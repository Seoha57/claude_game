// 안드로이드 뒤로 가기 (2026-12-02) — 화면마다 무엇을 하는지.
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, setScreen, getScreen, getRunOrNull } from '../state';
import { handleBack } from './back-nav';
import { CACHE_KEY } from '../account';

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

  it('처음 켜서 뜬 계정 화면은 첫 화면 — 두 번 눌러 종료 (2026-12-07)', async () => {
    const { openAccount } = await import('./account-ui');
    openAccount('title'); await show();
    expect(handleBack(20_000)).toBe('handled');
    expect(document.querySelector('.back-toast')?.textContent).toContain('한 번 더');
    expect(handleBack(21_000)).toBe('exit');
    expect(getScreen()).toBe('account');
  });

  it('계정 화면을 제목에서 열었으면 뒤로 가기는 "나중에"처럼 제목으로', async () => {
    localStorage.setItem('dod_account_seen', '1');
    const { openAccount } = await import('./account-ui');
    openAccount('title'); await show();
    handleBack(30_000);
    expect(getScreen()).toBe('title');
  });

  it('게스트로 들어와 닉네임이 없으면 돌아가기 버튼도 뒤로 가기도 없다 (2026-12-07)', async () => {
    localStorage.setItem('dod_account_seen', '1');
    localStorage.setItem(CACHE_KEY, JSON.stringify({ uid: 'g1', kind: 'anonymous', nickname: null }));
    const { openAccount } = await import('./account-ui');
    openAccount('title'); await show();
    expect([...document.querySelectorAll('#app button')].some((b) => b.textContent?.includes('돌아가기'))).toBe(false);
    expect(handleBack(40_000)).toBe('handled');
    expect(handleBack(40_500)).toBe('handled');
    expect(getScreen()).toBe('account');
    expect(document.querySelector('.back-toast')?.textContent).toContain('닉네임');

    localStorage.setItem(CACHE_KEY, JSON.stringify({ uid: 'g1', kind: 'anonymous', nickname: '용사' }));
    await show();
    handleBack(50_000);
    expect(getScreen()).toBe('title');
  });
});
