/// <reference types="vite/client" />
// 영어 모드에서 한국어가 새어 나오지 않는지 본다.
//
// 번역은 한국어 문장을 키로 영어 표를 찾고, 키가 없으면 에러 없이 한국어를
// 그대로 보여준다. 그래서 카드를 추가하며 번역을 빠뜨려도 아무 데서도 안
// 터진다. 2026-11-19에 재보니 카드 이름 297개, 유물 이름 38개가 이렇게
// 한국어로 나오고 있었다 (e2e는 기본 카드 하나와 유물 두 개만 봤다).
//
// 모듈은 한국어 상태로 전부 불러온 뒤 영어로 바꾼다. 게임 중에 설정에서 언어를
// 바꾸는 것과 같은 순서다. 2026-12-01: 물약·상태·칭호·업적 같은 정의가 모듈을
// 불러올 때 t()를 불러 그때 언어로 굳어 있었다. 영어로 켜고 한국어로 바꾸면
// 상점 물약이 영어로 남았다. 예전 이 테스트는 영어로 바꾼 뒤 불러와서 못 봤다.

import { saveRunDeck } from './tower';
import { describe, it, expect, beforeAll, vi } from 'vitest';

const HANGUL = /[가-힣]/;
// 언어 선택 버튼의 '한국어'만 일부러 남는다.
const ALLOWED = new Set(['🌐 한국어', '한국어']);

/** 화면 하나를 그려 한글이 남은 글자 조각과 속성을 모은다. */
function hangulIn(root: HTMLElement): string[] {
  const found = new Set<string>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent!.trim();
    if (HANGUL.test(text) && !ALLOWED.has(text)) found.add(text);
  }
  // data-hint는 휴대폰에서 CSS ::after로 그려지는 안내 글자다 (전투의 "← 스와이프").
  for (const e of root.querySelectorAll('[title],[placeholder],[aria-label],[data-hint]')) {
    for (const a of ['title', 'placeholder', 'aria-label', 'data-hint']) {
      const v = e.getAttribute(a);
      if (v && HANGUL.test(v)) found.add(`@${a}: ${v}`);
    }
  }
  return [...found];
}

/** 한국어가 남은 항목만 모은다. 실패 메시지에 그대로 찍힌다. */
function leaks(entries: [string, string][]): string[] {
  return entries.filter(([, text]) => HANGUL.test(text)).map(([where, text]) => `${where}: ${text}`);
}

let cards: typeof import('./content/cards');
let relics: typeof import('./content/relics');
let enemies: typeof import('./content/enemies');

beforeAll(async () => {
  localStorage.setItem('dod_lang', 'ko');
  const i18n = await import('./i18n');
  // main.ts(앱 시작)와 sync(파이어베이스)만 빼고 전부 한국어로 먼저 불러온다.
  const all = import.meta.glob(['./**/*.ts', '!./**/*.test.ts', '!./main.ts', '!./sync/**']);
  for (const load of Object.values(all)) await load();
  i18n.setLang('en');
  cards = await import('./content/cards');
  relics = await import('./content/relics');
  enemies = await import('./content/enemies');
});

