// 시련의 탑 (2026-12-02): 덱 저장 3칸, 저장한 덱으로 시작, 단계 배수, 15층 클리어 → 다음 단계,
// 무한 던전 기록과 섞이지 않기.
import { describe, it, expect, beforeEach } from 'vitest';
import { startNewRun, getRun, getRunOrNull, setScreen, getScreen, startTowerRun, TOWER_ENTRY_HP } from './state';
import {
  loadSavedDecks, saveRunDeck, canSaveRunDeck, deleteSavedDeck, getTowerBest, towerUnlockedLevel,
  towerHpMult, towerStrBonus, TOWER_SLOTS, TOWER_FLOORS, TOWER_LEVELS,
} from './tower';
import { startCombat } from './combat/combat';
import { applyEndlessScaling, endlessHpMult, endlessStrBonus } from './run/rules';
import { towerEquivWave } from './tower-floors';

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; });

/** 3챕터를 깬 런 하나 (승리로 센 상태) */
function wonRun(cls: Parameters<typeof startNewRun>[2] = 'thief') {
  // 시련의 탑은 A3을 깨야 열린다 (mode-unlocks.ts)
  startNewRun(4242, 3, cls);
  const run = getRun();
  run.chapter = 3;
  setScreen('win');
  return run;
}

describe('덱 저장', () => {
  it('3챕터를 깬 런만, 한 번만 저장할 수 있다', () => {
    startNewRun(1, 0, 'thief');
    expect(canSaveRunDeck(getRun())).toBe(false); // 아직 안 깼다
    const run = wonRun();
    expect(canSaveRunDeck(run)).toBe(true);
    saveRunDeck(run, 0);
    expect(canSaveRunDeck(run)).toBe(false);
  });

  it('덱·강화·영구 데미지·유물·최대 HP·최대 에너지를 남긴다', () => {
    const run = wonRun('gunner');
    run.player.deck[0].upgraded = 1;
    run.player.deck[1].bonusDamage = 7;
    run.player.deck[2].seal = 'guard';
    run.player.deck[2].plays = 99; // 숙련은 그 런의 것이라 두고 간다
    run.player.maxHp = 91;
    run.player.maxEnergy = 4;
    run.player.relics.push('anchor');
    const d = saveRunDeck(run, 1);
    const back = loadSavedDecks()[1]!;
    expect(back.id).toBe(d.id);
    expect(back.cls).toBe('gunner');
    expect(back.cards).toHaveLength(run.player.deck.length);
    expect(back.cards[0].upgraded).toBe(1);
    expect(back.cards[1].bonusDamage).toBe(7);
    expect(back.cards[2].seal).toBe('guard');
    expect(back.cards[2].plays).toBeUndefined();
    expect(back.relics).toContain('anchor');
    expect(back.maxHp).toBe(91);
    expect(back.maxEnergy).toBe(4);
    expect(back.ascension).toBe(3);
  });

  it('칸은 모두 합쳐 3개, 지울 수 있다', () => {
    expect(loadSavedDecks()).toHaveLength(TOWER_SLOTS);
    saveRunDeck(wonRun('thief'), 0);
    saveRunDeck(wonRun('priest'), 2);
    expect(loadSavedDecks().map((d) => d?.cls ?? null)).toEqual(['thief', null, 'priest']);
    deleteSavedDeck(0);
    expect(loadSavedDecks().map((d) => d?.cls ?? null)).toEqual([null, null, 'priest']);
  });
});

