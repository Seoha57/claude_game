// 2챕터 갈림길과 4챕터 새 적·이벤트 (2026-12-30)
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { startNewRun, getRun, startNextChapter, nextChapterMap, setCombat, setScreen } from './state';
import { setLang } from './i18n';
import { RELEASES, setReleaseOverride, isRegionReleased, SEEN_STAGE_KEY } from './release';
import { REGION_DEFS, REGION_IDS, regionChoiceFor, activeRegion } from './run/regions';
import { encounterFor, eventFor } from './run/rules';
import { REGION_ENCOUNTERS, CH2_NORMAL_ENCOUNTERS, CH2_ELITE_ENCOUNTERS, CH2_BOSS_ENCOUNTERS, ENEMY_DEFS, enemyName } from './content/enemies';
import { DEEP_ENEMIES } from './content/enemies-deep';
import { EVENT_DEFS } from './content/events';
import { startCombat, endPlayerTurn } from './combat/combat';
import { REGION_SVG } from './ui/art';
import { REGION_BG, REGION_BG_NARROW } from './ui/art-backgrounds';
import { renderChapterClear } from './ui/end-ui';
import { renderMap } from './ui/map-ui';
import { renderTitle } from './ui/title-ui';

const HANGUL = /[가-힣]/;
const regionStage = RELEASES.findIndex((r) => r.regions);
const deepStage = RELEASES.findIndex((r) => r.enemies?.includes('nameless_king'));
beforeEach(() => { localStorage.clear(); setLang('ko'); document.body.innerHTML = '<div id="app"></div>'; });
afterEach(() => { setLang('ko'); setCombat(null); setReleaseOverride('all'); });

const fight = (id: string) => { startNewRun(3, 0, 'swordmaster'); const r = getRun(); r.player.maxHp = r.player.hp = 900; r.player.relics = []; return startCombat(r.player, [id], 7); };

describe('갈림길 규칙', () => {
  it('일반 런의 1챕터 끝에서만 고르고, 나온 뒤에만', () => {
    startNewRun(1, 0, 'swordmaster');
    const run = getRun();
    expect(regionChoiceFor(run)).toBe(true);
    run.chapter = 2; expect(regionChoiceFor(run)).toBe(false);
    run.chapter = 1; run.dailyConfig = {} as never; expect(regionChoiceFor(run)).toBe(false);
    run.dailyConfig = undefined;
    setReleaseOverride(regionStage - 1);
    expect(isRegionReleased()).toBe(false);
    expect(regionChoiceFor(run)).toBe(false);
  });

  it('고른 지역의 적만 나오고, 3챕터로 가면 그 지역을 벗어난다', () => {
    for (const region of REGION_IDS) for (let seed = 1; seed < 60; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      startNextChapter(region);
      const run = getRun();
      expect(activeRegion(run)).toBe(region);
      const own = new Set(Object.values(REGION_ENCOUNTERS[region]).flat(2));
      for (const n of run.map.filter((m) => ['combat', 'elite', 'boss'].includes(m.kind))) {
        for (const id of encounterFor(run, n).filter((x) => !ENEMY_DEFS[x].object && x !== 'treasure_goblin')) expect(own.has(id), `${region} ${id}`).toBe(true);
      }
      startNextChapter();
      expect(activeRegion(getRun())).toBeNull();
      expect(getRun().region).toBe(region); // 어느 길로 깼는지는 남는다 (업적)
    }
  });

  it('안 고른 런(출시 전·예전 저장)은 나누기 전 표 그대로', () => {
    const old = new Set([CH2_NORMAL_ENCOUNTERS, CH2_ELITE_ENCOUNTERS, CH2_BOSS_ENCOUNTERS].flat(2));
    const fresh = RELEASES[regionStage].enemies!;
    expect(fresh.filter((id) => old.has(id))).toEqual([]);
    startNewRun(9, 0, 'swordmaster');
    startNextChapter();
    for (const n of getRun().map.filter((m) => m.kind === 'boss')) expect(old.has(encounterFor(getRun(), n)[0])).toBe(true);
  });

  it('예전 2챕터 적은 모두 한 지역에만 남아 있고 두 지역은 겹치지 않는다', () => {
    const [a, b] = REGION_IDS.map((r) => new Set(Object.values(REGION_ENCOUNTERS[r]).flat(2)));
    expect([...a].filter((id) => b.has(id))).toEqual([]);
    const old = new Set([CH2_NORMAL_ENCOUNTERS, CH2_ELITE_ENCOUNTERS, CH2_BOSS_ENCOUNTERS].flat(2));
    expect([...old].filter((id) => !a.has(id) && !b.has(id))).toEqual([]);
  });

  it('갈림길 화면이 알려 준 보스가 실제로 기다린다', () => {
    for (let seed = 1; seed < 30; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const root = renderChapterClear();
      const said = Object.fromEntries(REGION_IDS.map((r) => [r, root.querySelector(`[data-region="${r}"] .region-boss`)!.textContent!]));
      const map = nextChapterMap(getRun());
      const region = REGION_IDS[seed % 2];
      startNextChapter(region);
      expect(getRun().map).toEqual(map);
      const boss = encounterFor(getRun(), getRun().map.find((n) => n.kind === 'boss')!)[0];
      expect(said[region]).toContain(enemyName(boss));
    }
  });
});

