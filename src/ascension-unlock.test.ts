// 2026-12-02 제보: A4를 깨고 진엔딩에 도전하다 죽었더니 A5가 안 열렸다.
// 해금이 승리 화면을 그릴 때만 일어났기 때문 — 진엔딩 도전은 승리 화면을 안 거친다.
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, setScreen } from './state';
import { getUnlockedMax } from './ascension';
import { loadStats } from './stats';

beforeEach(() => localStorage.clear());

function clearChapter3(asc: number) {
  startNewRun(77, asc, 'gunner');
  getRun().chapter = 3;
}

describe('등반 해금', () => {
  it('진엔딩에 도전하다 죽어도 다음 등반이 열리고, 패배 화면에 알린다', async () => {
    localStorage.setItem('dod_ascension', '4');
    clearChapter3(4);
    setScreen('true_ending_choice'); // 3챕터 보스를 깨고 열쇠 셋으로 진엔딩 도전
    expect(getUnlockedMax()).toBe(5);
    setScreen('lose');
    expect(getUnlockedMax()).toBe(5);
    const { renderLose } = await import('./ui/end-ui');
    expect(renderLose().textContent).toContain('A5');
  });

  it('승리 화면도 한 번만 연다 (다시 그려도 두 단계가 열리지 않는다)', async () => {
    localStorage.setItem('dod_ascension', '2');
    clearChapter3(2);
    setScreen('win');
    const { renderWin } = await import('./ui/end-ui');
    renderWin(); renderWin();
    expect(getUnlockedMax()).toBe(3);
    expect(renderWin().textContent).toContain('A3');
  });

  it('낮은 등반을 깨면 열리지 않는다', () => {
    localStorage.setItem('dod_ascension', '5');
    clearChapter3(1);
    setScreen('win');
    expect(getUnlockedMax()).toBe(5);
    expect(getRun().unlockedAscension).toBeUndefined();
  });

  it('예전 버그로 놓친 해금은 통계(직업별 최고 클리어 등반)에서 되찾는다', () => {
    localStorage.setItem('dod_ascension', '4');
    const s = loadStats();
    s.perCharacter.thief.bestAscension = 4; // A4는 깼는데 해금 값은 4에 멈춰 있던 상태
    localStorage.setItem('dod_stats', JSON.stringify(s));
    expect(getUnlockedMax()).toBe(5);
  });

  it('10이 끝이다', () => {
    localStorage.setItem('dod_ascension', '10');
    clearChapter3(10);
    setScreen('win');
    expect(getUnlockedMax()).toBe(10);
  });
});
