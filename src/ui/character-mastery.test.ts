// 캐릭터 선택의 "숙련 점수 얻는 법" — 셈은 stats.ts getMastery와 같아야 하고, 이 직업의 내역을 보여 준다.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setLang } from '../i18n';
import { getMastery } from '../stats';

beforeEach(() => { localStorage.clear(); setLang('ko'); });
afterEach(() => setLang('ko'));

function seed() {
  // 검사: 일반 엔딩 3번(그중 진엔딩 1번), A2까지 깸 → 3 + 2 + 3 = 8점, Lv.3 달인
  localStorage.setItem('dod_stats', JSON.stringify({
    version: 1, totalWins: 3, totalLosses: 0,
    perCharacter: { swordmaster: { runs: 4, wins: 3, trueWins: 1, losses: 1, bestAscension: 2 } },
  }));
}

describe('숙련 점수 설명', () => {
  it('내역이 점수와 맞는다', () => {
    seed();
    const m = getMastery('swordmaster');
    expect(m.points).toBe(m.wins + m.trueWins * 2 + m.bestAscension + 1);
    expect(m.points).toBe(8);
    expect(m.level).toBe(3);
  });

  it('캐릭터 선택에 얻는 법과 이 직업의 내역이 나온다 (두 언어)', async () => {
    seed();
    const { renderCharacterSelect } = await import('./character-select-ui');
    const root = renderCharacterSelect(0, 0);
    (root.querySelector('.cs-item[data-class="swordmaster"]') as HTMLElement).click();
    const scr = document.body.querySelector('.character-select-screen') ?? root;
    const how = scr.querySelector('.cs-mastery-how')!;
    expect(how).toBeTruthy();
    expect(how.textContent).toContain('3챕터 보스');
    expect(how.textContent).toContain('3번');
    expect(how.textContent).toContain('A2 → 3점');
    expect(how.textContent).toContain('전설 15');

    setLang('en');
    const en = renderCharacterSelect(0, 0);
    (en.querySelector('.cs-item[data-class="swordmaster"]') as HTMLElement).click();
    const enScr = document.body.querySelector('.character-select-screen') ?? en;
    const enHow = enScr.querySelector('.cs-mastery-how')!;
    expect(enHow.textContent).toContain('How to earn mastery');
    expect(enHow.textContent).not.toMatch(/[가-힣]/);
  });
});
