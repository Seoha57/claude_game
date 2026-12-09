// 안드로이드 뒤로 가기 (2026-12-02) — 화면마다 무엇을 하는지.
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, setScreen, getScreen, getRunOrNull } from '../state';
import { handleBack, setExitAction } from './back-nav';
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

  it('제목 화면은 "게임을 종료할까요?" 창 — 종료를 눌러야 나가고, 뒤로 가기·취소·바깥은 닫기만 (2026-12-10)', async () => {
    let exits = 0;
    setExitAction(() => { exits++; });
    setScreen('title'); await show();
    const box = () => document.querySelector('.exit-confirm-overlay');
    expect(handleBack()).toBe('handled');
    expect(box()?.textContent).toContain('게임을 종료할까요?');
    expect(handleBack()).toBe('handled'); // 창이 떠 있으면 뒤로 가기는 닫기
    expect(box()).toBeNull();
    handleBack();
    (document.querySelector('.exit-cancel') as HTMLButtonElement).click();
    expect(box()).toBeNull();
    handleBack();
    box()!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(box()).toBeNull();
    expect(exits).toBe(0);
    handleBack();
    (document.querySelector('.exit-quit') as HTMLButtonElement).click();
    expect(exits).toBe(1);
    expect(getScreen()).toBe('title');
  });

  it('처음 켜서 뜬 계정 화면은 첫 화면 — 종료 확인 창 (2026-12-07)', async () => {
    const { openAccount } = await import('./account-ui');
    openAccount('title'); await show();
    expect(handleBack()).toBe('handled');
    expect(document.querySelector('.exit-confirm-overlay')).not.toBeNull();
    expect(getScreen()).toBe('account');
  });

  it('지도의 "← 제목으로" 버튼 — 런은 남아 이어하기로 돌아온다 (2026-12-10)', async () => {
    startNewRun(3, 0, 'swordmaster');
    setScreen('map'); await show();
    const btn = document.querySelector('.map-back') as HTMLButtonElement;
    expect(btn.textContent).toContain('제목으로');
    btn.click();
    expect(getScreen()).toBe('title');
    expect(getRunOrNull()).not.toBeNull();
  });

  it('도감의 "← 제목으로"는 맨 위 줄에 있다 (2026-12-10)', async () => {
    setScreen('codex'); await show();
    const back = [...document.querySelectorAll('.codex-screen button')].find((b) => b.textContent?.includes('제목으로'));
    expect(back?.closest('.codex-topbar')).not.toBeNull();
    expect(document.querySelector('.codex-screen')!.firstElementChild!.classList.contains('codex-topbar')).toBe(true);
  });

  it('계정 화면을 제목에서 열었으면 뒤로 가기는 "나중에"처럼 제목으로', async () => {
    localStorage.setItem('dod_account_seen', '1');
    const { openAccount } = await import('./account-ui');
    openAccount('title'); await show();
    handleBack();
    expect(getScreen()).toBe('title');
  });

  it('게스트로 들어와 닉네임이 없으면 돌아가기 버튼도 뒤로 가기도 없다 (2026-12-07)', async () => {
    localStorage.setItem('dod_account_seen', '1');
    localStorage.setItem(CACHE_KEY, JSON.stringify({ uid: 'g1', kind: 'anonymous', nickname: null }));
    const { openAccount } = await import('./account-ui');
    openAccount('title'); await show();
    expect([...document.querySelectorAll('#app button')].some((b) => b.textContent?.includes('돌아가기'))).toBe(false);
    expect(handleBack()).toBe('handled');
    expect(handleBack()).toBe('handled');
    expect(getScreen()).toBe('account');
    expect(document.querySelector('.back-toast')?.textContent).toContain('닉네임');

    localStorage.setItem(CACHE_KEY, JSON.stringify({ uid: 'g1', kind: 'anonymous', nickname: '용사' }));
    await show();
    handleBack();
    expect(getScreen()).toBe('title');
  });
});