describe('갈림길 화면', () => {
  it('길을 고르기 전에는 시작할 수 없고, 고르면 그 지역으로 간다', () => {
    startNewRun(5, 0, 'swordmaster');
    setScreen('chapter_clear');
    const root = renderChapterClear();
    document.getElementById('app')!.appendChild(root);
    const start = () => root.querySelector<HTMLButtonElement>('.chapter-start')!;
    expect(start().textContent).toBe('보스 유물을 고르세요');
    root.querySelector<HTMLElement>('.boss-relic-choice')!.click();
    expect(start().disabled).toBe(true);
    expect(start().textContent).toBe('갈림길을 고르세요');
    root.querySelector<HTMLElement>('[data-region="archive"]')!.click();
    expect(root.querySelector('[data-region="archive"]')!.getAttribute('aria-checked')).toBe('true');
    expect(start().disabled).toBe(false);
    start().click();
    expect(getRun().chapter).toBe(2);
    expect(getRun().region).toBe('archive');
    expect(document.body.textContent).toContain('잠긴 기록고');
    expect(renderMap().querySelector('.map-region')!.textContent).toBe('잠긴 기록고');
  });

  it('나오기 전에는 갈림길이 없다', () => {
    setReleaseOverride(regionStage - 1);
    startNewRun(5, 0, 'swordmaster');
    expect(renderChapterClear().querySelector('.region-fork')).toBeNull();
  });

  it('영어 화면에 한글이 없고, 그림과 배경이 있다', () => {
    setLang('en');
    startNewRun(5, 0, 'swordmaster');
    expect(renderChapterClear().querySelector('.region-fork')!.textContent).not.toMatch(HANGUL);
    for (const r of REGION_IDS) {
      expect(REGION_DEFS[r].lore).not.toMatch(HANGUL);
      for (const svg of [REGION_SVG[r], REGION_BG[r], REGION_BG_NARROW[r]]) { expect(svg).toMatch(/^<svg/); expect(svg).not.toMatch(/NaN|undefined/); }
    }
  });

  it('업데이트 카드에 갈림길과 두 번째 시작이 뜨고, 시작 유물은 새 유물로 세지 않는다', () => {
    const alt = RELEASES.findIndex((r) => r.altStarts);
    localStorage.setItem(SEEN_STAGE_KEY, String(alt - 1));
    setReleaseOverride(regionStage);
    for (const lang of ['ko', 'en'] as const) {
      setLang(lang);
      const text = renderTitle().querySelector('.update-news')!.textContent!;
      expect(text).toContain(lang === 'ko' ? '녹슨 제련소 · 잠긴 기록고' : 'Rusted Foundry · Locked Archive');
      expect(text).toContain(lang === 'ko' ? '직업마다 두 번째 시작' : 'A second start for every class');
      expect(text).not.toContain(lang === 'ko' ? '새 유물' : 'New relics');
    }
  });
});