describe('영어 모드에 한국어가 남지 않는다', () => {
  it('카드 이름과 설명 (강화 0·1·2단계)', () => {
    const entries: [string, string][] = [];
    for (const id of Object.keys(cards.CARD_DEFS)) {
      for (const upgraded of [0, 1, 2]) {
        const d = cards.getEffectiveDef({ defId: id, upgraded, uid: 'x' } as never);
        entries.push([`${id}+${upgraded} 이름`, d.name], [`${id}+${upgraded} 설명`, d.description]);
      }
    }
    expect(leaks(entries)).toEqual([]);
  });

  it('유물 이름과 설명', () => {
    const entries: [string, string][] = relics.RELIC_LIST.flatMap((r) => {
      const d = relics.relicDef(r.id);
      return [[`${r.id} 이름`, d.name], [`${r.id} 설명`, d.description]] as [string, string][];
    });
    expect(leaks(entries)).toEqual([]);
  });

  it('유물 시너지 세트', () => {
    const entries: [string, string][] = relics.SYNERGY_SETS.map(relics.localizeSynergy)
      .flatMap((x) => [[x.id, x.name], [x.id, x.description]] as [string, string][]);
    expect(leaks(entries)).toEqual([]);
    expect(leaks(relics.getActiveSynergies(relics.RELIC_LIST.map((r) => r.id)).map((x) => [x.id, x.name]))).toEqual([]);
  });

  it('이벤트 제목·본문·선택지·결과', async () => {
    const { EVENT_DEFS } = await import('./content/events');
    const { t } = await import('./i18n');
    const entries: [string, string][] = EVENT_DEFS.flatMap((e) =>
      [e.title, e.description, ...e.choices.flatMap((c) => [c.label, c.result])].map((s) => [e.id, t(s)] as [string, string]));
    expect(leaks(entries)).toEqual([]);
  });

  it('적 이름', () => {
    const entries: [string, string][] = Object.keys(enemies.ENEMY_DEFS).map((id) => [id, enemies.enemyName(id)]);
    expect(leaks(entries)).toEqual([]);
  });

  it('물약', async () => {
    const { POTION_LIST } = await import('./content/potions');
    const entries: [string, string][] = POTION_LIST.flatMap((p) => [[p.id, p.name], [p.id, p.description]] as [string, string][]);
    expect(leaks(entries)).toEqual([]);
  });

  it('상태 이상 이름·설명·툴팁', async () => {
    const st = await import('./combat/statuses');
    const entries: [string, string][] = [];
    for (const key of Object.keys(st.STATUS_INFO) as (keyof typeof st.STATUS_INFO)[]) {
      const info = st.STATUS_INFO[key];
      entries.push([key, info.name], [key, info.description], [key, st.getStatusTooltip(key, 2)]);
    }
    expect(leaks(entries)).toEqual([]);
  });

  it('캐릭터 선택 화면 (전 직업)', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const { renderCharacterSelect } = await import('./ui/character-select-ui');
    const root = renderCharacterSelect(1, 0);
    document.getElementById('app')!.appendChild(root);
    const entries: [string, string][] = [];
    for (const item of root.querySelectorAll<HTMLElement>('.cs-item')) {
      item.click();
      entries.push([item.textContent ?? '', root.textContent ?? '']);
    }
    // 같은 줄이 직업 수만큼 반복되지 않게 줄 단위로 모아 본다.
    const lines = new Set(entries.flatMap(([, text]) => text.split(/\n|(?<=[.!?])\s+/)).filter((l) => HANGUL.test(l)));
    expect([...lines]).toEqual([]);
  });

  it('도전 화면', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const { renderChallenge } = await import('./ui/challenge-ui');
    const text = renderChallenge().textContent ?? '';
    expect(text.split(/\n|(?<=[.!?])\s+/).filter((l) => HANGUL.test(l))).toEqual([]);
  });
});

