// 화면으로 끝까지 해 보는 자동 플레이 — 휴대폰 크기 브라우저에서 봇이 실제로 탭하며 런을 진엔딩까지 돈다.
//
//   npm run check:playthrough                 # 열 직업 전부, 한국어
//   npm run check:playthrough -- gunner thief # 고른 직업만
//   npm run check:playthrough -- --lang en    # 영어로
//   npm run check:playthrough -- --random --seed 7  # 화면마다 누를 수 있는 것 중 무작위로 (상점 구매·대장간·물약·리롤·일반 엔딩 등)
//   npm run check:playthrough -- --tower      # 런을 깨고 덱 저장 → 제목 → 시련의 탑 2단계까지(15층·층 규칙·보스 층, 성장 보상 고르기 포함)
//   npm run check:playthrough -- --endless    # 3챕터 갈림길(열쇠가 없으면 엔딩 화면)에서 무한 던전으로 들어가 웨이브 21까지 (보상·단련 고르기·휴식·보스 웨이브)
//   npm run check:playthrough -- --alt        # 두 번째 시작을 골라 시작하고, 깬 뒤 두 번째 시작·지역 업적이 열렸는지까지
//
// 시뮬(tools/*-sim.ts)은 게임 규칙만 돌리고 화면은 안 거친다. 이건 그 반대로, 화면 버튼을 눌러서만 진행한다.
// "어떤 순서로 누르면 멈춘다", "이 화면에서 누를 게 없다", "페이지 오류" 같은 걸 잡으려고 2026-12-01에 만들었다.
// 끝까지 가는 게 목적이라 런을 시작하면 HP를 크게 올리고, 3챕터에서는 열쇠 셋을 쥐여 진엔딩 길도 탄다.
// 결정(어느 칸으로 갈지 등)만 dev 서버의 상태를 읽어서 하고, 행동은 전부 화면 탭이다.
//
// 결과: 콘솔에 직업별 결과(도달한 화면·챕터·행동 수·걸린 시간)와 문제(멈춤·페이지 오류·콘솔 오류).
// 문제가 난 곳은 .playthrough/에 스크린샷을 남긴다. 문제가 있으면 종료 코드 1.

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, '.playthrough');
const PORT = 5176;
const URL = `http://127.0.0.1:${PORT}/`;
const ALL = ['swordmaster', 'gunner', 'fighter', 'magician', 'priest', 'thief', 'summoner', 'engineer', 'gambler', 'blood_mage', 'knight', 'bard'];
const args = process.argv.slice(2);
const lang = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : 'ko';
const RANDOM = args.includes('--random');
// 무한 던전: 엔딩 뒤 "무한 던전 도전"을 눌러 이 웨이브를 넘길 때까지 돈다(보스 웨이브 10·20, 휴식, 성장 보상·단련 고르기를 다 지난다).
const ENDLESS = args.includes('--endless');
// --endless-to N: 웨이브 N까지 (기본 21). 40웨이브부터 나오는 4챕터 보스까지 보려면 41 (2026-12-17)
const ENDLESS_TO = args.includes('--endless-to') ? Number(args[args.indexOf('--endless-to') + 1]) : 21;
// 시련의 탑: 엔딩(또는 3챕터 갈림길)에서 덱을 저장하고 제목으로 나가 탑에 들어간다. 이 단계 수만큼 깨며
// 매번 성장 보상을 다른 종류로 고른다(카드 추가 → 강화 → 제거 …, 5의 배수면 유물).
const TOWER = args.includes('--tower');
const TOWER_TO = 2;
// 두 번째 시작(src/content/alt-starts.ts)을 골라 시작한다. 정말 그 덱으로 시작했는지, 깬 뒤 업적이 열렸는지도 본다 (2026-12-30)
const ALT = args.includes('--alt');
const GROWTH_ORDER = [['카드 추가', 'Add a card'], ['카드 강화', 'Upgrade a card'], ['카드 제거', 'Remove a card'], ['최대 HP', 'Max HP']];
const SEED = args.includes('--seed') ? Number(args[args.indexOf('--seed') + 1]) : 1;
const classes = args.filter((a, i) => !a.startsWith('--') && !['--lang', '--seed', '--endless-to'].includes(args[i - 1]));
const which = classes.length ? classes : ALL;
const PARALLEL = 4;
const MAX_ACTIONS = ENDLESS || TOWER ? 8000 : 4000;
// 무작위 봇이 갈림길에서 무한 던전으로 새면 웨이브를 계속 돌아 4000번을 넘기기도 한다
// (2026-12-03 영어 시드 42 마술사가 무한 던전 전투 중 4000번에 걸렸다. 같은 날 한국어 기술자는 3836번).
// 무한 던전에 들어간 런은 --endless와 같은 한도를 준다.
const ENDLESS_CAP = Math.round(8000 * Math.max(1, ENDLESS_TO / 21));
const STUCK_AFTER = 40; // 같은 상태로 이만큼 눌러도 그대로면 멈춘 것

