// 주간 업데이트 일정 (release.ts) — 출시엔 직업 셋·A0~A5, 안 나온 건 실루엣·"?"로.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  RELEASES, LAUNCH_AT, scheduledStage, setReleaseOverride, isClassReleased, isModeReleased,
  releasedMaxAscension, scheduledClasses, classReleaseLabel, ALL_CONTENT_KEY,
} from './release';
import { isClassUnlocked } from './class-unlocks';
import { isModeUnlocked, modeLockText } from './mode-unlocks';
import { getUnlockedMax, unlockAfterWin } from './ascension';
import { getDailySetup } from './daily';
import { setLang } from './i18n';
import { ALL_CLASSES } from './achievements';

beforeEach(() => { localStorage.clear(); setReleaseOverride(0); setLang('ko'); });
afterEach(() => { setReleaseOverride('all'); setLang('ko'); });

describe('출시 일정', () => {
  it('일정에 열 직업이 한 번씩 다 있고, 등반은 A10까지 간다', () => {
    const classes = RELEASES.flatMap((r) => r.classes ?? []);
    expect([...classes].sort()).toEqual([...ALL_CLASSES].sort());
    expect(Math.max(...RELEASES.map((r) => r.maxAscension ?? 0))).toBe(10);
    expect(RELEASES.flatMap((r) => r.modes ?? []).sort()).toEqual(['challenge', 'daily', 'endless', 'leaderboard', 'tower']);
  });

  it('출시일이 없거나 그 전이면 1주차, 그 뒤로 7일마다 한 단계', () => {
    if (LAUNCH_AT === null) expect(scheduledStage(Date.UTC(2030, 0, 1))).toBe(0);
    else {
      const l = Date.parse(LAUNCH_AT);
      expect(scheduledStage(l - 1)).toBe(0);
      expect(scheduledStage(l + 6.9 * 86_400_000)).toBe(0);
      expect(scheduledStage(l + 7 * 86_400_000)).toBe(1);
      expect(scheduledStage(l + 365 * 86_400_000)).toBe(RELEASES.length - 1);
    }
  });

  it('1주차: 검사·격투가·성직자만, 해 본 적이 있어도 안 나온 직업은 잠긴다', () => {
    expect(isClassUnlocked('swordmaster')).toBe(true);
    expect(isClassUnlocked('fighter')).toBe(true);
    expect(isClassUnlocked('priest')).toBe(true);
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalWins: 30, totalLosses: 30, perCharacter: { blood_mage: { runs: 5 } } }));
    expect(isClassReleased('gunner')).toBe(false);
    expect(isClassUnlocked('gunner')).toBe(false);
    expect(isClassUnlocked('blood_mage')).toBe(false);
    setReleaseOverride(1);
    expect(isClassUnlocked('gunner')).toBe(true); // 나오면 원래 조건(런 1번)대로
  });

  it('등반은 A5까지 — 얻은 단계는 남아 있다가 나오는 주에 열린다', () => {
    localStorage.setItem('dod_ascension', '5');
    expect(releasedMaxAscension()).toBe(5);
    expect(getUnlockedMax()).toBe(5);
    expect(unlockAfterWin(5)).toBe(0); // "A6 해금!"을 띄우지 않는다
    expect(getUnlockedMax()).toBe(5);
    setReleaseOverride(1);
    expect(getUnlockedMax()).toBe(6);
  });

  it('무한 던전·시련의 탑은 A3을 깼어도 나오기 전엔 잠기고 "다음 업데이트"·"곧 추가"로 보인다', () => {
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalWins: 5, totalLosses: 0, perCharacter: { priest: { bestAscension: 5 } } }));
    expect(isModeUnlocked('daily')).toBe(true);
    expect(isModeReleased('endless')).toBe(false);
    expect(isModeUnlocked('tower')).toBe(false);
    setReleaseOverride(1);
    if (LAUNCH_AT === null) {
      expect(modeLockText('endless')).toBe('다음 업데이트에 추가');
      expect(modeLockText('tower')).toBe('곧 추가');
    }
    setReleaseOverride(4);
    expect(isModeUnlocked('tower')).toBe(true);
  });

  it('오늘의 도전은 그날 나와 있던 직업만 (덮어쓰기와 상관없이 일정대로)', () => {
    setReleaseOverride('all');
    for (let d = 1; d <= 20; d++) {
      const date = `2027-01-${String(d).padStart(2, '0')}`;
      const [y, m, dd] = date.split('-').map(Number);
      expect(scheduledClasses(Date.UTC(y, m - 1, dd))).toContain(getDailySetup(date).character);
    }
  });

  it('자동 점검 깃발을 세우면 전부 열린다', () => {
    setReleaseOverride(null);
    localStorage.setItem(ALL_CONTENT_KEY, '1');
    expect(isClassReleased('blood_mage')).toBe(true);
    expect(releasedMaxAscension()).toBe(10);
  });
});

