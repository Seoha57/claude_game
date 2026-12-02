// 2026-12-02: 새 모드는 기본 던전을 깨야 열린다 — A0: 오늘의 도전·챌린지·리더보드, A3: 시련의 탑·무한 던전.
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, setScreen } from './state';
import { isModeUnlocked, MODE_UNLOCK_ASC } from './mode-unlocks';

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; });

function win(asc: number) {
  startNewRun(77, asc, 'gunner');
  getRun().chapter = 3;
  setScreen('win');
}

describe('모드 해금', () => {
  it('처음에는 전부 잠겨 있고, A0을 깨면 셋, A3을 깨면 탑·무한 던전까지', () => {
    expect(Object.keys(MODE_UNLOCK_ASC).filter((m) => isModeUnlocked(m as never))).toEqual([]);
    win(0);
    expect(isModeUnlocked('daily') && isModeUnlocked('challenge') && isModeUnlocked('leaderboard')).toBe(true);
    expect(isModeUnlocked('tower') || isModeUnlocked('endless')).toBe(false);
    win(3);
    expect(isModeUnlocked('tower') && isModeUnlocked('endless')).toBe(true);
  });

  it('제목 화면: 잠긴 모드는 자물쇠 버튼, 누르면 조건이 뜬다', async () => {
    const { renderTitle } = await import('./ui/title-ui');
    let root = renderTitle();
    const locked = [...root.querySelectorAll<HTMLButtonElement>('.mode-locked')];
    expect(locked.map((b) => b.textContent?.trim())).toEqual(['오늘의 도전', '챌린지 모드', '시련의 탑', '리더보드']);
    locked[2].click();
    expect(root.querySelector('.mode-lock-note')?.textContent).toContain('A3');
    win(0);
    root = renderTitle();
    expect([...root.querySelectorAll('.mode-locked')].map((b) => b.textContent?.trim())).toEqual(['시련의 탑']);
  });

  it('A3 전 승리 화면: 무한 던전 버튼은 잠겨 있고 덱 저장도 없다. A3을 깬 그 런부터 열린다', async () => {
    const { renderWin } = await import('./ui/end-ui');
    win(1);
    let root = renderWin();
    expect(root.querySelector('.mode-locked')?.textContent).toContain('A3');
    expect(root.querySelector('.deck-save-btn')).toBeNull();
    win(3);
    root = renderWin();
    expect(root.querySelector('.mode-locked')).toBeNull();
    expect(root.querySelector('.deck-save-btn')).not.toBeNull();
  });
});