// 버튼 글자 (한국어, 영어)
const L = {
  newGame: ['새 게임 시작', 'New Game'],
  leaveShop: ['상점 나가기', 'Leave Shop'],
  toMap: ['지도로 돌아가기', 'Return to Map'],
  skip: ['건너뛰기', 'Skip', '계속', 'Continue'],
  endless: ['무한 던전 도전', 'Endless Dungeon'],
  endlessChoice: ['무한 던전으로', 'To the Endless Dungeon'],
  quit: ['그만두기', 'Give Up'],
  temper: ['단련', 'Temper'],
  rest: ['휴식', 'Rest'],
  getRelic: ['유물 획득', 'Get Relic'],
  cancel: ['취소', 'Cancel'],
  trueEnding: ['차원의 문으로', 'Dimensional Gate', 'True Ending'],
};
// 아무 버튼이나 누를 때 빼는 것 — 메뉴·설정·도움말·덱 보기·소리 등
const SKIP_SELECTOR = '.hb-toggle, .hb-item, .pile-link, .settings-btn, .help-btn, .combat-gear, .audio-toggle, .lang-btn, [aria-label*="설정"], [aria-label*="Settings"]';

async function botRun(browser, cls) {
  const pw = await import('@playwright/test');
  const ctx = await browser.newContext({ ...pw.devices['Pixel 7'] });
  const page = await ctx.newPage();
  const issues = [];
  page.on('pageerror', (e) => issues.push(`페이지 오류: ${e.message.slice(0, 160)}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|adsbygoogle|googlesyndication|firebase|ERR_|net::/.test(m.text())) issues.push(`콘솔 오류: ${m.text().slice(0, 160)}`); });
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(({ l, tower }) => {
    localStorage.setItem('dod_lang', l);
    for (const k of ['dod_rebrand_seen', 'dod_tut_combat', 'dod_tut_knight', 'dod_tut_bard', 'dod_tut_rest', 'dod_tut_reward', 'dod_tut_map', 'dod_account_seen', 'dod_hand_swiped', 'dod_all_classes', 'dod_all_content', 'dod_map_pin_hint']) localStorage.setItem(k, '1');
    localStorage.setItem('dod_pwa_dismiss', String(Date.now()));
    // 무한 던전·시련의 탑은 A3을 깨야 열린다 (src/mode-unlocks.ts) — 봇은 A0로 돌므로 열어 둔다
    if (!localStorage.getItem('dod_stats')) localStorage.setItem('dod_stats', JSON.stringify({ version: 1, perCharacter: { gunner: { bestAscension: 3 } } }));
    // 덮어쓰기 확인이 가끔 틀린다(2026-12-02·12-09, 다시 돌리면 통과) — 저장 칸에 쓴 것·페이지 로드를 남겨 두고
    // 확인이 틀릴 때 찍는다. 재로드에도 남게 sessionStorage에.
    try {
      const logW = (e) => { const a = JSON.parse(sessionStorage.getItem('__deckLog') ?? '[]'); a.push(e); sessionStorage.setItem('__deckLog', JSON.stringify(a.slice(-20))); };
      logW({ at: Date.now(), load: location.href, saved: (JSON.parse(localStorage.getItem('dod_saved_decks') ?? '[]') || []).map((d) => d?.id ?? null) });
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (this === localStorage && k === 'dod_saved_decks') {
          try { logW({ at: Date.now(), ids: JSON.parse(v).map((d) => d?.id ?? null), stack: (new Error().stack ?? '').split('\n').slice(2, 7).map((x) => x.trim().replace(/https?:\/\/[^/]+/, '')).join(' < ') }); } catch { /* 기록만 */ }
        }
        return orig.call(this, k, v);
      };
    } catch { /* 기록 못 해도 봇은 돈다 */ }
    // 탑 모드: 저장 칸 셋을 미리 채워 둔다 — 덱 저장이 "덮어쓸 칸 고르기"를 거치게 (2026-12-02 요청)
    if (tower && !localStorage.getItem('dod_saved_decks')) {
      const dummy = (i) => ({ id: `filler${i}`, cls: 'swordmaster', cards: Array.from({ length: 8 }, (_, k) => ({ defId: k % 2 ? 'defend' : 'strike' })),
        relics: [], maxHp: 70, maxEnergy: 3, ascension: 0, savedAt: i });
      localStorage.setItem('dod_saved_decks', JSON.stringify([dummy(0), dummy(1), dummy(2)]));
    }
  }, { l: lang, tower: TOWER });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  // 무작위 모드: 직업·시드마다 같은 순서가 나오게 고정 난수
  let rs = (SEED * 7919 + ALL.indexOf(cls) * 104729) >>> 0 || 1;
  const rnd = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
  let shopActions = 0;
  const t0 = Date.now();
  let actions = 0, sameCount = 0, lastPrint = '', godDone = false, keysDone = false, ended = '';
  const seen = new Set();
  const trace = [];
  const read = () => page.evaluate(async () => {
    const s = await import('/src/state.ts');
    const run = s.getRunOrNull(); const cs = s.getCombatOrNull();
    return {
      screen: s.getScreen(), chapter: run?.chapter ?? 0, floor: run?.floor ?? 0, hp: run?.player.hp ?? 0, gold: run?.player.gold ?? 0,
      deck: run?.player.deck.length ?? 0, relics: run?.player.relics.length ?? 0, keys: run?.player.keys.length ?? 0,
      turn: cs?.turn ?? 0, phase: cs?.phase ?? '', energy: cs?.player.energy ?? 0, hand: cs?.player.hand.length ?? 0,
      enemyHp: cs ? cs.enemies.reduce((a, e) => a + Math.max(0, e.hp), 0) : 0,
      wave: run?.endless?.wave ?? -1, endlessBuffs: run?.endless ? JSON.stringify(run.endless) : '',
      towerLevel: run?.endless?.tower?.level ?? 0, towerCleared: !!run?.endless?.tower?.cleared,
      enemies: cs ? cs.enemies.map((e) => e.defId).join('+') : '',
    };
  });
  const tapFirst = async (selector) => {
    const loc = page.locator(selector).filter({ visible: true });
    const n = await loc.count();
    for (let i = 0; i < n; i++) {
      const el = loc.nth(i);
      if (await el.isDisabled().catch(() => false)) continue;
      const cls = (await el.getAttribute('class').catch(() => '')) ?? '';
      if (/\bdisabled\b/.test(cls)) continue;
      await el.scrollIntoViewIfNeeded().catch(() => {});
      await el.click({ timeout: 3000, force: false }).catch(async () => { await el.click({ timeout: 2000, force: true }).catch(() => {}); });
      return true;
    }
    return false;
  };
  /** 누를 수 있는 것 중 하나 — 기본 모드는 첫 번째, 무작위 모드는 아무거나 */
  const tapPick = async (selector) => {
    if (!RANDOM) return tapFirst(selector);
    const loc = page.locator(selector).filter({ visible: true });
    const n = await loc.count();
    const ok = [];
    for (let i = 0; i < n; i++) {
      const el = loc.nth(i);
      if (await el.isDisabled().catch(() => false)) continue;
      if (/\bdisabled\b/.test((await el.getAttribute('class').catch(() => '')) ?? '')) continue;
      const tx = (await el.textContent().catch(() => '')) ?? '';
      if (/포기|Give Up/.test(tx)) continue;
      ok.push(el);
    }
    if (!ok.length) return false;
    const el = ok[Math.floor(rnd() * ok.length)];
    await el.scrollIntoViewIfNeeded().catch(() => {});
    await el.click({ timeout: 3000 }).catch(async () => { await el.click({ timeout: 2000, force: true }).catch(() => {}); });
    return true;
  };
  const tapText = async (texts, scope = '#app') => {
    for (const tx of texts) {
      if (await tapFirst(`${scope} button:has-text("${tx}")`)) return true;
    }
    return false;
  };
  const tapAnyButton = async () => tapFirst(`#app button:not(${SKIP_SELECTOR}):not(:has-text("포기")):not(:has-text("Give Up")):not(:has-text("그만두기"))`);
  let endlessIn = false, maxWave = 0, tempered = 0, temperOffered = 0;
  const bosses = {};
  let deckSaved = false, towerIn = false, towerClears = 0, grown = 0, forks = 0, riskyTaken = 0;
  /** 탑 모드의 화면별 행동. 'acted'면 눌렀다, 'done'이면 끝, 아니면 보통 처리로 */
  const towerStep = async (st) => {
    const save = async () => {
      if (deckSaved) return true;
      if (!(await tapFirst('.deck-save-btn'))) return false;
      await page.waitForTimeout(200);
      // 칸이 꽉 찼으면 덮어쓸 칸 고르기가 떠야 한다 — 첫 칸을 덮어쓴다
      if (!(await page.locator('.deck-save-slot').count())) issues.push('칸이 꽉 찼는데 덮어쓸 칸 고르기가 안 뜸');
      await tapFirst('.deck-save-slot');
      await page.waitForTimeout(200);
      deckSaved = (await page.locator('.deck-saved-note').count()) > 0;
      if (!deckSaved) issues.push(`덱 저장이 안 됨: ${st.screen}`);
      if (process.env.PT_DEBUG) {
        const snap = await page.evaluate(async () => ({ slots: JSON.parse(localStorage.getItem('dod_saved_decks') ?? '[]').map((d) => d?.id), run: (await import('/src/state.ts')).getRunOrNull()?.deckSavedId, note: document.querySelector('.deck-saved-note')?.textContent }));
        issues.push(`[debug] 저장 직후 ${st.screen}: ${JSON.stringify(snap)}`);
      }
      return deckSaved;
    };
    if (!towerIn && st.screen === 'true_ending_choice') {
      if (!deckSaved) { await save(); return 'acted'; }
      return (await tapText(['여기서 멈춘다', 'Stop here'])) ? 'acted' : 'none';
    }
    if (!towerIn && ['win', 'true_win'].includes(st.screen)) {
      if (!deckSaved) { if (!(await save())) issues.push(`엔딩 화면에 덱 저장 버튼이 없음: ${st.screen}`); }
      return (await tapText(['제목 화면으로', 'Title Screen'])) ? 'acted' : 'none';
    }
    if (!towerIn && st.screen === 'title' && deckSaved) {
      return (await tapFirst('#app button:has-text("시련의 탑"), #app button:has-text("Trial Tower")')) ? 'acted' : 'none';
    }
    if (st.screen === 'tower') {
      // 칸 셋이 차 있었으니 덱 저장은 한 칸을 덮어썼어야 한다 — 채워 둔 덱 하나가 방금 깬 덱으로 바뀌었는지.
      // 어느 칸인지는 보지 않는다(엔딩 직후 업적 알림이 목록을 덮으면 봇의 탭이 다른 칸에 떨어지기도 한다).
      const slots = await page.evaluate(() => JSON.parse(localStorage.getItem('dod_saved_decks') ?? '[]'));
      const mine = slots.findIndex((d) => d && !String(d.id).startsWith('filler') && d.cls === cls);
      const fillers = slots.filter((d) => d && String(d.id).startsWith('filler')).length;
      if (mine < 0 || fillers !== 2) {
        issues.push(`덮어쓰기 결과가 이상함: ${slots.map((d) => d?.cls ?? '빈칸').join(',')}`);
        const log = await page.evaluate(() => sessionStorage.getItem('__deckLog') ?? '[]');
        for (const e of JSON.parse(log)) issues.push(`  [칸 기록] ${JSON.stringify(e)}`);
      }
      // 그 덱을 골라 시작한다
      if (mine >= 0) { await page.locator('.tower-deck').nth(mine).click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300); }
      if (!(await tapFirst('.tower-start-btn'))) { issues.push('탑 화면에서 시작을 못 누름'); return 'done'; }
      towerIn = true;
      await page.waitForTimeout(300);
      const started = await page.evaluate(async () => (await import('/src/state.ts')).getRunOrNull()?.characterClass);
      if (started !== cls) issues.push(`탑이 다른 덱으로 시작함 (${started})`);
      return 'acted';
    }
    if (towerIn && st.screen === 'endless_result') {
      // 성장 칸: 종류 고르기 → (카드·유물 목록이면) 첫 번째 → "덱이 자랐습니다"
      if (await page.locator('.growth-cards .card').count()) { await tapFirst('.growth-cards .card'); return 'acted'; }
      if (await page.locator('.growth-relic').count()) { await tapFirst('.growth-relic'); return 'acted'; }
      if (await page.locator('.growth-option').count()) {
        const pickRelic = st.towerLevel % 5 === 0 && await tapFirst('.growth-option:has-text("유물"), .growth-option:has-text("A relic")');
        if (!pickRelic) {
          const [ko, en] = GROWTH_ORDER[grown % GROWTH_ORDER.length];
          if (!(await tapFirst(`.growth-option:has-text("${ko}"), .growth-option:has-text("${en}")`))) await tapFirst('.growth-option');
        }
        await page.waitForTimeout(150);
        if (!(await page.locator('.growth-cards, .growth-relics').count())) grown++; // 최대 HP는 바로 받는다
        return 'acted';
      }
      if (await page.locator('.growth-panel .deck-saved-note').count()) {
        // 카드·유물 목록에서 고른 경우는 여기서 센다
        if (grown < towerClears + 1) grown = towerClears + 1;
      }
      if (st.towerCleared) towerClears++;
      else issues.push(`탑 ${st.towerLevel}단계에서 짐 (${st.wave}층)`);
      if (towerClears >= TOWER_TO || !st.towerCleared) return 'done';
      return (await tapFirst('#app button:has-text("오르기"), #app button:has-text("Climb")')) ? 'acted' : 'done';
    }
    return 'none';
  };

  const cap = () => (maxWave > 0 ? Math.max(MAX_ACTIONS, ENDLESS_CAP) : MAX_ACTIONS);
  while (actions < cap()) {
    const st = await read().catch(() => null);
    if (!st) { issues.push('상태를 못 읽음'); break; }
    seen.add(st.screen);
    if (st.wave > maxWave) maxWave = st.wave;
    // 무한 던전 보스 웨이브에 나온 적 — 4챕터 보스(사도·역병 의사·공허의 심장)는 40웨이브부터 (rules.ts ENDLESS_LATE_BOSSES)
    if (ENDLESS && st.screen === 'combat' && st.wave > 0 && st.wave % 10 === 0 && !st.towerLevel && !bosses[st.wave]) {
      bosses[st.wave] = st.enemies;
      if (st.wave < 40 && /death_apostle|plague_doctor|void_heart/.test(st.enemies)) issues.push(`웨이브 ${st.wave}에 4챕터 보스: ${st.enemies}`);
    }
    if (ENDLESS && !endlessIn && ['true_win', 'win'].includes(st.screen)) {
      // 엔딩 직후에는 업적·해금 알림이 버튼 위를 덮고 있을 수 있다 — 눌렀다고 넘어가지 말고 화면이 바뀔 때까지 다시 누른다
      for (let k = 0; k < 20 && !endlessIn; k++) {
        await tapText(L.endless); actions++;
        await page.waitForTimeout(500);
        endlessIn = (await read().catch(() => st)).screen === 'endless_wave_clear';
      }
      if (endlessIn) continue;
      issues.push(`엔딩 화면에서 무한 던전으로 못 들어감: ${st.screen}`);
    }
    if (ENDLESS && st.screen === 'endless_wave_clear' && st.wave >= ENDLESS_TO) {
      if (await tapText(L.quit)) { actions++; await page.waitForTimeout(300); continue; }
    }
    if (TOWER) {
      const r = await towerStep(st);
      if (r === 'done') { ended = 'tower_done'; break; }
      if (r === 'acted') { actions++; await page.waitForTimeout(300); continue; }
    }
    if (['true_win', 'win', 'lose', 'endless_result'].includes(st.screen)) {
      ended = st.screen;
      if (ALT && ['true_win', 'win'].includes(st.screen)) {
        const miss = await page.evaluate(async () => {
          const run = (await import('/src/state.ts')).getRun(); const { isUnlocked } = await import('/src/achievements.ts');
          return ['alt_win', `${run.region}_win`].filter((id) => !isUnlocked(id));
        });
        if (miss.length) issues.push(`깼는데 안 열린 업적: ${miss.join(', ')}`);
      }
      break;
    }
    // HP를 크게 올려 둬서, 무작위로 소멸 카드를 다 써 덱이 바닥나면 이길 수도 질 수도 없는 전투가 끝없이 간다
    // (실제 플레이라면 HP가 깎여 진다). 게임 버그가 아니라 따로 적고 끝낸다 — 2026-12-01 갬블러 영어 시드 2.
    if (st.screen === 'combat' && st.turn > 60) { ended = 'long_combat'; break; }
    // 한 번만: 런이 시작되면 HP를 크게, 3챕터에서 열쇠 셋
    if (st.screen === 'map' && !godDone) {
      const got = await page.evaluate(async () => (await import('/src/state.ts')).getRun().characterClass);
      if (got !== cls) issues.push(`다른 직업으로 시작함: ${got}`);
      if (ALT) {
        const bad = await page.evaluate(async (c) => {
          const run = (await import('/src/state.ts')).getRun(); const { ALT_STARTS } = await import('/src/content/alt-starts.ts');
          return run.start === 'alt' && run.characterClass === c && run.player.relics.some((r) => (r.defId ?? r) === ALT_STARTS[c].relic) ? '' : `start=${run.start} class=${run.characterClass} 유물=${run.player.relics.map((r) => r.defId ?? r)}`;
        }, cls);
        if (bad) issues.push(`두 번째 시작이 아님: ${bad}`);
      }
      await page.evaluate(async () => { const s = await import('/src/state.ts'); const p = s.getRun().player; p.maxHp = 5000; p.hp = 5000; });
      godDone = true;
    }
    if (st.chapter >= 3 && !keysDone && st.screen === 'map') {
      await page.evaluate(async () => { const s = await import('/src/state.ts'); s.getRun().player.keys = ['will', 'emotion', 'body']; });
      keysDone = true;
    }

    let did = false;
    switch (st.screen) {
      case 'title':
        did = await tapText(L.newGame);
        break;
      case 'character_select': {
        const idx = ALL.indexOf(cls);
        // 화면이 바뀐 직후 0.3초는 탭을 버린다(dom.ts holdTaps). 봇이 그 안에 누르면 직업이 안 바뀌어, 골라 달라는
        // 직업 대신 검사로 끝까지 가고도 통과로 나왔다 (2026-12-30, 열둘 중 셋) — 골라졌는지 보고 다시 누른다.
        const picked = page.locator('.cs-item').nth(idx);
        for (let i = 0; i < 4; i++) {
          await picked.click({ timeout: 3000 }).catch(() => {});
          await page.waitForTimeout(150);
          if (/cs-item--active/.test(await picked.getAttribute('class').catch(() => '') ?? '')) break;
          await page.waitForTimeout(250);
        }
        if (ALT && !(await tapFirst('.cs-start-pick:nth-child(2):not(.on)')) && !(await page.locator('.cs-start-pick:nth-child(2).on').count())) issues.push('두 번째 시작 칸을 못 누름');
        did = await tapFirst('.cs-start-btn');
        break;
      }
      case 'neow_blessing':
        did = await tapPick('.neow-card');
        break;
      case 'map':
        shopActions = 0;
        did = await tapPick('.map-node.accessible');
        // 휴대폰은 칸을 누르면 설명 창이 먼저 뜬다 (2026-12-08) — "들어가기"
        if (did) { await page.waitForTimeout(120); if (await page.locator('.map-node-sheet .mns-enter').count()) await tapFirst('.map-node-sheet .mns-enter'); }
        break;
      case 'combat': {
        if (st.phase === 'won' || st.enemyHp === 0) { did = await tapFirst('.combat-top button'); if (did) break; }
        // 낼 수 있는 카드 → (대상이 필요하면) 적
        const before = st.hand;
        if (RANDOM && rnd() < 0.12 && await tapPick('.potion-slot.filled')) {
          await page.waitForTimeout(120);
          // 물약은 누르면 물약 창이 뜬다 (2026-12-03): 적 물약은 적을 누르거나 "던지기", 내 물약은 "마시기"
          if ((await page.locator('.potion-panel.to-enemy').count()) && rnd() < 0.5) await tapPick('.enemy.targetable');
          else if (await page.locator('.potion-panel .pp-use').count()) await tapFirst('.potion-panel .pp-use');
          if (await page.locator('.potion-panel').count()) await tapFirst('.potion-panel .pp-cancel');
          did = true; break;
        }
        did = await tapPick('.hand-cards .card:not(.disabled):not(.no-energy)');
        if (did) {
          await page.waitForTimeout(120);
          if (await page.locator('.hand-cards .card.selected').count()) await tapFirst('[data-enemy-uid]:not(.dead)');
          const after = await read().catch(() => st);
          if (after.hand === before && after.energy === st.energy && after.enemyHp === st.enemyHp) did = false; // 아무 일도 안 일어남 → 턴 종료로
        }
        if (!did) {
          did = await tapFirst('.end-turn-btn');
          await page.waitForTimeout(120);
          await tapFirst('.end-turn-btn'); // 남은 에너지 경고 뒤 한 번 더
        }
        break;
      }
      case 'reward':
        if (RANDOM) { did = await tapPick('#app .reward-screen button, #app .reward-cards .card:not(.disabled)'); break; }
        if (await tapText(L.getRelic)) { did = true; break; }
        // 카드는 눌러서 고르고 아래 "카드 받고 계속"으로 확정한다 (2026-12-03) — 고른 채로 카드를 또 누르면 취소된다
        if (await page.locator('.reward-cards .card.selected').count()) { did = await tapText(L.skip); break; }
        did = (await tapFirst('.reward-cards .card:not(.disabled)')) || (await tapText(L.skip));
        break;
      case 'rest':
        // 대장간은 같은 카드를 두 번 눌러야 확정된다 — 아무거나 고르면 매번 다른 카드의 미리보기만 바꾸며 맴돈다 (2026-12-30)
        if (RANDOM && await page.locator('.smith-card.upgrading').count()) { await page.waitForTimeout(320); did = await tapFirst('.smith-card.upgrading'); break; }
        if (RANDOM) { did = await tapPick(`#app button:not(${SKIP_SELECTOR}), #app .rest-card-row .card, #app .card-list-overlay .card`); break; }
        did = await tapText(L.rest);
        if (!did) did = await tapAnyButton();
        break;
      case 'shop':
        shopActions++;
        if (RANDOM && shopActions < 10) { did = await tapPick(`#app button:not(${SKIP_SELECTOR}), #app .card:not(.disabled), .card-list-overlay .card`); break; } // 상점 화면은 reward-screen 틀을 쓴다
        if (await page.locator('.card-list-overlay').count()) { did = await tapFirst('.card-list-overlay button'); break; }
        did = await tapText(L.leaveShop);
        // 카드 제거 목록 안에서는 "상점 나가기"가 없다 — 무작위로 눌러 들어온 뒤 멈췄다 (2026-12-03, 성직자 챕터 3)
        if (!did) did = await tapText(L.cancel);
        break;
      case 'event':
        did = (await tapText(L.toMap)) || (await tapPick('.event-choices > *:not(.disabled)'));
        break;
      case 'chapter_clear':
        // 보스 유물을 하나 고르고(이미 다 가졌으면 없다) 다음 챕터를 시작한다. "포기하고 나가기"는 누르지 않는다.
        if (!(await page.locator('.boss-relic-choice[style*="128,192,96"]').count())) await tapPick('.boss-relic-choice');
        await page.waitForTimeout(120);
        // 1챕터 뒤에는 갈림길도 고른다 (run/regions.ts)
        if (await page.locator('.region-pick').count() && !(await page.locator('.region-pick.on').count())) { await page.locator('.region-pick').nth(ALT ? ALL.indexOf(cls) % 2 : 0).click({ timeout: 3000 }).catch(() => {}); if (!(await page.locator('.region-pick.on').count())) await tapPick('.region-pick'); await page.waitForTimeout(120); }
        did = await tapText(['시작', 'Start']);
        break;
      case 'endless_wave_clear':
        // 단련 고르기 화면이면 카드를 고른다. 아니면 기본 모드는 단련 → 아무 보상 → 다음 웨이브 순.
        if (await page.locator('.temper-cards .card').count()) {
          did = RANDOM ? await tapPick('.temper-cards .card, #app button') : await tapPick('.temper-cards .card');
          if (did && !(await page.locator('.temper-cards').count())) tempered++;
          break;
        }
        if (RANDOM) { did = await tapPick(`#app button:not(${SKIP_SELECTOR}):not(:has-text("그만두기"))`); break; }
        // 탑 갈림길(2026-12-17): 평탄한 길·험한 길을 번갈아 고른다
        if (await page.locator('.tower-path-btn').count()) {
          const risky = forks++ % 2 === 1;
          did = await tapFirst(risky ? '.tower-path-btn.risky' : '.tower-path-btn.safe');
          if (did && risky) riskyTaken++;
          break;
        }
        if (await tapText(L.temper)) { temperOffered++; did = true; } else did = await tapAnyButton();
        break;
      case 'true_ending_choice':
        // 무한 던전 모드는 갈림길의 "무한 던전으로"로 들어간다 (열쇠가 없는 런은 승리 화면의 버튼으로)
        if (ENDLESS && !endlessIn) {
          did = await tapText(L.endlessChoice);
          await page.waitForTimeout(400);
          endlessIn = (await read().catch(() => st)).screen === 'endless_wave_clear';
          break;
        }
        did = RANDOM ? await tapPick(`#app button:not(${SKIP_SELECTOR})`) : ((await tapText(L.trueEnding)) || (await tapAnyButton()));
        break;
      default:
        did = RANDOM ? await tapPick(`#app button:not(${SKIP_SELECTOR})`) : await tapAnyButton();
    }
    actions++;
    await page.waitForTimeout(did ? 140 : 300);

    const after = await read().catch(() => st);
    if (process.env.PT_TRACE) trace.push(`${actions} ${after.screen} ch${after.chapter} f${after.floor} hp${after.hp} turn${after.turn} e${after.enemyHp} hand${after.hand} en${after.energy}`);
    const fp = JSON.stringify(after);
    if (fp === lastPrint) sameCount++; else { sameCount = 0; lastPrint = fp; }
    if (!did && sameCount === 3) issues.push(`누를 게 없음: ${after.screen} (챕터 ${after.chapter} 층 ${after.floor})`);
    if (sameCount >= STUCK_AFTER) {
      issues.push(`멈춤: ${after.screen} (챕터 ${after.chapter} 층 ${after.floor}) — ${STUCK_AFTER}번 눌러도 상태가 그대로`);
      break;
    }
  }
  if (!ended && actions >= cap()) issues.push(`행동 ${cap()}번 안에 못 끝냄`);
  const fin = await read().catch(() => ({}));
  if (process.env.PT_TRACE) (await import('node:fs')).writeFileSync(`${OUT}/${lang}-${cls}-trace.txt`, trace.join('\n'));
  if (issues.length) await page.screenshot({ path: `${OUT}/${lang}-${RANDOM ? `r${SEED}-` : ''}${cls}.png`, fullPage: true }).catch(() => {});
  await ctx.close();
  if (TOWER && towerClears < TOWER_TO && ended !== 'long_combat') issues.push(`시련의 탑 ${TOWER_TO}단계까지 못 감 (깬 단계 ${towerClears})`);
  if (TOWER && grown < Math.min(towerClears, TOWER_TO)) issues.push(`덱 성장을 ${towerClears}번 중 ${grown}번만 받음`);
  if (TOWER && towerClears > 0 && !riskyTaken) issues.push(`탑 갈림길에서 험한 길을 한 번도 못 고름 (갈림길 ${forks})`);
  if (ENDLESS && maxWave < ENDLESS_TO && ended !== 'long_combat') issues.push(`무한 던전 웨이브 ${ENDLESS_TO}까지 못 감 (최고 ${maxWave})`);
  // 보상 웨이브의 성장 칸은 판금·단련·독술 중 하나라, 독술이 있는 덱은 네 번 다 단련이 안 나올 수 있다(약 20%) —
  // 2026-12-08 갬블러가 그래서 걸렸다. 나왔는데 못 고른 것만 문제로 본다.
  if (ENDLESS && !RANDOM && temperOffered > 0 && tempered === 0) issues.push('무한 던전에서 단련이 나왔는데 못 고름');
  return { cls, ended: ended || fin.screen, chapter: fin.chapter, wave: maxWave, tempered, towerClears, grown, actions, bosses, riskyTaken, forks, secs: Math.round((Date.now() - t0) / 1000), screens: [...seen], issues: [...new Set(issues)] };
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const vite = spawn(resolve(ROOT, 'node_modules/.bin/vite'), ['--port', String(PORT), '--host', '127.0.0.1', '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await new Promise((ok, fail) => {
      const t = setTimeout(() => fail(new Error('dev 서버가 안 뜬다')), 30_000);
      vite.stdout.on('data', (d) => { if (String(d).includes('ready')) { clearTimeout(t); ok(); } });
      vite.on('exit', (c) => fail(new Error(`dev 서버 종료 (exit ${c})`)));
    });
    const pw = await import('@playwright/test');
    const browser = await pw.chromium.launch();
    const results = [];
    const queue = [...which];
    await Promise.all(Array.from({ length: Math.min(PARALLEL, queue.length) }, async () => {
      while (queue.length) {
        const cls = queue.shift();
        const r = await botRun(browser, cls).catch((e) => ({ cls, ended: 'crash', issues: [String(e).slice(0, 200)], screens: [] }));
        results.push(r);
        console.log(`${r.issues.length ? '✗' : '✓'} ${cls.padEnd(12)} ${String(r.ended).padEnd(14)} 챕터 ${r.chapter ?? '-'}${ENDLESS ? ` · 웨이브 ${r.wave ?? '-'} · 단련 ${r.tempered ?? 0}` : ''}${TOWER ? ` · 탑 ${r.towerClears ?? 0}단계 · 성장 ${r.grown ?? 0} · 험한 길 ${r.riskyTaken ?? 0}/${r.forks ?? 0}` : ''}${ENDLESS && r.bosses && Object.keys(r.bosses).length ? ` · 보스 ${Object.entries(r.bosses).map(([w, e]) => `W${w} ${e}`).join(', ')}` : ''} · 행동 ${r.actions ?? '-'} · ${r.secs ?? '-'}초${r.issues.length ? '\n    ' + r.issues.join('\n    ') : ''}`);
      }
    }));
    await browser.close();
    const okEnd = TOWER ? ['tower_done', 'long_combat'] : ENDLESS ? ['endless_result', 'lose', 'long_combat'] : RANDOM ? ['true_win', 'win', 'endless_result', 'long_combat'] : ['true_win'];
    // 무작위 봇은 3챕터 갈림길에서 무한 던전으로 들어가기도 한다 — 거기서 끝나도 정상 (2026-12-03, 문제로 잘못 셌다)
    const bad = results.filter((r) => r.issues.length || !okEnd.includes(r.ended));
    if (results.some((r) => r.ended === 'long_combat')) console.log('long_combat: 덱이 소멸로 바닥나 60턴을 넘긴 전투 — HP를 올려 둔 봇에서만 생긴다(실제로는 진다).');
    console.log(`\n${results.length}개 직업 · ${TOWER ? `시련의 탑 ${TOWER_TO}단계까지 간 직업 ${results.filter((r) => (r.towerClears ?? 0) >= TOWER_TO).length}` : ENDLESS ? `무한 던전 웨이브 ${ENDLESS_TO}까지 간 직업 ${results.filter((r) => (r.wave ?? 0) >= ENDLESS_TO).length}` : `진엔딩까지 간 직업 ${results.filter((r) => r.ended === 'true_win').length}`} · 문제 ${bad.length} · 지나간 화면: ${[...new Set(results.flatMap((r) => r.screens))].join(', ')}`);
    process.exitCode = bad.length ? 1 : 0;
  } finally {
    vite.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