describe('영어 모드의 모든 화면에 한국어가 남지 않는다', () => {
  // 번역 표가 다 차 있어도 화면이 CARD_DEFS[id]처럼 원본 정의를 바로 그리면
  // 한국어가 나온다. 2026-11-30에 보상·상점·도감·보스 유물 선택이 그랬고,
  // 유물 시너지 이름은 번역 경로 자체가 없었다.


  const SCREENS: [string, string, (node?: 'reward' | 'shop' | 'rest') => void | Promise<void>][] = [
    ['title-ui', 'renderTitle', () => {}],
    ['map-ui', 'renderMap', () => {}],
    ['neow-ui', 'renderNeowBlessing', () => {}],
    ['reward-ui', 'renderReward', () => standOn('reward')],
    // 지도 특수 칸 (2026-12-18): 잠긴 상자 보물 칸, 강한 엘리트를 깬 보상(유물 둘), 특수 칸이 있는 지도
    ['reward-ui', 'renderReward', () => { standOn('reward'); const r = state.getRun(); r.map.find((m) => m.id === r.currentNodeId)!.mod = 'vault'; }],
    ['reward-ui', 'renderReward', () => { standOn('reward'); const r = state.getRun(); const n = r.map.find((m) => m.id === r.currentNodeId)!; n.kind = 'elite'; n.mod = 'strong'; }],
    ['map-ui', 'renderMap', () => { const r = state.getRun(); r.map[1].kind = 'elite'; r.map[1].mod = 'strong'; r.map[2].kind = 'reward'; r.map[2].mod = 'vault'; }],
    ['shop-ui', 'renderShop', () => standOn('shop')],
    // 앱에서만 보이는 광고 버튼·다시 일어서기 (2026-12-28)
    ['shop-ui', 'renderShop', () => { standOn('shop'); state.getRun().seed = 4321; asApp(); }],
    ['combat-ui', 'renderCombat', async () => {
      const { startCombat } = await import('./combat/combat');
      const r = state.getRun(); standOn('reward'); r.combatEnemyDefIds = ['jaw_worm'];
      state.setCombat({ ...startCombat(r.player, ['jaw_worm'], 1), phase: 'lost' }); asApp();
    }],
    ['rest-ui', 'renderRest', () => standOn('rest')],
    ['end-ui', 'renderChapterClear', () => {}],
    ['end-ui', 'renderWin', () => {}],
    ['end-ui', 'renderTrueEndingChoice', () => {}],
    ['end-ui', 'renderTrueWin', () => {}],
    ['end-ui', 'renderLose', () => {}],
    // 런 기록 (2026-12-18): 가장 많이 낸 카드·가장 아팠던 적·층별 덱 변화 (펼친 채로)
    ['end-ui', 'renderLose', () => {
      const r = state.getRun();
      r.chronicle = { log: [{ ch: 1, fl: 0, add: ['strike'] }, { ch: 1, fl: 3, remove: ['defend'], up: ['bash'] }], snap: {}, plays: { strike: 9 }, hurt: { jaw_worm: 21 } };
    }],
    // 덱·유물에 반응해 열린 이벤트 선택지 (🔓 꼬리표)
    ['event-ui', 'renderEvent', () => {
      standOn('event');
      const r = state.getRun();
      r.player.relics.push('whetstone', 'pocket_watch', 'mirror_shard', 'old_lute', 'hunters_mark', 'prototype_chip', 'herb_pouch', 'toxic_vial', 'lucky_die', 'holy_chalice', 'war_drum', 'blood_vial', 'alchemist_kit', 'lucky_coin', 'blessed_water');
      r.player.deck.push(state.makeCard('wound'));
      r.player.potions = ['health'];
    }],
    ['codex-ui', 'renderCodex', () => {}],
    ['achievements-ui', 'renderAchievements', () => {}],
    ['stats-ui', 'renderStats', () => {}],
    ['history-ui', 'renderHistory', () => {}],
    ['daily-ui', 'renderDaily', () => {}],
    ['help-ui', 'renderHelp', () => {}],
    ['sync-ui', 'renderSync', () => {}],
    ['settings-ui', 'renderSettings', () => {}],
    ['endless-ui', 'renderEndlessWaveClear', () => {}],
    // 무한 던전 입장 화면 (직업 보정 안내까지)
    ['endless-ui', 'renderEndlessWaveClear', () => { state.getRun().endless = { wave: 0, score: 0, entryHp: 10 }; }],
    ['endless-ui', 'renderEndlessResult', () => {}],
    ['endless-ui', 'renderLeaderboard', () => {}],
    // 계정 화면 (2026-12-02): 로그인 전, 게스트(닉네임 없음), 게스트(닉네임 있음 — 계정 잇기 칸)
    ['account-ui', 'renderAccount', () => { localStorage.removeItem('dod_account'); }],
    ['account-ui', 'renderAccount', () => { localStorage.setItem('dod_account', JSON.stringify({ uid: 'g', kind: 'anonymous', nickname: null })); }],
    ['account-ui', 'renderAccount', () => { localStorage.setItem('dod_account', JSON.stringify({ uid: 'g', kind: 'anonymous', nickname: 'Hero' })); }],
    ['title-ui', 'renderTitle', () => { localStorage.setItem('dod_account', JSON.stringify({ uid: 'g', kind: 'anonymous', nickname: null })); }],
    // 시련의 탑 (2026-12-02): 탑 화면, 탑 입장, 탑 클리어 결과, 엔딩의 덱 저장 버튼
    ['tower-ui', 'renderTower', () => { localStorage.setItem('dod_stats', JSON.stringify({ version: 1, perCharacter: { gunner: { bestAscension: 3 } } })); const r = state.getRun(); r.winRecorded = true; saveRunDeck(r, 0); }],
    ['endless-ui', 'renderEndlessWaveClear', () => { const r = state.getRun(); r.winRecorded = true; state.startTowerRun(saveRunDeck(r, 0), 4, 3); }],
    // 탑 층 (2026-12-09): 엘리트 층(보상 고르기·다음 층 규칙), 보스 층(회복·다음 층), 보스 직전(다음 층 보스 이름)
    ['endless-ui', 'renderEndlessWaveClear', () => { const r = state.getRun(); r.winRecorded = true; state.startTowerRun(saveRunDeck(r, 0), 4, 3); state.getRun().endless!.wave = 3; }],
    ['endless-ui', 'renderEndlessWaveClear', () => { const r = state.getRun(); r.winRecorded = true; state.startTowerRun(saveRunDeck(r, 0), 4, 3); const run = state.getRun(); run.endless!.wave = 5; run.player.hp = 5; }],
    ['endless-ui', 'renderEndlessWaveClear', () => { const r = state.getRun(); r.winRecorded = true; state.startTowerRun(saveRunDeck(r, 0), 12, 3); state.getRun().endless!.wave = 14; }],
    // 탑 갈림길 (2026-12-17): 험한 길로 깬 일반 층(엘리트 처치·보상), 일반 층 뒤 다음 갈림길 버튼
    ['endless-ui', 'renderEndlessWaveClear', () => { const r = state.getRun(); r.winRecorded = true; state.startTowerRun(saveRunDeck(r, 0), 4, 3); const run = state.getRun(); run.endless!.wave = 1; run.endless!.tower!.risky = [1]; }],
    ['endless-ui', 'renderEndlessWaveClear', () => { const r = state.getRun(); r.winRecorded = true; state.startTowerRun(saveRunDeck(r, 0), 4, 3); state.getRun().endless!.wave = 1; }],
    ['endless-ui', 'renderEndlessResult', () => {
      const r = state.getRun(); r.winRecorded = true; state.startTowerRun(saveRunDeck(r, 0), 1, 3);
      state.getRun().endless!.wave = 15; state.setScreen('endless_result');
    }],
    ['end-ui', 'renderWin', () => { localStorage.setItem('dod_stats', JSON.stringify({ version: 1, perCharacter: { gunner: { bestAscension: 3 } } })); state.getRun().winRecorded = true; }],
    // 잠긴 모드 버튼(자물쇠와 조건)이 영어로 — 통계가 비어 있으면 무한 던전이 잠겨 있다
    ['end-ui', 'renderWin', () => { localStorage.removeItem('dod_stats'); }],
  ];

  it('카드 프레임 고르기 창 (잠긴 칸의 조건·진행도까지)', async () => {
    document.body.innerHTML = '';
    const { openFramePicker } = await import('./ui/frame-picker');
    openFramePicker(() => {});
    const root = document.querySelector<HTMLElement>('.frame-picker-overlay')!;
    expect(root.querySelectorAll('.frame-tile.locked').length).toBeGreaterThan(0);
    expect([...new Set(hangulIn(root))]).toEqual([]);
  });

  let state: typeof import('./state');
  function standOn(kind: 'reward' | 'shop' | 'rest' | 'event') {
    const run = state.getRun();
    const n = run.map.find((m) => m.kind === kind) ?? run.map[1];
    n.kind = kind;
    run.currentNodeId = n.id;
    run.floor = n.y;
  }

  function asApp() { (window as unknown as { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true }; }

  for (const [file, fn, setup] of SCREENS) {
    it(fn, async () => {
      state = await import('./state');
      document.body.innerHTML = '<div id="app"></div>';
      state.startNewRun(1234, 0, 'swordmaster');
      await setup();
      const mod = await import(`./ui/${file}.ts`) as Record<string, () => HTMLElement>;
      const root = mod[fn]();
      delete (window as unknown as { Capacitor?: unknown }).Capacitor;
      document.getElementById('app')!.appendChild(root);
      const found = hangulIn(root);
      // 도감은 탭마다 다른 목록을 그린다.
      for (const tab of root.querySelectorAll<HTMLElement>('.codex-tab')) {
        tab.click();
        found.push(...hangulIn(root));
      }
      expect([...new Set(found)]).toEqual([]);
    });
  }
});

describe('영어 모드의 전투에 한국어가 남지 않는다', () => {
  // 2026-11-30: 전투 코드가 적 이름을 원본에서 바로 읽고, 행동 예고에는 번역
  // 경로가 없었다. 화면 테스트가 전투를 안 그려서 몰랐다.

  it('전투 화면과 로그 (전 직업 · 전체 적, 세 턴씩)', async () => {
    const state = await import('./state');
    const { startCombat, endPlayerTurn } = await import('./combat/combat');
    const { STATUS_INFO } = await import('./combat/statuses');
    const { ALL_CLASSES } = await import('./sim/simulator');
    const { renderCombat } = await import('./ui/combat-ui');
    const ids = Object.keys(enemies.ENEMY_DEFS);
    const found = new Set<string>();
    for (let g = 0, k = 0; g < ids.length; g += 3, k++) {
      const cls = ALL_CLASSES[k % ALL_CLASSES.length];
      state.startNewRun(1000 + k, 0, cls);
      const run = state.getRun();
      // 유물 발동 로그(드론·마탑의 결정·폭풍의 핵…)까지 나오게 전부 쥐여 준다.
      run.player.relics = relics.RELIC_LIST.map((r) => r.id);
      const cs = startCombat(run.player, ids.slice(g, g + 3), 77 + k);
      for (const key of Object.keys(STATUS_INFO)) {
        (cs.player.statuses as Record<string, number>)[key] = 2;
        for (const e of cs.enemies) (e.statuses as Record<string, number>)[key] = 2;
      }
      state.setCombat(cs);
      for (let turn = 0; turn < 3 && cs.phase === 'player'; turn++) {
        document.body.innerHTML = '<div id="app"></div>';
        const root = renderCombat();
        for (const text of hangulIn(root)) found.add(text);
        for (const e of root.querySelectorAll('[data-tooltip]')) {
          const v = e.getAttribute('data-tooltip')!;
          if (HANGUL.test(v)) found.add(`@data-tooltip: ${v}`);
        }
        for (const { en: line, ko } of cs.log.splice(0)) {
          if (HANGUL.test(line)) found.add(`log: ${line}`);
          // 로그는 두 언어로 같이 만든다(src/combat/log.ts) — 한국어 줄에 영어가 섞이면 미리 번역해 둔 글자가 들어간 것이다.
          if (/[A-Za-z]{3,}/.test(ko)) found.add(`log(ko): ${ko}`);
        }
        endPlayerTurn(cs);
      }
    }
    expect([...found]).toEqual([]);
  });

  it('적 행동 예고 문구 전부 (세 턴 안에 안 나오는 것까지)', async () => {
    const { tIntent } = await import('./i18n-desc');
    const { readFileSync } = await import('node:fs');
    // jsdom 환경이라 import.meta.url이 file:이 아니다. vitest는 저장소 루트에서 돈다.
    const src = readFileSync('src/content/enemies.ts', 'utf8');
    const labels = [...src.matchAll(/label:\s*(['`])((?:(?!\1).)*)\1/g)]
      .map((m) => m[2].replace(/\$\{[^}]*\}/g, '3'))
      .filter((l) => HANGUL.test(l));
    expect(labels.length).toBeGreaterThan(50);
    expect(labels.map((l) => `${l} → ${tIntent(l)}`).filter((l) => HANGUL.test(l.split(' → ').pop()!))).toEqual([]);
  });

  it('보스 HP 절반 대사', async () => {
    const state = await import('./state');
    const { startCombat } = await import('./combat/combat');
    const i18n = await import('./i18n');
    const lines: [string, string][] = [];
    for (const [id, def] of Object.entries(enemies.ENEMY_DEFS)) {
      if (!def.onHalfHp) continue;
      state.startNewRun(1, 0, 'swordmaster');
      const cs = startCombat(state.getRun().player, [id], 1);
      lines.push([id, i18n.t(def.onHalfHp(cs, cs.enemies[0]))]);
    }
    expect(lines.length).toBeGreaterThan(10);
    expect(leaks(lines)).toEqual([]);
  });
});

describe('화면 밖에 뜨는 것', () => {
  it('업적 달성 알림', async () => {
    // #app 밖(body)에 붙어서 화면 테스트가 못 봤다. 머리글이 한국어로 박혀 있었다.
    const { showAchievementToast } = await import('./ui/achievement-toast');
    const { ACHIEVEMENTS } = await import('./achievements');
    document.body.innerHTML = '<div id="app"></div>';
    // 전투 밖에서는 하나씩 차례로 뜬다
    vi.useFakeTimers();
    const seen = new Set<string>(), leaked: string[] = [];
    for (const def of ACHIEVEMENTS.slice(0, 5)) showAchievementToast(def);
    for (let i = 0; i < 150; i++) {
      const up = [...document.querySelectorAll<HTMLElement>('.achievement-toast:not(.fade-out)')];
      expect(up.length).toBeLessThanOrEqual(1);
      for (const el of up) { seen.add(el.textContent!); leaked.push(...hangulIn(el)); }
      vi.advanceTimersByTime(100);
    }
    vi.useRealTimers();
    expect(seen.size).toBe(5);
    expect(document.querySelector('.achievement-toast')).toBeNull();
    expect(leaked).toEqual([]);
  });
});

describe('설명 문장 다듬기', () => {
  it('숫자가 1이면 단수, 말줄임표는 붙여 쓴다', () => {
    const d = (id: string) => cards.getEffectiveDef({ defId: id, upgraded: 0, uid: 'x' } as never).description;
    const all = Object.keys(cards.CARD_DEFS).map(d).join('\n');
    expect(all).not.toMatch(/\b1 (\w+ )?(cards|times|hits)\b/);
    expect(all).not.toMatch(/\. \./);
  });
});

describe('강화 카드 이름', () => {
  it('강화해도 이름은 기본 이름에 +/++만 붙는다', async () => {
    // 이름을 바꿀 때 강화 표를 빠뜨리면 강화하는 순간 다른 카드처럼 보인다
    // (2026-11-19에 도적 카드 8장이 옛 이름으로 남아 있었다).
    const i18n = await import('./i18n');
    i18n.setLang('ko');
    try {
      const wrong: string[] = [];
      for (const id of Object.keys(cards.CARD_DEFS)) {
        const base = cards.getEffectiveDef({ defId: id, upgraded: 0, uid: 'x' } as never).name;
        for (const u of [1, 2]) {
          // 저주·축복처럼 강화가 없는 카드는 이름이 그대로다.
          const name = cards.getEffectiveDef({ defId: id, upgraded: u, uid: 'x' } as never).name;
          if (name.replace(/\+*$/, '') !== base) wrong.push(`${id}: ${base} → ${name}`);
        }
      }
      expect(wrong).toEqual([]);
    } finally {
      i18n.setLang('en');
    }
  });
});

describe('게임 중 영어에서 한국어로 바꾸기', () => {
  it('상점 물약과 상태 이름이 한국어로 돌아온다', async () => {
    // 2026-12-01 아이폰에서 영어로 하다 한국어로 바꾸니 상점 물약이 영어로 남았다.
    // 위에서 한국어로 불러둔 모듈을 버리고 영어로 새로 불러온다.
    const { vi } = await import('vitest');
    vi.resetModules();
    localStorage.setItem('dod_lang', 'en');
    const i18n = await import('./i18n');
    const state = await import('./state');
    const { renderShop } = await import('./ui/shop-ui');
    const { STATUS_INFO } = await import('./combat/statuses');
    document.body.innerHTML = '<div id="app"></div>';
    state.startNewRun(1234, 0, 'swordmaster');
    const run = state.getRun();
    const n = run.map.find((m) => m.kind === 'shop') ?? run.map[1];
    n.kind = 'shop';
    run.currentNodeId = n.id;
    run.player.potions = ['health_potion'];
    i18n.setLang('ko');
    try {
      const text = renderShop().textContent!;
      expect(text).toContain('체력 물약');
      expect(text).not.toMatch(/Potion/);
      expect(STATUS_INFO.strength.name).toBe('힘');
    } finally {
      i18n.setLang('en');
    }
  });
});

describe('영어 설명의 키워드 색', () => {
  it('Vulnerable·Strength·Exhaust 같은 낱말에 색이 붙고, 다른 낱말 속 글자에는 안 붙는다', async () => {
    // 2026-12-01: 키워드 색이 한국어 낱말만 찾아서 영어 설명에는 하나도 안 붙었다.
    const i18n = await import('./i18n');
    const { kwDesc } = await import('./ui/keywords');
    expect(i18n.getLang()).toBe('en');
    const kws = (text: string) => [...kwDesc(text).querySelectorAll('.kw')].map((e) => `${e.className.replace('kw kw-', '')}:${e.textContent}`);
    expect(kws('Deal 8 damage. Apply 2 Vulnerable. Gain Strength +1. Exhaust.'))
      .toEqual(['vulnerable:Vulnerable', 'strength:Strength +1', 'exhaust:Exhaust']);
    expect(kws('Warrior’s Bandage heals you. When Exhausted, draw 1.')).toEqual([]);
    // 실제 카드 설명에서도 붙는다 — 영어 이름이 설명 번역과 어긋나면 여기서 0이 된다.
    const all = Object.keys(cards.CARD_DEFS).map((id) => cards.getEffectiveDef({ defId: id, upgraded: 0, uid: 'x' } as never).description);
    const found = new Set(all.flatMap((d) => kws(d).map((k) => k.split(':')[0])));
    for (const cls of ['vulnerable', 'weak', 'poison', 'burn', 'freeze', 'strength', 'dexterity', 'regen', 'thorns', 'metallicize', 'exhaust', 'innate', 'retain']) {
      expect(found, cls).toContain(cls);
    }
  });

  it('한국어로 돌아가면 한국어 낱말에 색이 붙는다', async () => {
    const i18n = await import('./i18n');
    const { kwDesc } = await import('./ui/keywords');
    i18n.setLang('ko');
    try {
      expect([...kwDesc('취약 +2. 소멸.').querySelectorAll('.kw')].map((e) => e.textContent)).toEqual(['취약 +2', '소멸']);
    } finally {
      i18n.setLang('en');
    }
  });
});

describe('전투 중 언어 바꾸기', () => {
  it('이미 찍힌 전투 로그도 바꾼 언어로 보인다', async () => {
    // 2026-12-01: 로그가 찍힌 순간의 언어로 굳어서, 영어로 바꿔도 지난 줄은 한국어로 남았다.
    const i18n = await import('./i18n');
    const state = await import('./state');
    const { startCombat, endPlayerTurn } = await import('./combat/combat');
    const { renderCombat } = await import('./ui/combat-ui');
    i18n.setLang('ko');
    try {
      state.startNewRun(4321, 0, 'swordmaster');
      const cs = startCombat(state.getRun().player, ['jaw_worm', 'cultist'], 5);
      state.setCombat(cs);
      endPlayerTurn(cs);
      const logText = () => { document.body.innerHTML = '<div id="app"></div>'; return renderCombat().querySelector('.combat-log')!.textContent!; };
      expect(logText()).toMatch(/턴 1 적 행동/);
      i18n.setLang('en');
      const en = logText();
      expect(en).toMatch(/Turn 1/);
      expect(en).not.toMatch(HANGUL);
    } finally {
      i18n.setLang('en');
    }
  });
});

describe('전투 로그 적 턴 강조', () => {
  it('적 턴 줄만 강조하고 다음 내 턴에서 끝난다', async () => {
    // 2026-12-01: 강조를 끝내는 "── 플레이어 턴 ──" 줄을 아무도 안 남겨서, 적 턴 뒤 내 턴에 낸
    // 카드까지 적 행동처럼 강조됐다.
    const state = await import('./state');
    const { startCombat, endPlayerTurn } = await import('./combat/combat');
    const { renderCombat } = await import('./ui/combat-ui');
    state.startNewRun(4321, 0, 'swordmaster');
    const cs = startCombat(state.getRun().player, ['jaw_worm'], 5);
    state.setCombat(cs);
    endPlayerTurn(cs);
    document.body.innerHTML = '<div id="app"></div>';
    const rows = [...renderCombat().querySelectorAll('.combat-log .entry')].map((e) => ({ text: e.textContent!, enemy: e.classList.contains('enemy-log') }));
    const marker = rows.findIndex((r) => r.text === '── Your Turn ──');
    expect(marker, rows.map((r) => r.text).join(' / ')).toBeGreaterThan(0);
    expect(rows.slice(0, marker).some((r) => r.enemy)).toBe(true);
    expect(rows.slice(marker).filter((r) => r.enemy)).toEqual([]);
  });
});
