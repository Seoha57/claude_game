// 주간 업데이트 일정 (release.ts) — 출시엔 직업 셋·A0~A5, 안 나온 건 실루엣·"?"로.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  RELEASES, LAUNCH_AT, PRELAUNCH_STAGE, PRELAUNCH_OPENS, prelaunchStage, stageOpensAt, scheduledStage, setReleaseOverride, isClassReleased, isModeReleased,
  releasedMaxAscension, scheduledClasses, classReleaseLabel, ascensionReleaseLabel, ALL_CONTENT_KEY,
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

  it('출시일이 없거나 그 전이면 PRELAUNCH_STAGE, 그 뒤로 7일마다 한 단계 (미리 연 단계 아래로는 안 내려간다)', () => {
    if (LAUNCH_AT === null) expect(scheduledStage(Date.UTC(2030, 0, 1))).toBe(prelaunchStage(Date.UTC(2030, 0, 1)));
    else {
      const l = Date.parse(LAUNCH_AT);
      expect(scheduledStage(l - 1)).toBe(prelaunchStage(l - 1));
      expect(scheduledStage(l + 6.9 * 86_400_000)).toBe(Math.max(prelaunchStage(l + 6.9 * 86_400_000), 0));
      expect(scheduledStage(l + 7 * 86_400_000)).toBe(Math.max(prelaunchStage(l + 7 * 86_400_000), 1));
      expect(scheduledStage(l + 365 * 86_400_000)).toBe(RELEASES.length - 1);
    }
  });

  it('출시 전이라도 PRELAUNCH_OPENS 날짜가 되면 그 단계가 열리고, 그 전에는 날짜를 붙여 알린다', () => {
    for (const o of PRELAUNCH_OPENS) {
      const at = Date.parse(o.at);
      expect(prelaunchStage(at - 1)).toBeLessThan(o.stage);
      expect(prelaunchStage(at)).toBeGreaterThanOrEqual(o.stage);
      expect(stageOpensAt(o.stage)?.getTime()).toBe(at);
    }
    // 3주차(공학자)는 12-18 0시(한국)에 열린다 — 그 전 캐릭터 선택에는 날짜가 붙는다
    expect(PRELAUNCH_OPENS).toContainEqual({ stage: 2, at: '2026-12-18T00:00:00+09:00' });
    expect(RELEASES[2].classes).toContain('engineer');
    if (LAUNCH_AT === null) {
      const at = Date.parse('2026-12-18T00:00:00+09:00');
      expect(scheduledStage(at - 1)).toBe(PRELAUNCH_STAGE);
      expect(scheduledStage(at)).toBe(2);
      setReleaseOverride(1);
      expect(classReleaseLabel('engineer', at - 86_400_000)).toBe('12월 18일 추가');
    }
    // 4주차(마법사·A8~A10)는 12-25 0시 — 3주차가 열린 뒤 캐릭터 선택·등반에 날짜가 붙는다 (2026-12-18)
    expect(PRELAUNCH_OPENS).toContainEqual({ stage: 3, at: '2026-12-25T00:00:00+09:00' });
    expect(RELEASES[3].classes).toContain('magician');
    if (LAUNCH_AT === null) {
      const at = Date.parse('2026-12-25T00:00:00+09:00');
      expect(scheduledStage(at - 1)).toBe(2);
      expect(scheduledStage(at)).toBe(3);
      setReleaseOverride(2);
      expect(classReleaseLabel('magician', at - 86_400_000)).toBe('12월 25일 추가');
      expect(ascensionReleaseLabel(8, at - 86_400_000)).toBe('12월 25일 추가');
      expect(classReleaseLabel('thief', at - 86_400_000)).toBe('12월 31일 추가');
    }
    // 5주차(도적·시련의 탑)는 2026-12-31 0시 — 정식 출시와 같은 날 (2026-12-28)
    expect(PRELAUNCH_OPENS).toContainEqual({ stage: 4, at: '2026-12-31T00:00:00+09:00' });
    expect(RELEASES[4].classes).toContain('thief');
    if (LAUNCH_AT === null) {
      const at = Date.parse('2026-12-31T00:00:00+09:00');
      expect(scheduledStage(at - 1)).toBe(3);
      expect(scheduledStage(at)).toBe(4);
      setReleaseOverride(3);
      expect(classReleaseLabel('thief', at - 86_400_000)).toBe('12월 31일 추가');
      expect(classReleaseLabel('summoner', at - 86_400_000)).toBe('1월 7일 추가');
    }
    // 6주차(정령술사·새 유물)는 2027-01-07 0시
    expect(PRELAUNCH_OPENS).toContainEqual({ stage: 5, at: '2027-01-07T00:00:00+09:00' });
    expect(RELEASES[5].classes).toContain('summoner');
    if (LAUNCH_AT === null) {
      const at = Date.parse('2027-01-07T00:00:00+09:00');
      expect(scheduledStage(at - 1)).toBe(4);
      expect(scheduledStage(at)).toBe(5);
      setReleaseOverride(4);
      expect(classReleaseLabel('gambler', at - 86_400_000)).toBe('1월 14일 추가');
    }
    // 7주차(갬블러·새 이벤트)는 2027-01-14 0시
    expect(PRELAUNCH_OPENS).toContainEqual({ stage: 6, at: '2027-01-14T00:00:00+09:00' });
    expect(RELEASES[6].classes).toContain('gambler');
    if (LAUNCH_AT === null) {
      const at = Date.parse('2027-01-14T00:00:00+09:00');
      expect(scheduledStage(at - 1)).toBe(5);
      expect(scheduledStage(at)).toBe(6);
      setReleaseOverride(5);
      expect(classReleaseLabel('blood_mage', at - 86_400_000)).toBe('1월 21일 추가');
    }
    // 8~16주차도 매주 목요일 0시 (2026-12-30에 정함)
    for (const [stage, at] of [[7, '2027-01-21'], [8, '2027-01-28'], [9, '2027-02-04'],
      [10, '2027-02-11'], [11, '2027-02-18'], [12, '2027-02-25'], [13, '2027-03-04'], [14, '2027-03-11'], [15, '2027-03-18']] as const) {
      expect(PRELAUNCH_OPENS).toContainEqual({ stage, at: `${at}T00:00:00+09:00` });
      if (LAUNCH_AT !== null) continue;
      const ms = Date.parse(`${at}T00:00:00+09:00`);
      expect(scheduledStage(ms - 1)).toBe(stage - 1);
      expect(scheduledStage(ms)).toBe(stage);
    }
    expect(RELEASES[7].classes).toContain('blood_mage');
    expect(RELEASES[8].classes).toContain('knight');
    expect(RELEASES[9].enemies).toContain('clockwork_warden');
    expect(RELEASES[10].cards).toContain('quick_draw');
    expect(RELEASES[11].dailyRules).toContain('gold_rush');
    expect(RELEASES[12].classes).toContain('bard');
    expect(RELEASES[13].altStarts).toBe(true);
    expect(RELEASES[14].regions).toBe(true);
    expect(RELEASES[15].enemies).toContain('nameless_king');
    expect(PRELAUNCH_OPENS[PRELAUNCH_OPENS.length - 1].stage).toBe(RELEASES.length - 1); // 만들어 둔 것은 모두 날짜가 있다
    if (LAUNCH_AT === null) {
      const at = Date.parse('2027-01-28T00:00:00+09:00');
      setReleaseOverride(8);
      expect(classReleaseLabel('bard', at)).toBe('2월 25일 추가');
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

  it('무한 던전·시련의 탑은 A3을 깼어도 나오기 전엔 잠기고 여는 날짜·"곧 추가"로 보인다', () => {
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalWins: 5, totalLosses: 0, perCharacter: { priest: { bestAscension: 5 } } }));
    expect(isModeUnlocked('daily')).toBe(true);
    expect(isModeReleased('endless')).toBe(false);
    expect(isModeUnlocked('tower')).toBe(false);
    setReleaseOverride(1);
    if (LAUNCH_AT === null) {
      expect(modeLockText('endless')).toBe('12월 18일 추가'); // PRELAUNCH_OPENS
      expect(modeLockText('tower')).toBe('12월 31일 추가');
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
    expect(items.length).toBe(12);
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

describe('새 업데이트 알림', () => {
  it('처음 켠 사람에게는 알리지 않고, 다음 주에 새로 열린 것만 알린다', async () => {
    const { pendingUpdateNews, markUpdateSeen, SEEN_STAGE_KEY } = await import('./release');
    expect(pendingUpdateNews()).toBeNull();
    expect(localStorage.getItem(SEEN_STAGE_KEY)).toBe('0');
    setReleaseOverride(1);
    expect(pendingUpdateNews()).toEqual({ classes: ['gunner'], modes: [], ascension: { from: 6, to: 7 }, enemies: [], relics: [], events: [], cards: [], dailyRules: [], altStarts: false, regions: false, balance: [] });
    markUpdateSeen();
    expect(pendingUpdateNews()).toBeNull();
  });

  it('밸런스 조정: 안 본 묶음만 한 번, 지난번에 이미 있던 직업의 카드와 나와 있는 유물만', async () => {
    const { pendingUpdateNews, markUpdateSeen, SEEN_STAGE_KEY, SEEN_PATCH_KEY } = await import('./release');
    const { PATCH_NOTES } = await import('./content/patch-notes');
    localStorage.setItem(SEEN_STAGE_KEY, '0');
    setReleaseOverride(1);
    const ids = pendingUpdateNews()!.balance.map((c) => c.id);
    expect(ids).toContain('iron_will');
    expect(ids).toContain('flex');            // 검사 — 1주차부터
    expect(ids).not.toContain('g_booster');   // 총잡이 — 이번에 처음 나와서 바뀌기 전을 모른다
    expect(ids).not.toContain('m_disenchant'); // 마법사 — 아직 안 나옴
    markUpdateSeen();
    expect(localStorage.getItem(SEEN_PATCH_KEY)).toBe(PATCH_NOTES[PATCH_NOTES.length - 1].id);
    expect(pendingUpdateNews()).toBeNull();
    // 주차는 그대로인데 조정만 있어도 알린다
    localStorage.removeItem(SEEN_PATCH_KEY);
    const n = pendingUpdateNews()!;
    expect(n.classes).toEqual([]);
    expect(n.balance.length).toBeGreaterThan(0);
  });

  it('여러 묶음에 걸쳐 바뀐 것은 한 줄 — 가장 오래된 바뀌기 전에서 지금으로', async () => {
    const { pendingUpdateNews, SEEN_STAGE_KEY, SEEN_PATCH_KEY } = await import('./release');
    localStorage.setItem(SEEN_STAGE_KEY, '0');
    localStorage.setItem(SEEN_PATCH_KEY, '2026-12-15-cards-2');
    setReleaseOverride(1);
    const bal = pendingUpdateNews()!.balance;
    const sword = bal.filter((c) => c.kind === 'class' && c.id === 'swordmaster');
    expect(sword).toHaveLength(1);
    expect(sword[0].beforeHp).toBe(76); // 12-16 첫 묶음 76→80, 둘째 80→85
    const keys = bal.map((c) => `${c.kind}:${c.id}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('밸런스 조정의 바뀌기 전 설명이 영어로 옮겨지고, 가리키는 카드·유물이 있다', async () => {
    const { PATCH_NOTES } = await import('./content/patch-notes');
    const { tDesc } = await import('./i18n-desc');
    const { setLang } = await import('./i18n');
    const { CARD_DEFS } = await import('./content/cards');
    const { RELIC_DEFS } = await import('./content/relics');
    setLang('en');
    try {
      for (const c of PATCH_NOTES.flatMap((p) => p.balance)) {
        if (c.kind === 'class') { expect(c.beforeHp, c.id).toBeGreaterThan(0); continue; }
        expect(c.kind === 'card' ? CARD_DEFS[c.id] : RELIC_DEFS[c.id], c.id).toBeTruthy();
        expect(tDesc(c.before), c.id).not.toMatch(/[가-힣]/);
      }
    } finally { setLang('ko'); }
  });

  it('몇 주 만에 들어오면 그 사이 것을 모아서', async () => {
    const { pendingUpdateNews, SEEN_STAGE_KEY } = await import('./release');
    localStorage.setItem(SEEN_STAGE_KEY, '0');
    setReleaseOverride(4);
    const n = pendingUpdateNews()!;
    expect(n.classes).toEqual(['gunner', 'engineer', 'magician', 'thief']);
    expect(n.modes).toEqual(['endless', 'tower']);
    expect(n.ascension).toEqual({ from: 6, to: 10 });
  });

  it('전부 연 상태(개발 서버·자동 점검)에서는 알리지도 적지도 않는다', async () => {
    const { pendingUpdateNews, SEEN_STAGE_KEY } = await import('./release');
    setReleaseOverride('all');
    expect(pendingUpdateNews()).toBeNull();
    expect(localStorage.getItem(SEEN_STAGE_KEY)).toBeNull();
  });

  it('제목 카드: 새 직업 이름·여는 조건, 확인을 누르면 사라진다 (두 언어)', async () => {
    const { SEEN_STAGE_KEY } = await import('./release');
    localStorage.setItem(SEEN_STAGE_KEY, '0');
    setReleaseOverride(2);
    const { renderTitle } = await import('./ui/title-ui');
    const root = renderTitle();
    const card = root.querySelector('.update-news')!;
    expect(card.textContent).toContain('총잡이');
    expect(card.textContent).toContain('공학자');
    expect(card.textContent).toContain('무한 던전');
    expect(card.textContent).toContain('A6~A7');
    (card.querySelector('.update-news-ok') as HTMLElement).click();
    expect(root.querySelector('.update-news')).toBeNull();
    expect(localStorage.getItem(SEEN_STAGE_KEY)).toBe('2');

    localStorage.setItem(SEEN_STAGE_KEY, '1');
    setLang('en');
    const en = renderTitle().querySelector('.update-news')!;
    expect(en.textContent).toContain('Engineer');
    expect(en.textContent).not.toMatch(/[가-힣]/);
  });

  it('캐릭터 선택: 새로 나와서 열렸는데 안 해 본 직업에 NEW', async () => {
    setReleaseOverride(1);
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalWins: 0, totalLosses: 3, perCharacter: { swordmaster: { runs: 3 } } }));
    const { renderCharacterSelect } = await import('./ui/character-select-ui');
    let root = renderCharacterSelect(1, 0);
    expect(root.querySelector('.cs-item[data-class="gunner"] .cs-new')).toBeTruthy();
    expect(root.querySelector('.cs-item[data-class="fighter"] .cs-new')).toBeNull(); // 출시 때부터 있던 직업
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, totalWins: 0, totalLosses: 4, perCharacter: { swordmaster: { runs: 3 }, gunner: { runs: 1 } } }));
    root = renderCharacterSelect(1, 0);
    expect(root.querySelector('.cs-item[data-class="gunner"] .cs-new')).toBeNull();
  });
});

describe('10주차 새 적 (2026-12-08)', () => {
  const stageOf = () => RELEASES.findIndex((r) => r.enemies?.includes('bog_witch'));

  it('나오기 전에는 조우 표가 예전 그대로(같은 배열)고, 도감 완성 수에도 안 든다', async () => {
    const { releasedEncounters, isEnemyReleased } = await import('./release');
    const { NORMAL_ENCOUNTERS, ELITE_ENCOUNTERS, ENEMY_DEFS } = await import('./content/enemies');
    const { totalEnemies } = await import('./achievements');
    const { endlessEncounterTable } = await import('./run/rules');
    setReleaseOverride(stageOf() - 1);
    expect(isEnemyReleased('bog_witch')).toBe(false);
    expect(isEnemyReleased('jaw_worm')).toBe(true);
    const normal = releasedEncounters(NORMAL_ENCOUNTERS);
    expect(normal.flat()).not.toContain('bat_swarm');
    expect(releasedEncounters(ELITE_ENCOUNTERS).flat()).not.toContain('bog_witch');
    for (let w = 1; w <= 40; w++) expect(endlessEncounterTable(w).flat()).not.toContain('slime_lord');
    const scheduled = RELEASES.flatMap((r) => r.enemies ?? []);
    expect(totalEnemies()).toBe(Object.keys(ENEMY_DEFS).length - scheduled.length);
  });

  it('나온 주부터 조우 표·도감에 들어가고, 제목 카드에 새 적 수·엘리트 수가 뜬다', async () => {
    const { releasedEncounters, SEEN_STAGE_KEY, pendingUpdateNews } = await import('./release');
    const { ELITE_ENCOUNTERS } = await import('./content/enemies');
    const { totalEnemies } = await import('./achievements');
    localStorage.setItem(SEEN_STAGE_KEY, String(stageOf() - 1));
    setReleaseOverride(stageOf());
    expect(releasedEncounters(ELITE_ENCOUNTERS)).toBe(ELITE_ENCOUNTERS);
    const { ENEMY_DEFS } = await import('./content/enemies');
    // 그 뒤 주차에 나오는 적(11주차 카드처럼 적이 아닌 주는 상관없고, 나중에 적을 더 넣으면)은 아직 안 센다
    const later = RELEASES.slice(stageOf() + 1).flatMap((r) => r.enemies ?? []);
    expect(totalEnemies()).toBe(Object.keys(ENEMY_DEFS).length - later.length);
    expect(pendingUpdateNews()!.enemies).toContain('blood_moon_hunter');
    const { renderTitle } = await import('./ui/title-ui');
    for (const lang of ['ko', 'en'] as const) {
      setLang(lang);
      const card = renderTitle().querySelector('.update-news')!;
      // 점액 새끼(불려 나오는 것)는 안 센다 — 일반·엘리트 9에 보스 시계탑 파수꾼
      expect(card.textContent).toContain(lang === 'ko' ? '새 적 10' : 'New enemies 10');
      expect(card.textContent).toContain(lang === 'ko' ? '엘리트 3' : 'Elite 3');
      expect(card.textContent).toContain(lang === 'ko' ? '보스 1' : 'Boss 1');
    }
  });
});

describe('6주차 새 유물·시너지 (2026-12-08)', () => {
  const stageOf = () => RELEASES.findIndex((r) => r.relics?.includes('phoenix_ash'));

  it('나오기 전에는 보상 풀이 예전 그대로(같은 순서)고 시너지·도감 수에도 안 든다', async () => {
    const { pickableRelics, PICKABLE_RELICS, SYNERGY_SETS, synergyHintsFor } = await import('./content/relics');
    const { totalSynergies } = await import('./achievements');
    const { isRelicUnlocked } = await import('./unlocks');
    const { RELIC_DEFS } = await import('./content/relics');
    setReleaseOverride(stageOf() - 1);
    const scheduled = RELEASES.flatMap((r) => r.relics ?? []);
    expect(pickableRelics().map((r) => r.id)).toEqual(PICKABLE_RELICS.map((r) => r.id).filter((id) => !scheduled.includes(id)));
    expect(isRelicUnlocked(RELIC_DEFS.whetstone)).toBe(false);
    const hidden = SYNERGY_SETS.filter((s) => s.relics.some((r) => scheduled.includes(r))).length;
    expect(hidden).toBe(5);
    expect(totalSynergies()).toBe(SYNERGY_SETS.length - hidden);
    // 기존 유물(작은 생명수)을 고를 때 아직 안 나온 짝(흡혈 송곳니)을 귀띔하지 않는다
    expect(synergyHintsFor('blood_vial', []).map((h) => h.partner)).not.toContain('vampire_fang');
  });

  it('나온 주부터 풀·시너지에 들어가고, 제목 카드에 새 유물 수·시너지 수가 뜬다', async () => {
    const { pickableRelics, SYNERGY_SETS } = await import('./content/relics');
    const { totalSynergies } = await import('./achievements');
    const { SEEN_STAGE_KEY } = await import('./release');
    localStorage.setItem(SEEN_STAGE_KEY, String(stageOf() - 1));
    setReleaseOverride(stageOf());
    expect(pickableRelics().map((r) => r.id)).toContain('temperance_charm');
    expect(totalSynergies()).toBe(SYNERGY_SETS.length);
    const { renderTitle } = await import('./ui/title-ui');
    for (const lang of ['ko', 'en'] as const) {
      setLang(lang);
      const card = renderTitle().querySelector('.update-news')!;
      expect(card.textContent).toContain(lang === 'ko' ? '새 유물 8' : 'New relics 8');
      expect(card.textContent).toContain(lang === 'ko' ? '시너지 5' : 'Synergy 5');
    }
  });
});

describe('7주차 새 이벤트 (2026-12-08)', () => {
  const stageOf = () => RELEASES.findIndex((r) => r.events?.includes('slime_pool'));
  const scheduled = () => RELEASES[stageOf()].events ?? []; // 뒤 주차의 지역·4챕터 이벤트는 src/regions.test.ts

  it('나오기 전에는 지도 ? 칸에서 같은 시드가 예전 이벤트를 낸다', async () => {
    const { eventFor } = await import('./run/rules');
    const { startNewRun, getRun } = await import('./state');
    setReleaseOverride(stageOf() - 1);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const run = getRun();
      for (let f = 1; f <= 15; f++) { run.floor = f; seen.add(eventFor(run).id); }
    }
    for (const id of scheduled()) expect(seen.has(id), id).toBe(false);
    expect(seen.has('fallen_order')).toBe(false); // 방패기사 전용
  });

  it('나온 주부터 나오고, 방패기사 전용은 방패기사에게만', async () => {
    const { eventFor } = await import('./run/rules');
    const { startNewRun, getRun } = await import('./state');
    setReleaseOverride(stageOf());
    const seen = new Set<string>();
    const knight = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const run = getRun();
      for (let f = 1; f <= 15; f++) { run.floor = f; seen.add(eventFor(run).id); }
      startNewRun(seed, 0, 'knight');
      const k = getRun();
      for (let f = 1; f <= 15; f++) { k.floor = f; knight.add(eventFor(k).id); }
    }
    for (const id of scheduled()) expect(seen.has(id), id).toBe(true);
    expect(seen.has('fallen_order')).toBe(false);
    expect(knight.has('fallen_order')).toBe(true);
  });

  it('제목 카드에 새 이벤트 수가 뜬다', async () => {
    const { SEEN_STAGE_KEY } = await import('./release');
    localStorage.setItem(SEEN_STAGE_KEY, String(stageOf() - 1));
    setReleaseOverride(stageOf());
    const { renderTitle } = await import('./ui/title-ui');
    for (const lang of ['ko', 'en'] as const) {
      setLang(lang);
      const card = renderTitle().querySelector('.update-news')!;
      expect(card.textContent).toContain(lang === 'ko' ? `새 이벤트 ${scheduled().length}` : `New events ${scheduled().length}`);
    }
  });
});