describe('화면', () => {
  it('캐릭터 선택: 안 나온 직업은 실루엣·???·언제 나오는지, 시작 버튼 없음 (두 언어)', async () => {
    const { renderCharacterSelect } = await import('./ui/character-select-ui');
    const root = renderCharacterSelect(1, 0);
    const items = [...root.querySelectorAll('.cs-item')];
    expect(items.length).toBe(10);
    // 나온 셋이 앞에
    expect(items.slice(0, 3).map((i) => i.getAttribute('data-class')).sort()).toEqual(['fighter', 'priest', 'swordmaster']);
    const gunner = root.querySelector('.cs-item[data-class="gunner"]')!;
    expect(gunner.classList.contains('cs-item--unreleased')).toBe(true);
    expect(gunner.querySelector('.cs-silhouette')).toBeTruthy();
    expect(gunner.textContent).toContain('???');
    expect(gunner.textContent).not.toContain('총잡이');
    expect(gunner.textContent).toContain(classReleaseLabel('gunner'));
    (gunner as HTMLElement).click();
    const now = document.body.querySelector('.character-select-screen') ?? root;
    expect(now.querySelector('.cs-detail--unreleased')).toBeTruthy();
    expect(now.querySelector('button.cs-start-btn')).toBeNull();

    setLang('en');
    const en = renderCharacterSelect(1, 0);
    expect(en.querySelector('.cs-item[data-class="gunner"]')!.textContent).toMatch(/Coming/);
  });

  it('제목: 등반 A5까지 연 사람에게 "A6~" 안내, 무한 던전·탑 버튼은 물음표', async () => {
    localStorage.setItem('dod_ascension', '7');
    const { renderTitle } = await import('./ui/title-ui');
    const root = renderTitle();
    expect(root.querySelector('.asc-soon')?.textContent).toContain('A6~');
    expect(root.querySelector('.asc-soon-note')?.textContent).toContain('A6~A10');
    expect([...root.querySelectorAll('button')].some((b) => b.textContent?.includes('A7'))).toBe(false);
    const tower = [...root.querySelectorAll('button.mode-locked')].find((b) => b.textContent?.includes('시련의 탑'));
    expect(tower).toBeTruthy();
  });
});

describe('개발 서버', () => {
  it('dev.deck-of-dungeon.pages.dev 같은 미리보기 주소만 개발 서버로 본다', async () => {
    const { isDevChannel } = await import('./release');
    expect(isDevChannel('dev.deck-of-dungeon.pages.dev')).toBe(true);
    expect(isDevChannel('deck-of-dungeon.pages.dev')).toBe(false);
    expect(isDevChannel('localhost')).toBe(false);
    expect(isDevChannel('evil-deck-of-dungeon.pages.dev')).toBe(false);
  });
});

describe('개발 서버의 클라우드 저장', () => {
  it('개발 서버 주소에서는 클라우드에 올리지도 받지도 않는다 (운영 계정에 기록이 섞이지 않게)', async () => {
    vi.stubGlobal('location', { ...window.location, hostname: 'dev.deck-of-dungeon.pages.dev' });
    try {
      const sync = await import('./sync/sync');
      expect(await sync.pushFirebase()).toEqual({ error: 'dev_channel' });
      expect(await sync.pullFirebase()).toEqual({ changed: false });
      expect(await sync.pushSync()).toEqual({ error: 'dev_channel' });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