describe('그곳에만 나오는 이벤트', () => {
  it('지역 이벤트는 그 지역에서, 4챕터 이벤트는 4챕터에서만', () => {
    const local = EVENT_DEFS.filter((e) => e.region || e.chapter);
    expect(local.map((e) => e.id).sort()).toEqual([...RELEASES[regionStage].events!, ...RELEASES[deepStage].events!].sort());
    const seen = new Set<string>();
    for (let seed = 1; seed < 80; seed++) for (const [chapter, region] of [[1], [2], [2, 'foundry'], [2, 'archive'], [3], [4]] as const) {
      startNewRun(seed, 0, 'swordmaster');
      const run = getRun();
      run.chapter = chapter; run.region = region;
      for (let f = 1; f < 10; f++) {
        run.floor = f;
        const ev = eventFor(run);
        expect(eventFor(run).id).toBe(ev.id);
        if (ev.region) expect(ev.region).toBe(region);
        if (ev.chapter) expect(ev.chapter).toBe(chapter);
        if (ev.region || ev.chapter) seen.add(ev.id);
      }
    }
    expect([...seen].sort()).toEqual(local.map((e) => e.id).sort());
  });

  it('나오기 전에는 안 나온다', () => {
    setReleaseOverride(regionStage - 1);
    for (let seed = 1; seed < 40; seed++) {
      startNewRun(seed, 0, 'swordmaster');
      const run = getRun(); run.chapter = 4;
      for (let f = 1; f < 10; f++) { run.floor = f; expect(eventFor(run).chapter).toBeUndefined(); }
    }
  });
});

describe('새 적 열둘', () => {
  it('예고한 피해·방어를 그대로 한다', () => {
    for (const id of Object.keys(DEEP_ENEMIES)) {
      const s = fight(id);
      for (let i = 0; i < 9; i++) {
        const e = s.enemies[0];
        const it0 = { ...e.intent }, str = e.statuses.strength ?? 0;
        // 플레이어 쪽 상태를 비워 예고 숫자만 본다
        s.player.statuses = {}; s.player.block = 0; s.player.hp = 900; delete e.statuses.weak;
        const label = it0.label ?? '';
        const want = it0.damage ? (it0.damage + str) * (it0.hits ?? 1) : 0;
        if (it0.damage) expect(label, `${id} ${label}`).toContain(String(it0.damage));
        const metal = e.statuses.metallicize ?? 0;
        endPlayerTurn(s);
        // 화상 틱은 다음 내 턴 끝이라 이번에 줄어든 것은 공격뿐
        expect(900 - s.player.hp, `${id} 턴 ${i} ${label}`).toBe(want);
        const guard = /방어 (\d+)/.exec(label);
        if (guard) expect(s.enemies[0].block, `${id} ${label}`).toBeGreaterThanOrEqual(Number(guard[1]) + metal);
      }
    }
  });

  it('용광로 군주·이름 잃은 왕은 반피에 한 번 바뀐다', () => {
    for (const [id, str] of [['furnace_lord', 5], ['nameless_king', 4]] as const) {
      const s = fight(id);
      const e = s.enemies[0];
      const before = e.statuses.strength ?? 0;
      expect(ENEMY_DEFS[id].onHalfHp!(s, e)).toContain(`힘 +${str}`);
      expect((e.statuses.strength ?? 0) - before).toBe(str);
    }
  });

  it('촛대 필경사는 살아 있는 모든 적에게 힘을 준다', () => {
    startNewRun(3, 0, 'swordmaster');
    const s = startCombat(getRun().player, ['ink_tendril', 'candle_scribe'], 7);
    const before = s.enemies.map((e) => e.statuses.strength ?? 0);
    endPlayerTurn(s);
    expect(s.enemies.map((e, i) => (e.statuses.strength ?? 0) - before[i])).toEqual([2, 2]);
  });
});
