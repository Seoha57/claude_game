// 첫 판을 따라가며 고친 것 (2026-12-29): 화면 아래에 붙은 버튼 줄, 패배 문구, 제목의 직업 수
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderCharacterSelect } from './character-select-ui';
import { renderLose } from './end-ui';
import { renderTitle } from './title-ui';
import { startNewRun, getRun, setScreen, getScreen } from '../state';
import { handleBack } from './back-nav';
import { killerNames } from '../combat/foes';
import { enemyName } from '../content/enemies';
import { setLang, tNames } from '../i18n';
import { setReleaseOverride } from '../release';

describe('버튼 줄', () => {
  it('캐릭터 선택: 시작과 뒤로가 마지막 줄에 — 안 나온 직업을 골라도', () => {
    setReleaseOverride(0);
    const root = renderCharacterSelect(1, 0);
    expect(root.lastElementChild!.className).toBe('action-bar');
    expect(root.querySelector('.action-bar > button.cs-start-btn')).toBeTruthy();
    root.querySelector<HTMLElement>('.cs-item--unreleased')!.click();
    expect(root.lastElementChild!.querySelector('.cs-start-locked')).toBeTruthy();
    setReleaseOverride('all');
  });
  it('패배 화면: 다시와 제목으로가 마지막 줄에', () => {
    startNewRun(9, 0, 'priest');
    const bar = renderLose().lastElementChild!;
    expect(bar.className).toBe('action-bar');
    expect(bar.querySelector('.again-btn')).toBeTruthy();
    expect(bar.textContent).toContain('제목 화면으로');
  });
});

describe('패배 문구', () => {
  afterEach(() => setLang('ko'));
  const lose = (ids: string[]) => {
    startNewRun(9, 0, 'priest');
    getRun().combatEnemyDefIds = ids;
    return renderLose().querySelector('.lose-killer')?.textContent;
  };
  it('같은 적은 묶고, 전장 물체와 보물 고블린은 뺀다', () => {
    const jaw = enemyName('jaw_worm');
    expect(lose(['jaw_worm', 'jaw_worm', 'powder_keg', 'treasure_goblin'])).toBe(`${jaw} ×2에게 쓰러졌다`);
    expect(lose(['jaw_worm', 'cultist'])).toBe(`${jaw} · ${enemyName('cultist')}에게 쓰러졌다`);
    expect(lose(['powder_keg'])).toBeUndefined();
  });
  it('영어로도, 저장해 둔 전적의 이름도', () => {
    const saved = killerNames(['jaw_worm', 'jaw_worm', 'cultist'], enemyName);
    setLang('en');
    expect(lose(['jaw_worm', 'jaw_worm'])).toBe(`${enemyName('jaw_worm')} ×2 defeated you`);
    expect(tNames(saved)).toBe(`${enemyName('jaw_worm')} ×2 · ${enemyName('cultist')}`);
  });
});

describe('나를 쓰러뜨린 적의 행동 보기', () => {
  afterEach(() => { setLang('ko'); document.body.innerHTML = ''; });
  it('적 종류마다 하나씩, 누르면 아직 못 잡은 적이라도 행동이 나오고 뒤로 가기는 창만 닫는다', () => {
    localStorage.clear();
    startNewRun(9, 0, 'priest');
    getRun().combatEnemyDefIds = ['jaw_worm', 'jaw_worm', 'cultist', 'powder_keg', 'treasure_goblin'];
    setScreen('lose');
    const app = document.body.appendChild(document.createElement('div'));
    app.id = 'app';
    app.appendChild(renderLose());
    const btns = document.querySelectorAll<HTMLElement>('.lose-foe');
    expect([...btns].map((b) => b.textContent)).toEqual([`${enemyName('jaw_worm')} 행동 보기`, `${enemyName('cultist')} 행동 보기`]);
    btns[1].click();
    expect(document.querySelector('.enemy-detail-name')!.textContent).toBe(enemyName('cultist'));
    expect(document.querySelectorAll('.edm-row').length).toBeGreaterThan(0);
    handleBack();
    expect(document.querySelector('.enemy-detail-overlay')).toBeNull();
    expect(getScreen()).toBe('lose');
  });
  it('적을 모르는 패배에는 버튼이 없다', () => {
    startNewRun(9, 0, 'priest');
    getRun().combatEnemyDefIds = [];
    expect(renderLose().querySelector('.lose-foes')).toBeNull();
  });
});

describe('제목의 직업 수', () => {
  beforeEach(() => { localStorage.clear(); setReleaseOverride(4); });
  afterEach(() => { localStorage.clear(); setReleaseOverride('all'); });
  it('처음부터 열린 셋도 센다', () => {
    const txt = renderTitle().querySelector('.title-progress')!.textContent!;
    expect(txt).toMatch(/직업 3\/\d/);
    expect(txt).toContain('0%');
  });
});