describe('시련의 탑 런', () => {
  it('저장한 덱 그대로 웨이브 0에 선다 — 직업 입장 보정까지, 런 시작 통계에는 안 센다', () => {
    const run = wonRun('magician');
    run.player.maxHp = 80;
    const saved = saveRunDeck(run, 0);
    const startsBefore = JSON.parse(localStorage.getItem('dod_stats') ?? '{}').perCharacter?.magician?.runs;
    startTowerRun(saved, 3, 99);
    const t = getRun();
    expect(getScreen()).toBe('endless_wave_clear');
    expect(t.characterClass).toBe('magician');
    expect(t.player.deck.map((c) => c.defId)).toEqual(saved.cards.map((c) => c.defId));
    expect(t.player.relics).toEqual(saved.relics);
    expect(t.player.maxHp).toBe(80 + TOWER_ENTRY_HP.magician);
    expect(t.player.hp).toBe(t.player.maxHp);
    expect(t.ascension).toBe(0);
    expect(t.endless).toMatchObject({ wave: 0, tower: { level: 3, deckId: saved.id } });
    expect(JSON.parse(localStorage.getItem('dod_stats') ?? '{}').perCharacter?.magician?.runs).toBe(startsBefore);
  });

  it('단계 배수가 무한 던전 웨이브 배수 위에 얹힌다', () => {
    const saved = saveRunDeck(wonRun('thief'), 0);
    for (const level of [1, 10, 20]) {
      startTowerRun(saved, level, 5);
      const run = getRun();
      const cs = startCombat(run.player, ['jaw_worm'], 1);
      const base = cs.enemies[0].maxHp;
      // 층은 무한 던전 웨이브 두 개만큼의 배수 (tower-floors.ts towerEquivWave)
      applyEndlessScaling(run, cs, 6);
      expect(cs.enemies[0].maxHp).toBe(Math.round(base * endlessHpMult(towerEquivWave(6)) * towerHpMult(level)));
      expect(cs.enemies[0].statuses.strength ?? 0).toBe(Math.max(0, endlessStrBonus(towerEquivWave(6)) + towerStrBonus(level)));
    }
    expect(towerHpMult(20)).toBeGreaterThan(towerHpMult(1));
  });

  it('마지막 층을 깨면 그 단계를 깬 것 — 다음 단계가 열리고, 무한 던전 기록에는 안 들어간다', async () => {
    const saved = saveRunDeck(wonRun('thief'), 0);
    expect(towerUnlockedLevel()).toBe(1);
    startTowerRun(saved, 1, 5);
    getRun().endless!.wave = TOWER_FLOORS;
    setScreen('endless_result');
    expect(getTowerBest()).toBe(1);
    expect(towerUnlockedLevel()).toBe(2);
    expect(getRun().endless!.tower).toMatchObject({ cleared: true, unlocked: 2 });
    expect(loadSavedDecks()[0]!.best).toBe(1);
    const { renderEndlessResult } = await import('./ui/endless-ui');
    const root = renderEndlessResult();
    expect(root.textContent).toContain('1단계 클리어');
    expect(root.textContent).toContain('2단계 해금');
    expect(localStorage.getItem('dod_endless_best')).toBeNull();
    // 같은 결과 화면을 다시 그려도 두 번 세지 않는다
    setScreen('endless_result');
    expect(getTowerBest()).toBe(1);
  });

  it('중간에 쓰러지면 단계를 깬 게 아니다', () => {
    const saved = saveRunDeck(wonRun('thief'), 0);
    startTowerRun(saved, 1, 5);
    getRun().endless!.wave = 7;
    setScreen('endless_result');
    expect(getTowerBest()).toBe(0);
    expect(getRunOrNull()?.endless?.tower?.cleared).toBeUndefined();
  });

  it(`${TOWER_LEVELS}단계가 끝이다`, () => {
    localStorage.setItem('dod_tower_best', String(TOWER_LEVELS));
    expect(towerUnlockedLevel()).toBe(TOWER_LEVELS);
  });
});

describe('화면', () => {
  it('엔딩 화면의 덱 저장 — 빈 칸에 바로, 꽉 차면 덮어쓸 칸을 고른다', async () => {
    const { renderWin } = await import('./ui/end-ui');
    for (const cls of ['thief', 'priest', 'gunner'] as const) saveRunDeck(wonRun(cls), loadSavedDecks().findIndex((d) => !d));
    wonRun('magician');
    const root = renderWin();
    document.getElementById('app')!.appendChild(root);
    root.querySelector<HTMLButtonElement>('.deck-save-btn')!.click();
    const slots = root.querySelectorAll<HTMLButtonElement>('.deck-save-slot');
    expect(slots).toHaveLength(3);
    slots[1].click();
    expect(loadSavedDecks().map((d) => d?.cls)).toEqual(['thief', 'magician', 'gunner']);
    expect(root.querySelector('.deck-saved-note')).not.toBeNull();
  });

  it('탑 화면 — 저장한 덱을 고르고 시작하면 탑 런이 된다', async () => {
    const { renderTower } = await import('./ui/tower-ui');
    const saved = saveRunDeck(wonRun('priest'), 1);
    localStorage.removeItem('dod_save');
    setScreen('title');
    const root = renderTower();
    expect(root.querySelectorAll('.tower-deck')).toHaveLength(3);
    expect(root.querySelector('.tower-deck.selected')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.tower-start-btn')!.click();
    expect(getRun().endless?.tower?.deckId).toBe(saved.id);
    expect(getScreen()).toBe('endless_wave_clear');
  });
});

describe('3챕터 갈림길의 무한 던전 (2026-12-02)', () => {
  it('진엔딩 도전·무한 던전·멈추기 세 갈래 — 무한 던전으로 가면 기록이 한 번 남고, 덱도 갈림길에서 저장할 수 있다', async () => {
    const { renderTrueEndingChoice } = await import('./ui/end-ui');
    startNewRun(4242, 3, 'thief'); // A3 — 무한 던전·탑이 열리는 런
    getRun().chapter = 3;
    getRun().player.keys = ['will', 'emotion', 'body'];
    setScreen('true_ending_choice');
    const root = renderTrueEndingChoice();
    document.getElementById('app')!.appendChild(root);
    expect(root.querySelector('.deck-save-btn')).not.toBeNull();
    const hist = () => (JSON.parse(localStorage.getItem('dod_history') ?? '{}').entries ?? []).length as number;
    const before = hist();
    root.querySelector<HTMLButtonElement>('.choice-endless-btn')!.click();
    expect(getScreen()).toBe('endless_wave_clear');
    expect(getRun().endless?.wave).toBe(0);
    expect(getRun().player.hp).toBe(getRun().player.maxHp);
    expect(hist()).toBe(before + 1);
  });
});

describe('덱 성장 (처음 깬 단계마다 한 번)', () => {
  it('처음 깨면 성장 칸이 뜨고, 고르면 저장 덱이 바뀐다 — 같은 단계는 두 번 안 준다', async () => {
    const { applyGrowth, GROWTH_MAXHP, upgradableIndexes } = await import('./tower-growth');
    const saved = saveRunDeck(wonRun('thief'), 0);
    startTowerRun(saved, 1, 5);
    getRun().endless!.wave = TOWER_FLOORS;
    setScreen('endless_result');
    expect(getRun().endless!.tower!.growth).toBe(true);
    expect(applyGrowth(saved.id, 1, { kind: 'maxhp' })).toBe(true);
    expect(loadSavedDecks()[0]!.maxHp).toBe(saved.maxHp + GROWTH_MAXHP);
    expect(applyGrowth(saved.id, 1, { kind: 'maxhp' })).toBe(false); // 같은 단계 두 번째
    const i = upgradableIndexes(loadSavedDecks()[0]!)[0];
    expect(applyGrowth(saved.id, 2, { kind: 'upgrade', index: i })).toBe(true);
    expect(loadSavedDecks()[0]!.cards[i].upgraded).toBe(1);
    // 1단계를 다시 깨도 성장은 없다
    startTowerRun(loadSavedDecks()[0]!, 1, 6);
    getRun().endless!.wave = TOWER_FLOORS;
    setScreen('endless_result');
    expect(getRun().endless!.tower!.growth).toBeUndefined();
  });

  it('카드 추가·유물(5의 배수 단계만)·제거', async () => {
    const { applyGrowth, growthCardChoices, growthRelicChoices } = await import('./tower-growth');
    const saved = saveRunDeck(wonRun('priest'), 0);
    const ids = growthCardChoices(saved, 3);
    expect(ids.length).toBeGreaterThan(0);
    expect(growthCardChoices(saved, 3)).toEqual(ids); // 다시 그려도 같다
    expect(applyGrowth(saved.id, 3, { kind: 'card', defId: ids[0] })).toBe(true);
    { const cs = loadSavedDecks()[0]!.cards; expect(cs[cs.length - 1].defId).toBe(ids[0]); }
    const relic = growthRelicChoices(saved, 5)[0];
    expect(applyGrowth(saved.id, 4, { kind: 'relic', id: relic })).toBe(false); // 4단계는 유물 없음
    expect(applyGrowth(saved.id, 5, { kind: 'relic', id: relic })).toBe(true);
    expect(loadSavedDecks()[0]!.relics).toContain(relic);
    const n = loadSavedDecks()[0]!.cards.length;
    expect(applyGrowth(saved.id, 6, { kind: 'remove', index: 0 })).toBe(true);
    expect(loadSavedDecks()[0]!.cards).toHaveLength(n - 1);
  });

  it('결과 화면의 성장 칸 — 최대 HP를 누르면 "덱이 자랐습니다"', async () => {
    const { renderEndlessResult } = await import('./ui/endless-ui');
    const saved = saveRunDeck(wonRun('gunner'), 0);
    startTowerRun(saved, 1, 5);
    getRun().endless!.wave = TOWER_FLOORS;
    setScreen('endless_result');
    const root = renderEndlessResult();
    document.getElementById('app')!.replaceChildren(root);
    const hpBtn = [...root.querySelectorAll<HTMLButtonElement>('.growth-option')].find((b) => b.textContent?.includes('HP'))!;
    hpBtn.click();
    expect(loadSavedDecks()[0]!.grown).toEqual([1]);
    expect(renderEndlessResult().textContent).toContain('덱이 자랐습니다');
  });
});

describe('탑 업적·카드 프레임', () => {
  it('단계 클리어·덱 성장 10번·저장 칸 셋이 업적을 연다', async () => {
    const { isUnlocked } = await import('./achievements');
    const { applyGrowth } = await import('./tower-growth');
    const saved = saveRunDeck(wonRun('thief'), 0);
    startTowerRun(saved, 1, 5);
    getRun().endless!.wave = TOWER_FLOORS;
    setScreen('endless_result');
    expect(isUnlocked('tower_1')).toBe(true);
    expect(isUnlocked('tower_5')).toBe(false);
    for (let lv = 1; lv <= 10; lv++) applyGrowth(saved.id, lv, { kind: 'maxhp' });
    expect(isUnlocked('tower_grow')).toBe(true);
    expect(isUnlocked('tower_full')).toBe(false);
    saveRunDeck(wonRun('priest'), 1);
    saveRunDeck(wonRun('gunner'), 2);
    expect(isUnlocked('tower_full')).toBe(true);
  });

  it('첨탑은 10단계, 정점은 20단계', async () => {
    const { FRAMES } = await import('./card-frame');
    const f = (id: string) => FRAMES.find((x) => x.id === id)!;
    localStorage.setItem('dod_tower_best', '9');
    expect(f('spire').check()).toBe(false);
    expect(f('spire').progress!()).toEqual([9, 10]);
    localStorage.setItem('dod_tower_best', '10');
    expect(f('spire').check()).toBe(true);
    expect(f('zenith').check()).toBe(false);
    localStorage.setItem('dod_tower_best', '20');
    expect(f('zenith').check()).toBe(true);
  });
});
