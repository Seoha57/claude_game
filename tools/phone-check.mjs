// 휴대폰 화면 전체 점검 — 안드로이드·아이폰 기기 흉내로 화면 26개를 한국어·영어로 찍는다.
//
//   npm run check:phones            # 안드로이드 + 아이폰
//   npm run check:phones -- android # 안드로이드만 (Chromium)
//   npm run check:phones -- iphone  # 아이폰만 (WebKit)
//   npm run check:phones -- tablet ipad  # 안드로이드 태블릿·1024px 노트북 (Chromium), 아이패드 (WebKit)
//   npm run check:phones -- android --only=combat_field,shop_companion  # 장면만 골라
//   npm run check:phones -- fold    # 갤럭시 Z 폴드 펼침·펼침 가로·커버 (Chromium, 기본 실행에도 들어 있다)
//
// 결과는 .phone-check/ 에 남는다: 화면별 스크린샷, 기기·언어별 모아 보기(sheet-*.png),
// report.json. 7일 넘은 파일은 다음 실행 때 지운다. 콘솔에는 기계로 잡히는 것만 찍는다:
//  - 옆으로 스크롤, 화면 밖 요소, 잘린 글자, 카드 밖으로 넘친 카드 글
//  - 스크롤도 안 되는데 화면 아래로 밀려 안 보이는 버튼·카드 (붐비는 전투에서 손패가 사라진 것)
//  - 누를 것의 가운데를 다른 요소가 덮음 (업적·시너지 알림처럼 잠깐 뜨는 건 뺀다)
//  - 영어 화면에 남은 한글
//  - 설명 상자(.float-tip)가 화면 밖으로 나감 — 설명이 있는 요소를 하나씩 눌러 본다
//  - 손가락으로 카드를 냈을 때 안 나감
//  - 가로로 든 폰에서 "세로로 돌려 주세요" 안내가 안 뜸
// 2026-12-01 전수 점검에서 찾은 문제(붐비는 전투 손패 사라짐, 설명 잘림, 영어 한글 남음)는 이걸로 다
// 잡힌다. 그래도 색·대비·어색한 배치는 모아 보기를 눈으로 봐야 한다.
//
// 준비:
//  - npx playwright install chromium webkit
//  - WebKit은 리눅스 시스템 라이브러리가 필요하다. 이 머신(Rocky Linux, sudo 없음)처럼
//    못 깔면 podman이나 docker로 Playwright 공식 이미지 안에서 돌린다 (자동).
//    이미지는 package-lock의 @playwright/test 버전과 맞춘다. 2.9GB라 점검이 끝나면 지운다
//    (다음에 다시 받는 데 1분쯤). 계속 둘 거면 --keep-image.
//
// 데스크톱 Firefox를 폰 크기로 줄여 보는 것과 다르다: 모바일 viewport 처리, 화면 배율,
// 터치, 모바일 브라우저 식별값이 들어간다. 그래도 실제 기기는 아니다 — 아이폰 노치,
// 홈 화면 앱(PWA)으로 띄운 모습은 실제 폰으로 본다.
// CI에서 도는 휴대폰 회귀 테스트는 e2e/mobile-layout.spec.ts.

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, '.phone-check');
const PORT = 5175;
const URL = `http://127.0.0.1:${PORT}/`;

const DEVICES = {
  android: { engine: 'chromium', devices: ['Galaxy S8', 'Pixel 7'] },
  iphone: { engine: 'webkit', devices: ['iPhone SE (3rd gen)', 'iPhone 15 Pro Max'] },
  // 2026-12-01: 601~1024px는 아무도 안 봤다. 820px 영어 전투에서 턴 종료가 화면 밖으로 나가 있었다.
  tablet: { engine: 'chromium', devices: ['Galaxy Tab S4', 'Galaxy Tab S4 landscape', 'Laptop 1024'] },
  ipad: { engine: 'webkit', devices: ['iPad Mini', 'iPad (gen 11) landscape'] },
  // 2026-12-04: 첫 테스터가 갤럭시 폴드를 펼쳐서 했다. 펼치면 984×1016 거의 정사각(601~1024 사이 배치),
  // 접으면 360px 커버 화면. 기본 실행에 넣는다.
  fold: { engine: 'chromium', devices: ['Galaxy Z Fold 7', 'Galaxy Z Fold 7 landscape', 'Galaxy Z Fold 7 Cover'] },
};
// Playwright 기기 목록에 없는 것 — 마우스로 하는 좁은 노트북 창
const CUSTOM_DEVICES = {
  'Laptop 1024': { viewport: { width: 1024, height: 700 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
};
const deviceConfig = (pw, dev) => pw.devices[dev] ?? CUSTOM_DEVICES[dev];
// 펼친 폴드는 태블릿처럼 본다(가로로 들어도 높이가 900px대라 "세로로 돌려 주세요"가 안 뜨는 게 맞다)
const isPhone = (dev) => !/iPad|Tab|Laptop|Fold \d+( landscape)?$/.test(dev);

const SCREENS = ['title', 'character_select', 'neow_blessing', 'map', 'combat', 'reward', 'shop', 'rest', 'event',
  'chapter_clear', 'win', 'lose', 'true_ending_choice', 'true_win', 'codex', 'stats', 'help', 'achievements',
  'history', 'daily', 'settings', 'challenge', 'sync', 'endless_wave_clear', 'endless_result', 'leaderboard',
  // 적 셋에 상태가 잔뜩 — 2026-12-01에 이 상황에서 적이 세로로 쌓여 손패와 턴 종료가 화면 밖으로 밀렸다.
  'combat_crowded',
  // 시련의 탑 (2026-12-02): 덱 셋을 저장한 탑 화면, 5단계를 깬 결과(성장 칸), 성장 칸의 카드 목록, 리더보드 탑 탭.
  // 탑 화면들은 통계를 A3 클리어로 세워 둔다(잠금 해제). 앞 화면에 영향이 없게 맨 끝에 둔다.
  'tower', 'tower_result', 'tower_result_cards', 'leaderboard_tower',
  // 탑 층 (2026-12-09): 층 구성을 펼친 탑 화면(12단계), 엘리트 층을 깬 뒤(보상 + 다음 층 규칙), 보스 직전(다음 층 보스)
  'tower_plan', 'tower_floor', 'tower_floor_boss',
  // 저장 칸 셋이 꽉 찬 채 승리 화면에서 덱 저장 → 덮어쓸 칸 고르기
  'win_save_full',
  // 한 번도 못 깬 사람 — 패배 화면(조언 한 줄·다음 목표), 첫 모험 과제를 펼친 제목 화면 (2026-12-30)
  'lose_tip', 'title_first',
  // 패배 화면에서 나를 쓰러뜨린 보스의 행동 창을 연 것 (2026-12-30)
  'lose_foe',
  // 계정 (2026-12-02): 로그인 전(이메일 칸 펼침), 게스트 닉네임 정하기, 게스트(잇기 칸)
  'account', 'account_nick', 'account_guest',
  // 방패기사 (2026-12-08): 설명이 긴 카드(반격 태세·짓누르는 방패·집결·창 돌격·앙갚음)를 손에 쥐고 견고·방패 광휘·
  // 반격 태세가 붙은 전투, 기사로 고른 캐릭터 선택, 기사 카드 보상
  'character_select_knight', 'combat_knight', 'reward_knight',
  // 음유시인 (2026-12-10): 영어가 긴 카드(대합창·절대 음감·기립 박수·전투 찬가·오스티나토)에 음표가 붙고 선율 칸(솔 차례)·
  // 화음 파워가 붙은 전투, 음유시인으로 고른 캐릭터 선택, 음유시인 카드 보상
  'character_select_bard', 'combat_bard', 'reward_bard',
  // 6~10주차 새 콘텐츠 (2026-12-09): 선택지 셋에 영어가 긴 새 이벤트(퇴역 병사), 점액 군주가 새끼 둘을 부른 전투
  'event_new', 'combat_new_foes', 'combat_boss_new', 'daily_new',
  // 전장 물체·동행 용병·카드 숙련 (2026-12-28): 적 셋에 물체까지 넷이 선 전투(폭발 예고·꼬리표·용병·★ 카드), 소환수 옆 토템,
  // 용병 줄이 붙은 지도, 용병 칸이 있는 상점, 용병 야영지 이벤트. 12-24에 넣고도 점검에 장면이 없어 아무도 안 본 채였다.
  'combat_field', 'combat_field_totem', 'map_companion', 'shop_companion', 'event_camp',
  // 2챕터 갈림길·4챕터·두 번째 시작 (2026-12-30). 갈림길 화면 자체는 chapter_clear에 같이 나온다
  'character_select_alt', 'chapter_clear_fork', 'map_region', 'combat_foundry', 'combat_archive', 'combat_deep', 'event_forge', 'event_well',
  // 앱에서만 보이는 광고 자리 (2026-12-28): 쓰러졌을 때 다시 일어서기, 상점 카드 새로 뽑기 — 앱인 척하고 찍는다
  'combat_revive', 'shop_ad', 'title_rate', 'character_select_link',
  // 오늘의 순위 (2026-12-31): 도전 화면(내 줄이 열 줄 아래)·리더보드 탭·진 판의 등록 칸, 관리자 "처음 온 사람" 표. 서버 답은 가짜로 준다
  'daily_rank', 'leaderboard_daily', 'lose_daily', 'account_newcomers',
  // 2026-12-03 바뀐 흐름: 보상 카드를 고른 상태(받기 버튼), 물약 창(적에게 던지기 — 적 깜빡임·안내 / 마시기),
  // 지도 유물 목록 팝업(#app 밖 body에 붙는다). 팝업이 다음 화면에 남지 않게 맨 끝에 둔다.
  'reward_selected', 'combat_potion', 'combat_potion_self', 'map_relics',
  // 2026-12-10: 의견 창(글을 적은 상태)·보낸 뒤 감사 창, 제목에서 뒤로 가기 → 종료 확인 창, 도감을 내린 채 위에 붙은 "← 제목으로"
  'feedback', 'feedback_done', 'exit_confirm', 'codex_scrolled'];

/** --only=combat_field,shop_companion 처럼 장면을 골라 찍는다 (컨테이너에는 환경 변수로 넘긴다) */
function screensToRun() {
  const only = process.env.PHONE_ONLY ?? process.argv.find((a) => a.startsWith('--only='))?.slice(7);
  if (!only) return SCREENS;
  const want = only.split(',');
  const bad = want.filter((w) => !SCREENS.includes(w));
  if (bad.length) throw new Error(`없는 장면: ${bad.join(', ')}`);
  return SCREENS.filter((x) => want.includes(x));
}

const slug = (s) => s.replace(/[^A-Za-z0-9]/g, '');

// ── 워커: 한 엔진으로 기기들을 돌린다 (컨테이너 안에서도 이 함수가 돈다) ──────────
async function worker(engineName, devices, url) {
  const pw = await import('@playwright/test');
  const browser = await pw[engineName].launch();
  const one = async (lang, dev) => {
    const report = [];
    const cfg = deviceConfig(pw, dev);
    const ctx = await browser.newContext({ ...cfg });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((l) => {
      localStorage.setItem('dod_lang', l);
      for (const k of ['dod_rebrand_seen', 'dod_tut_combat', 'dod_tut_knight', 'dod_tut_bard', 'dod_tut_rest', 'dod_tut_reward', 'dod_account_seen', 'dod_hand_swiped', 'dod_all_classes', 'dod_all_content', 'dod_map_pin_hint']) localStorage.setItem(k, '1');
      localStorage.setItem('dod_pwa_dismiss', String(Date.now()));
    }, lang);
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    for (const screen of screensToRun()) {
      const res = await page.evaluate(gotoAndInspect, screen).catch((e) => ({ error: String(e).slice(0, 160) }));
      await page.screenshot({ path: `${OUT}/${lang}-${slug(dev)}-${screen}.png`, fullPage: true }).catch(() => {});
      if (['combat', 'combat_crowded', 'combat_knight', 'combat_bard'].includes(screen) && cfg.hasTouch) res.touch = await touchPlay(page);
      report.push({ engine: engineName, device: dev, lang, screen, ...res });
    }
    if (errors.length) report.push({ engine: engineName, device: dev, lang, pageErrors: [...new Set(errors)] });
    await ctx.close();
    // 가로 안내는 폰에만 뜬다 (높이 500px 이하). 태블릿 가로는 그냥 쓴다.
    if (lang === 'ko' && isPhone(dev) && pw.devices[`${dev} landscape`]) report.push({ engine: engineName, device: dev, lang, screen: 'landscape', ...(await landscapeCheck(browser, pw.devices[`${dev} landscape`], url)) });
    return report;
  };
  // 기기·언어 조합을 넷씩 동시에 (2026-12-28). 조합마다 컨텍스트(저장소)가 따로라 서로 안 섞인다. 결과 순서는 그대로다.
  const jobs = ['ko', 'en'].flatMap((lang) => devices.map((dev) => [lang, dev]));
  const out = new Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => {
    while (next < jobs.length) { const i = next++; out[i] = await one(...jobs[i]); }
  }));
  await browser.close();
  return out.flat();
}

// 브라우저 안에서 돈다: 런을 만들고 화면을 바꾼 뒤 기계로 잡히는 문제를 모은다.
async function gotoAndInspect(screen) {
  const state = await import('/src/state.ts');
  const combat = await import('/src/combat/combat.ts');
  const i18n = await import('/src/i18n.ts');
  const lang0 = i18n.getLang();
  const release = await import('/src/release.ts');
  release.setReleaseOverride(null); localStorage.setItem('dod_all_classes', '1');
  document.querySelectorAll('body > .relic-list-overlay, body > .exit-confirm-overlay, body > .enemy-detail-overlay').forEach((e) => e.remove());
  // daily_new가 바꿔 둔 시계·출시 시각을 되돌린다
  if (window.__RealDate) { window.Date = window.__RealDate; delete window.__RealDate; }
  localStorage.removeItem('dod_launch_at');
  if (screen === 'combat_revive' || screen === 'shop_ad' || screen === 'title_rate') window.Capacitor = { isNativePlatform: () => true }; else delete window.Capacitor;
  const cls = screen.endsWith('_knight') ? 'knight' : screen.endsWith('_bard') ? 'bard' : null;
  if (cls) localStorage.setItem('dod_last_class', cls); else localStorage.removeItem('dod_last_class');
  state.startNewRun(1234, 0, cls ?? 'swordmaster');
  const run = state.getRun();
  const stand = (kind) => { const n = run.map.find((m) => m.kind === kind) ?? run.map[1]; n.kind = kind; run.currentNodeId = n.id; run.floor = n.y; };
  if (screen === 'combat') state.setCombat(combat.startCombat(run.player, ['jaw_worm', 'cultist'], 7));
  if (screen === 'combat_crowded' || screen.startsWith('combat_potion')) {
    run.player.potions = ['fire_potion', 'health_potion', 'block_potion'];
    const cs = combat.startCombat(run.player, ['cultist', 'jaw_worm', 'fungi_beast'], 7);
    const st = { vulnerable: 3, poison: 12, weak: 2, burn: 4, strength: 5, metallicize: 4, freeze: 1 };
    for (const e of cs.enemies) Object.assign(e.statuses, st);
    Object.assign(cs.player.statuses, { strength: 3, dexterity: 2, regen: 4, thorns: 3 });
    state.setCombat(cs);
  }
  if (screen === 'combat_knight') {
    const cs = combat.startCombat(run.player, ['cultist', 'jaw_worm', 'fungi_beast'], 7);
    cs.player.hand = ['k_counter_stance', 'k_crushing_shield', 'k_rally', 'k_lance_charge', 'k_vengeful_blow']
      .map((defId, i) => ({ uid: `kh${i}`, defId, upgraded: i % 2 }));
    cs.player.block = 24;
    Object.assign(cs.player.statuses, { bulwark: 50, radiant_shield: 30, counter_stance: 4, metallicize: 3, thorns: 3 });
    state.setCombat(cs);
  }
  if (screen === 'combat_bard') {
    const cs = combat.startCombat(run.player, ['cultist', 'jaw_worm', 'fungi_beast'], 7);
    cs.player.hand = ['r_grand_chorus', 'r_perfect_pitch', 'r_ovation', 'r_battle_hymn', 'r_ostinato']
      .map((defId, i) => ({ uid: `rh${i}`, defId, upgraded: i % 2 }));
    cs.flags.melody = 2;
    cs.flags.chords = 3;
    Object.assign(cs.player.statuses, { chord_damage: 5, chord_block: 7, rhythm: 2, melody_strike: 4, strength: 2 });
    state.setCombat(cs);
  }
  if (screen === 'combat_new_foes') {
    const cs = combat.startCombat(run.player, ['slime_lord', 'slime_spawn', 'slime_spawn'], 7);
    Object.assign(cs.enemies[0].statuses, { strength: 2, poison: 6 });
    state.setCombat(cs);
  }
  if (screen === 'combat_field' || screen === 'combat_field_totem') {
    const foes = screen === 'combat_field' ? ['cultist', 'jaw_worm', 'fungi_beast', 'powder_keg'] : ['jaw_worm', 'healing_totem'];
    run.companion = { id: screen === 'combat_field' ? 'shieldbearer' : 'herbalist', left: 4 };
    const cs = combat.startCombat(run.player, foes, 7);
    Object.assign(cs.enemies[0].statuses, { strength: 5, poison: 12, vulnerable: 3 });
    // 숙련된 카드(★과 설명 한 줄이 더 붙는다)
    cs.player.hand = ['final_flash', 'quick_draw', 'second_wind', 'bash', 'final_flash']
      .map((defId, i) => ({ uid: `fh${i}`, defId, upgraded: i % 2, plays: 99 }));
    state.setCombat(cs);
  }
  if (screen === 'combat_foundry' || screen === 'combat_archive' || screen === 'combat_deep') {
    // 지역 배경 + 새 적. 이름·예고가 긴 조합으로
    run.chapter = screen === 'combat_deep' ? 4 : 2;
    run.region = screen === 'combat_foundry' ? 'foundry' : screen === 'combat_archive' ? 'archive' : undefined;
    const foes = { combat_foundry: ['furnace_lord'], combat_archive: ['sealed_librarian', 'candle_scribe', 'ink_tendril'], combat_deep: ['nameless_king', 'inverted_pilgrim'] }[screen];
    const cs = combat.startCombat(run.player, foes, 7);
    Object.assign(cs.enemies[0].statuses, { strength: 5, vulnerable: 2 });
    state.setCombat(cs);
  }
  if (screen === 'map_region') { state.startNextChapter('archive'); }
  if (screen === 'event_forge' || screen === 'event_well') {
    const rules = await import('/src/run/rules.ts');
    const want = screen === 'event_forge' ? 'cooling_forge' : 'starlight_well';
    stand('event');
    run.seasonGift = { at: '', event: '' };
    run.chapter = screen === 'event_forge' ? 2 : 4; run.region = screen === 'event_forge' ? 'foundry' : undefined;
    for (let f = 1; f < 400 && rules.eventFor(run).id !== want; f++) run.floor = f;
  }
  if (screen === 'combat_boss_new') {
    // 시계탑 파수꾼: 톱니가 걸린 종소리(가장 긴 예고)·힘, 손패는 설명이 긴 11주차 카드
    const cs = combat.startCombat(run.player, ['clockwork_warden'], 7);
    const w = cs.enemies[0];
    w.intent = { kind: 'attack', damage: 11, hits: 1, label: '종소리 11 (걸림)' };
    delete w.statuses.clock_gears; // 걸리면 남은 장수 대신 걸림 표시만
    Object.assign(w.statuses, { strength: 10, gears_jammed: 1 });
    cs.player.hand = ['final_flash', 'v_blood_verdict', 'n_drone_squadron', 'g_covering_fire', 'k_immovable']
      .map((defId, i) => ({ uid: `bh${i}`, defId, upgraded: i % 2 }));
    state.setCombat(cs);
  }
  if (screen === 'daily_new') {
    // 12주차 오늘의 도전 규칙 중 영어가 가장 긴 강철 군단이 걸리는 날로 시계를 옮긴다 (출시 시각은 127.0.0.1에서만 읽힌다)
    const daily = await import('/src/daily.ts');
    localStorage.setItem('dod_launch_at', '2026-01-01T00:00:00Z');
    let day = Date.UTC(2027, 0, 1);
    for (let i = 0; i < 90 && daily.getDailySetup(new Date(day).toISOString().slice(0, 10)).constraint.id !== 'iron_legion'; i++) day += 86_400_000;
    const Real = Date; const fixed = day + 12 * 3_600_000;
    window.__RealDate = Real;
    window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } };
  }
  if (['reward', 'shop', 'rest', 'event'].includes(screen)) stand(screen);
  if (screen === 'event_new') {
    // 이벤트는 층으로 정해진다 — 퇴역 병사가 나오는 층을 찾아 선다
    const rules = await import('/src/run/rules.ts');
    stand('event');
    run.seasonGift = { at: '', event: '' }; // 겨울 축제의 선물 상자 말고
    for (let f = 1; f < 400 && rules.eventFor(run).id !== 'old_veteran'; f++) run.floor = f;
    run.player.gold = 99;
  }
  if (screen === 'map_companion') { run.companion = { id: 'herbalist', left: 4 }; localStorage.setItem('dod_map_guide_done', '1'); }
  if (screen === 'shop_companion' || screen === 'event_camp') {
    // 용병 칸·야영지는 층으로 정해진다 — 나오는 층을 찾아 선다. 못 찾으면 빈 화면을 통과로 치지 않게 던진다
    run.seasonGift = { at: '', event: '' }; // 겨울 축제 기간엔 런의 첫 이벤트가 늘 선물 상자라 이미 받은 것으로
    const rules = await import('/src/run/rules.ts');
    const shop = screen === 'shop_companion';
    stand(shop ? 'shop' : 'event');
    run.player.gold = 999;
    const hit = () => (shop ? rules.buildShopItems(run).some((i) => i.kind === 'companion') : rules.eventFor(run).id === 'mercenary_camp');
    // 상점은 시드·칸이 같으면 앞 장면('shop')의 물건을 그대로 쓴다(shop-ui.ts shopKey) — 상점은 시드를 바꿔 찾는다
    let f = 1; for (; f < 400; f++) { if (shop) run.seed = 5000 + f; else run.floor = f; if (hit()) break; }
    if (f >= 400) throw new Error(`${screen}: 용병이 나오는 층을 못 찾았다`);
  }
  // 별점 부탁 — 정식 출시 뒤로 시계를 돌리고 한 번 깬 것으로 (아래 daily_new처럼 다음 장면에서 되돌린다)
  if (screen === 'title_rate') {
    const RD = Date; window.__RealDate = RD; const at = RD.parse('2027-01-02T12:00:00+09:00');
    window.Date = class extends RD { constructor(...a) { super(...(a.length ? a : [at])); } static now() { return at; } };
    const st = JSON.parse(localStorage.getItem('dod_stats') ?? 'null') ?? { version: 1, perCharacter: {} }; window.__stats = localStorage.getItem('dod_stats');
    localStorage.setItem('dod_stats', JSON.stringify({ ...st, totalWins: 1, totalRuns: 3, totalLosses: 2 })); localStorage.removeItem('dod_rate_asked');
  } else if (screen === 'lose_tip' || screen === 'title_first') { // 아직 못 깬 사람 — 조언 한 줄·다음 목표·첫 모험 과제
    if (window.__stats === undefined) window.__stats = localStorage.getItem('dod_stats');
    localStorage.setItem('dod_first_quests', '["fight","upgrade","potion"]'); localStorage.removeItem('dod_stats'); localStorage.removeItem('dod_all_classes'); release.setReleaseOverride(5);
    stand('boss'); run.combatEnemyDefIds = ['jaw_worm'];
  } else if (window.__stats !== undefined) { if (window.__stats === null) localStorage.removeItem('dod_stats'); else localStorage.setItem('dod_stats', window.__stats); delete window.__stats; }
  // 패배: 이름이 긴 적 여럿과 물체, 가장 긴 버튼 글자(A10)
  if (screen === 'lose_foe') run.combatEnemyDefIds = ['abyss_lord'];
  if (screen === 'lose') { run.ascension = 10; run.combatEnemyDefIds = ['sentinel', 'sentinel', 'fungi_beast', 'powder_keg']; }
  if (screen === 'shop_ad') { stand('shop'); run.seed = 7777; run.player.gold = 60; }
  if (screen === 'combat_revive') {
    stand('combat');
    run.combatEnemyDefIds = ['jaw_worm'];
    const cs = combat.startCombat(run.player, ['jaw_worm'], 7);
    cs.phase = 'lost'; run.player.hp = 0;
    state.setCombat(cs);
  }
  if (screen === 'reward_knight' || screen === 'reward_bard') stand('reward');
  if (screen === 'reward_selected') stand('reward');
  if (screen === 'map_relics') {
    // 시너지 둘이 켜지고 하나는 짝을 기다리는 유물 여덟 개 — 목록이 화면보다 길다
    run.player.relics = ['burning_blood', 'meat_on_the_bone', 'storm_banner', 'storm_core', 'vajra', 'anchor', 'hourglass', 'bag_of_marbles'];
    localStorage.setItem('dod_map_guide_done', '1');
  }
  if (screen.startsWith('endless')) run.endless = { wave: 12, score: 0 };
  if (screen.startsWith('tower') || screen === 'leaderboard_tower' || screen === 'win_save_full') {
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, perCharacter: { gunner: { bestAscension: 3 } } }));
  }
  if (screen.startsWith('tower') || screen === 'win_save_full') {
    const tower = await import('/src/tower.ts');
    for (const [i, c] of ['thief', 'blood_mage', 'gambler'].entries()) {
      state.startNewRun(10 + i, 3, c); const r = state.getRun(); r.chapter = 3; r.winRecorded = true; tower.saveRunDeck(r, i);
    }
    if (screen.startsWith('tower_result')) {
      localStorage.removeItem('dod_tower_best');
      const d = tower.loadSavedDecks()[0]; d.grown = []; d.best = 0;
      state.startTowerRun(d, 5, 3); state.getRun().endless.wave = 15;
    }
    if (screen === 'tower_plan') localStorage.setItem('dod_tower_best', '11');
    if (screen === 'tower_floor') { state.startTowerRun(tower.loadSavedDecks()[1], 6, 3); state.getRun().endless.wave = 8; }
    if (screen === 'tower_floor_boss') { state.startTowerRun(tower.loadSavedDecks()[2], 12, 3); state.getRun().endless.wave = 14; }
    if (screen === 'win_save_full') { state.startNewRun(20, 3, 'priest'); state.getRun().chapter = 3; }
  }
  // 이 함수는 브라우저 안에서 돌아서 바깥 상수를 못 본다 — 화면 이름 바꾸기는 여기 둔다
  // 도전 링크로 들어온 캐릭터 선택 — 안드로이드에서는 플레이 스토어 버튼이 붙는다 (store-link.ts)
  if (screen === 'character_select_link') sessionStorage.setItem('dod_pending_challenge', '{"seed":1,"asc":0}');
  else sessionStorage.removeItem('dod_pending_challenge');
  const REAL_SCREEN = { character_select_link: 'character_select', character_select_alt: 'character_select', chapter_clear_fork: 'chapter_clear', map_region: 'map', combat_foundry: 'combat', combat_archive: 'combat', combat_deep: 'combat', event_forge: 'event', event_well: 'event', lose_tip: 'lose', lose_foe: 'lose', title_first: 'title', title_rate: 'title', combat_revive: 'combat', shop_ad: 'shop', combat_field: 'combat', combat_field_totem: 'combat', map_companion: 'map', shop_companion: 'shop', event_camp: 'event', event_new: 'event', combat_new_foes: 'combat', combat_boss_new: 'combat', daily_new: 'daily', character_select_knight: 'character_select', combat_knight: 'combat', reward_knight: 'reward', character_select_bard: 'character_select', combat_bard: 'combat', reward_bard: 'reward', account_nick: 'account', account_guest: 'account', win_save_full: 'win', combat_crowded: 'combat', combat_potion: 'combat', combat_potion_self: 'combat', reward_selected: 'reward', map_relics: 'map', feedback: 'title', feedback_done: 'title', exit_confirm: 'title', codex_scrolled: 'codex', tower_result: 'endless_result', tower_result_cards: 'endless_result', leaderboard_tower: 'leaderboard', daily_rank: 'daily', leaderboard_daily: 'leaderboard', lose_daily: 'lose', account_newcomers: 'account', tower_plan: 'tower', tower_floor: 'endless_wave_clear', tower_floor_boss: 'endless_wave_clear' };
  if (window.__fetch) { window.fetch = window.__fetch; delete window.__fetch; }
  if (['daily_rank', 'leaderboard_daily', 'lose_daily', 'account_newcomers'].includes(screen)) {
    window.__fetch = window.fetch;
    const reach = [['true_won', 4, 3], ['won', 3, 15], ['won', 3, 15], ['lost', 3, 12]];
    const entries = Array.from({ length: 24 }, (_, i) => { const [outcome, chapter, floor] = reach[i] ?? ['lost', 2, 14 - Math.floor(i / 2)];
      return { nickname: i === 17 ? 'Hero_12345' : i % 2 ? (lang0 === 'ko' ? `가나다라마바사아자차카${i % 10}` : `lllliiiijjj${i % 10}`) : `WWWWWW${i}`, title: i % 3 ? '' : lang0 === 'ko' ? '끝은 하나가 아니더라' : 'More Than One Ending', outcome, chapter, floor, hp: 88 - i, score: 100 - i }; });
    const days = [{ date: new Date().toISOString().slice(0, 10), web: [120, 96, 80, 71, 52, 31, 24, 9, 18], app: [340, 301, 288, 260, 199, 140, 88, 21, 77] }];
    window.fetch = (u, i) => (String(u).startsWith('/api/') ? Promise.resolve(new Response(JSON.stringify({ entries, days }))) : window.__fetch(u, i));
    localStorage.setItem('dod_account', JSON.stringify(screen === 'account_newcomers' ? { uid: 'WsThF2tS1dfjv6LLMl7L5veKfmE3', kind: 'google.com', nickname: 'Admin' } : { uid: 'g', kind: 'anonymous', nickname: 'Hero_12345' }));
    if (screen === 'lose_daily') {
      const daily = await import('/src/daily.ts');
      const date = daily.todayDateString();
      const setup = daily.getDailySetup(date);
      state.startNewRun(setup.seed, 0, setup.character, { daily: { date, constraint: setup.constraint } });
      daily.setDailyResult({ date, characterClass: setup.character, constraintId: setup.constraint.id, outcome: 'lost', chapter: 2, floor: 7, hp: 0, timestamp: Date.now() });
    }
  }
  if (screen.startsWith('account') && screen !== 'account_newcomers') {
    if (screen === 'account') localStorage.removeItem('dod_account');
    else localStorage.setItem('dod_account', JSON.stringify({ uid: 'g', kind: 'anonymous', nickname: screen === 'account_guest' ? 'Hero_12345' : null }));
  }
  state.setScreen(REAL_SCREEN[screen] ?? screen);
  await new Promise((r) => setTimeout(r, 900));
  if (screen === 'account') { [...document.querySelectorAll('.account-btn')].find((b) => /이메일|Email/.test(b.textContent))?.click(); await new Promise((r) => setTimeout(r, 300)); }
  if (screen === 'account_newcomers') { [...document.querySelectorAll('.account-btn')].find((b) => /처음 온 사람|Newcomers/.test(b.textContent))?.click(); await new Promise((r) => setTimeout(r, 600)); document.querySelector('.admin-funnel')?.scrollIntoView({ block: 'center' }); }
  if (screen === 'leaderboard_daily') { document.querySelectorAll('.lb-tab')[2]?.click(); await new Promise((r) => setTimeout(r, 500)); }
  if (screen === 'daily_rank') document.querySelector('.daily-rank')?.scrollIntoView({ block: 'start' });
  if (screen === 'title_first') { const q = document.querySelector('.quest-panel'); q.open = true; q.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); }
  if (screen === 'win_save_full') { document.querySelector('.deck-save-btn')?.click(); await new Promise((r) => setTimeout(r, 300)); }
  // 목록은 안쪽 스크롤 아래에 있어 전체 페이지 사진에 안 잡힌다 — 펼친 목록으로 스크롤
  if (screen === 'tower_plan') { const dl = document.querySelector('.tower-plan'); if (dl) { dl.open = true; dl.scrollIntoView({ block: 'start' }); } await new Promise((r) => setTimeout(r, 300)); }
  if (screen === 'tower_result_cards') { document.querySelectorAll('.growth-option')[1]?.click(); await new Promise((r) => setTimeout(r, 300)); }
  const tap = async (sel, i = 0) => { document.querySelectorAll(sel)[i]?.click(); await new Promise((r) => setTimeout(r, 300)); };
  if (screen === 'reward_selected') await tap('.reward-cards .card');
  if (screen === 'character_select_alt') await tap('.cs-start-pick', 1);
  if (screen === 'chapter_clear_fork') { await tap('.boss-relic-choice'); await tap('.region-pick', 1); document.querySelector('.region-fork')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 200)); }
  if (screen === 'combat_potion') await tap('.potion-slot.filled', 0); // 화염 물약 — 적에게
  if (screen === 'combat_potion_self') await tap('.potion-slot.filled', 1); // 체력 물약 — 나에게
  if (screen === 'map_relics') await tap('.relic-summary-btn');
  if (screen === 'lose_foe') await tap('.lose-foe');
  if (screen.startsWith('feedback')) {
    (await import('/src/ui/feedback.ts')).openFeedback();
    const ta = document.querySelector('.feedback-text');
    if (ta) ta.value = lang0 === 'en' ? 'Cards stop working at the act 3 boss after I drink a potion' : '3챕터 보스에서 물약을 마신 뒤 카드가 안 나가요';
    // 자동 점검(navigator.webdriver)에서는 보내지 않고 감사 창만 뜬다
    if (screen === 'feedback_done') await tap('.feedback-send');
    await new Promise((r) => setTimeout(r, 300));
  }
  if (screen === 'exit_confirm') { (await import('/src/ui/back-nav.ts')).handleBack(); await new Promise((r) => setTimeout(r, 200)); }
  if (screen === 'codex_scrolled') { const c = document.querySelector('.codex-screen'); if (c) c.scrollTop = 1500; await new Promise((r) => setTimeout(r, 300)); }
  if (screen === 'leaderboard_tower') { document.querySelectorAll('.lb-tab')[1]?.click(); await new Promise((r) => setTimeout(r, 300)); }
  if (!document.getElementById('no-toast')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'no-toast', textContent: '.achievement-toast { display: none !important }' })); // 하나씩 차례로 뜨므로 지워도 다음 것이 나온다
  document.querySelectorAll('.tutorial-overlay, .mini-tutorial, .achievement-toast, .synergy-toast').forEach((e) => e.remove());
  // 들어오는 애니메이션(손패 card-draw-in 등)은 끝난 자리로 넘긴다. 화면 없이 도는 WebKit은 그리지 않는 동안
  // 애니메이션이 2초 넘게 멈춰 있기도 해서, 아직 올라오는 중인 카드를 "화면 아래로 밀림"으로 잡았다 (2026-12-01).
  for (const a of document.getAnimations()) {
    if (Number.isFinite(a.effect?.getComputedTiming?.().endTime)) try { a.finish(); } catch { /* 무한 반복은 건너뛴다 */ }
  }
  await new Promise((r) => requestAnimationFrame(() => r()));

  const lang = i18n.getLang();
  const vw = window.innerWidth, vh = window.innerHeight;
  const issues = [];
  const add = (x) => issues.push(x);
  const label = (el) => { const cls = String(el.className?.baseVal ?? el.className ?? '').trim().split(/\s+/).slice(0, 2).join('.'); return `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''} "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)}"`; };
  const visible = (el) => { const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05; };
  const inScrollerX = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const st = getComputedStyle(p); if (/(auto|scroll)/.test(st.overflowX) && p.scrollWidth > p.clientWidth) return true; } return false; };
  if (document.documentElement.scrollWidth > vw + 1) add(`옆으로 스크롤: ${document.documentElement.scrollWidth}px > ${vw}px`);

  for (const el of document.querySelectorAll('#app *, body > .relic-list-overlay *, body > .exit-confirm-overlay *, body > .enemy-detail-overlay *')) {
    // 계절 장식 눈송이(season-ui.ts)는 화면 위아래로 흩어져 떨어지는 장식이라 화면 밖이 정상이다 (2026-12-28 폴드 커버에서 40건)
    if (el.closest('svg') || el.classList.contains('season-flake')) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || !visible(el)) continue;
    const cs = getComputedStyle(el);
    const ownText = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    if (!el.children.length && cs.position !== 'fixed' && (r.right > vw + 2 || r.left < -2) && !inScrollerX(el)) add(`화면 밖: ${label(el)}`);
    if (ownText && !el.classList.contains('card-type') && /(hidden|clip)/.test(cs.overflow + cs.overflowX) && el.scrollWidth > el.clientWidth + 2) add(`글자 잘림: ${label(el)}`);
    if (lang === 'en' && /[가-힣]/.test(ownText) && !['한국어', '🌐 한국어'].includes(ownText.trim())) add(`영어 화면에 한글: ${label(el)}`);
  }
  for (const card of document.querySelectorAll('#app .card')) {
    const cr = card.getBoundingClientRect(); if (!cr.width) continue;
    for (const part of card.querySelectorAll('.card-desc, .card-name')) {
      const pr = part.getBoundingClientRect();
      if (pr.bottom > cr.bottom + 1 || pr.right > cr.right + 1) add(`카드 밖으로 넘침: ${label(card.querySelector('.card-name') ?? card)}`);
    }
    // 맨 아래 종류 글자("ATTACK")·합계 데미지 — 안 보고 있어서 작은 폰 영어 카드 134장에서 밖으로 나간 걸 몰랐다 (2026-12-31).
    // 손패는 기울어 있어 화면 좌표 대신 카드 안 자리(offsetTop)로 본다. 자리가 없어 접힌 종류 글자(높이 0 가까이)는 괜찮다.
    for (const part of card.querySelectorAll('.card-type, .card-dmg')) {
      if (part.offsetParent === card && part.offsetHeight && part.offsetTop + part.offsetHeight > card.clientHeight + 1) add(`카드 밖으로 넘침(아래 글자): ${label(card.querySelector('.card-name') ?? card)}`);
    }
  }
  // 누를 것의 가운데를 다른 요소가 덮고 있나. 옆으로 넘기는 손패가 카드 더미 밑으로 들어가는 건 정상.
  const tappable = '#app button, #app .hand-cards .card, #app [data-enemy-uid], #app .map-node.accessible, #app .potion-slot, #app .event-choices > *, #app .reward-cards .card, #app .shop-item, .relic-list-overlay button, .exit-confirm-overlay button, .enemy-detail-overlay button';
  for (const el of document.querySelectorAll(tappable)) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || !visible(el) || el.disabled) continue;
    const cx = r.left + r.width / 2, cy = r.top + Math.min(r.height / 2, 20);
    if (cx < 0 || cx > vw || cy < 0 || cy > vh) continue;
    const hit = document.elementFromPoint(cx, cy);
    if (!hit || hit === el || el.contains(hit) || hit.contains(el)) continue;
    if (el.closest('.hand-cards') && hit.closest('.deck-pile')) continue;
    // 모달이 덮는 건 정상: 유물 목록 팝업은 지도 전체를, 물약 창은 물약을 쓰거나 취소할 때까지 손패를 덮는다
    if (hit.closest('.relic-list-overlay') && !el.closest('.relic-list-overlay')) continue;
    if (hit.closest('.enemy-detail-overlay') && !el.closest('.enemy-detail-overlay')) continue;
    if (hit.closest('.exit-confirm-overlay') && !el.closest('.exit-confirm-overlay')) continue;
    if (hit.closest('.potion-panel') && el.closest('.hand-cards')) continue;
    if (hit.closest('.action-bar') && !el.closest('.action-bar')) continue; // 아래에 붙은 버튼 줄 밑으로 스크롤되는 내용
    add(`가림: ${label(el)} ← ${label(hit)}`);
  }
  // 아래에 붙은 버튼 줄은 스크롤하지 않아도 통째로 보여야 한다 (dom.ts actionBar)
  for (const el of document.querySelectorAll('.action-bar > *')) {
    const r = el.getBoundingClientRect();
    if (r.width && (r.bottom > vh + 1 || r.top < 0 || r.left < 0 || r.right > vw + 1)) add(`버튼 줄이 화면 밖: ${label(el)}`);
  }
  // 스크롤도 안 되는데 아래로 밀린 버튼·카드 — 손이 닿지 않는다.
  const scrollsY = document.documentElement.scrollHeight > vh + 2 || [...document.querySelectorAll('#app *, body > .relic-list-overlay *')].some((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2);
  if (!scrollsY) for (const el of document.querySelectorAll('#app button, #app .hand-cards .card')) {
    const r = el.getBoundingClientRect();
    if (r.height && visible(el) && r.bottom - r.height * 0.15 > vh + 1) add(`화면 아래로 밀림: ${label(el)}`);
  }
  // 설명 상자: 설명이 있는 요소를 하나씩 눌러(touchstart) 떠 있는 상자가 화면 안인지 본다.
  const touch = (target) => { const ev = new Event('touchstart', { bubbles: true }); const tl = [{ clientX: 1, clientY: 1, target, identifier: 1 }]; Object.defineProperty(ev, 'touches', { value: tl }); Object.defineProperty(ev, 'changedTouches', { value: tl }); target.dispatchEvent(ev); };
  const hosts = [...document.querySelectorAll('#app [data-tooltip]')].filter((h) => { const r = h.getBoundingClientRect(); return r.width && visible(h) && r.bottom > 0 && r.top < vh && h.getAttribute('data-tooltip') && !h.closest('.hand-cards'); });
  for (const host of hosts.slice(0, 40)) {
    touch(host);
    const tip = document.querySelector('.float-tip');
    if (tip && getComputedStyle(tip).display !== 'none') {
      const r = tip.getBoundingClientRect();
      if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) add(`설명 상자가 화면 밖: ${label(host)}`);
      if (tip.scrollWidth > tip.clientWidth + 2) add(`설명 글자가 상자 밖: ${label(host)}`);
    }
    touch(host); // 다시 눌러 닫는다
  }
  return { issues: [...new Set(issues)] };
}

// 가로로 든 폰: 전투가 안 되므로 "세로로 돌려 주세요"가 덮어야 한다 (router.ts placeRotateHint).
async function landscapeCheck(browser, device, url) {
  const ctx = await browser.newContext({ ...device });
  const page = await ctx.newPage();
  await page.addInitScript(() => { localStorage.setItem('dod_rebrand_seen', '1'); localStorage.setItem('dod_account_seen', '1'); localStorage.setItem('dod_pwa_dismiss', String(Date.now())); });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const shown = await page.evaluate(() => { const h = document.querySelector('.rotate-hint'); return !!h && getComputedStyle(h).display !== 'none'; });
  await ctx.close();
  return { issues: shown ? [] : ['가로로 든 폰인데 "세로로 돌려 주세요" 안내가 안 뜬다'] };
}

// 손가락으로 공격 카드를 누르고 적을 눌러 본다.
async function touchPlay(page) {
  const read = () => page.evaluate(async () => (await import('/src/state.ts')).getCombat().player.energy);
  const before = await read();
  const card = page.locator('.hand-cards .card.attack').first();
  if (!(await card.count())) return 'skip: 손에 공격 카드 없음';
  const vh = page.viewportSize().height;
  const cb = await card.boundingBox();
  await page.touchscreen.tap(cb.x + cb.width / 2, Math.min(cb.y + cb.height / 2, vh - 5));
  await page.waitForTimeout(400);
  const eb = await page.locator('[data-enemy-uid]').first().boundingBox();
  await page.touchscreen.tap(eb.x + eb.width / 2, eb.y + eb.height / 2);
  await page.waitForTimeout(900);
  const after = await read();
  return after < before ? `ok (에너지 ${before}→${after})` : `FAIL: 카드가 안 나감 (카드 ${Math.round(cb.y)}~${Math.round(cb.y + cb.height)}, 화면 ${vh})`;
}

// ── 오케스트레이터 ────────────────────────────────────────────────────────────
async function canLaunch(engineName) {
  try { const pw = await import('@playwright/test'); const b = await pw[engineName].launch(); await b.close(); return true; } catch { return false; }
}

function containerTool() {
  for (const t of ['podman', 'docker']) if (spawnSync(t, ['--version']).status === 0) return t;
  return null;
}

function runInContainer(tool, devices) {
  const lock = JSON.parse(readFileSync(resolve(ROOT, 'package-lock.json'), 'utf8'));
  const version = lock.packages['node_modules/@playwright/test'].version;
  const image = `mcr.microsoft.com/playwright:v${version}-noble`;
  const args = ['run', '--rm', '--network', 'host', ...(tool === 'podman' ? ['--userns', 'keep-id'] : ['-u', `${process.getuid()}:${process.getgid()}`]),
    '-e', 'HOME=/tmp', ...(screensToRun() === SCREENS ? [] : ['-e', `PHONE_ONLY=${screensToRun().join(',')}`]), '-v', `${ROOT}:${ROOT}`, '-w', ROOT, image,
    'node', 'tools/phone-check.mjs', '--worker', 'webkit', URL, ...devices];
  console.log(`WebKit을 여기서 못 띄워서 ${tool} 컨테이너(${image})에서 돌린다...`);
  const r = spawnSync(tool, args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', maxBuffer: 64 << 20 });
  if (!process.argv.includes('--keep-image')) {
    spawnSync(tool, ['rmi', image], { stdio: 'ignore' });
    console.log(`이미지를 지웠다 (${image}, 약 2.9GB). 계속 두려면 --keep-image.`);
  }
  if (r.status !== 0) throw new Error(`컨테이너 실행 실패 (exit ${r.status})`);
  return JSON.parse(r.stdout.slice(r.stdout.indexOf('[')));
}

async function contactSheets(report) {
  const pw = await import('@playwright/test');
  const b = await pw.chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 900 } });
  const combos = [...new Set(report.filter((r) => r.screen).map((r) => `${r.lang}|${r.device}`))];
  for (const combo of combos) {
    const [lang, dev] = combo.split('|');
    for (let i = 0; i < screensToRun().length; i += 7) {
      const chunk = screensToRun().slice(i, i + 7);
      const html = `<body style="margin:0;background:#fff;display:flex;gap:8px;font:12px sans-serif">${chunk.map((s) =>
        `<div style="width:220px"><div>${s}</div><div style="width:220px;height:452px;overflow:hidden;border:1px solid #888"><img src="${lang}-${slug(dev)}-${s}.png" style="width:220px"></div></div>`).join('')}</body>`;
      writeFileSync(`${OUT}/sheet.html`, html);
      await p.goto(`file://${OUT}/sheet.html`);
      await p.waitForTimeout(400);
      await p.screenshot({ path: `${OUT}/sheet-${lang}-${slug(dev)}-${i / 7}.png`, clip: { x: 0, y: 0, width: chunk.length * 228, height: 475 } });
    }
  }
  await b.close();
}

/** 7일 넘은 점검 결과를 지운다. 화면이 없어졌거나 기기를 바꾸면 옛 파일이 남기 때문이다. */
function pruneOld(days = 7) {
  const cutoff = Date.now() - days * 86_400_000;
  let n = 0;
  for (const f of readdirSync(OUT)) {
    const path = resolve(OUT, f);
    if (statSync(path).mtimeMs < cutoff) { rmSync(path, { recursive: true, force: true }); n++; }
  }
  if (n) console.log(`${days}일 넘은 결과 ${n}개를 지웠다.`);
}

async function main() {
  const which = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!which.length) which.push('android', 'iphone', 'fold');
  mkdirSync(OUT, { recursive: true });
  pruneOld();
  const vite = spawn(resolve(ROOT, 'node_modules/.bin/vite'), ['--port', String(PORT), '--host', '127.0.0.1', '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await new Promise((ok, fail) => {
      const t = setTimeout(() => fail(new Error('dev 서버가 안 뜬다')), 30_000);
      vite.stdout.on('data', (d) => { if (String(d).includes('ready')) { clearTimeout(t); ok(); } });
      vite.on('exit', (c) => fail(new Error(`dev 서버 종료 (exit ${c})`)));
    });
    let report = [];
    // 엔진이 같은 묶음은 합친다 — iphone·ipad를 따로 돌리면 컨테이너 이미지(2.9GB)를 두 번 받았다
    const groups = new Map();
    for (const k of which) groups.set(DEVICES[k].engine, [...(groups.get(DEVICES[k].engine) ?? []), k]);
    for (const [engine, kinds] of groups) {
      const kind = kinds.join('·');
      const devices = kinds.flatMap((k) => DEVICES[k].devices);
      if (await canLaunch(engine)) { report = report.concat(await worker(engine, devices, URL)); continue; }
      const tool = engine === 'webkit' ? containerTool() : null;
      if (!tool) { console.log(`${kind}: ${engine}을 못 띄운다 — npx playwright install ${engine} (webkit은 podman/docker도 된다)`); continue; }
      report = report.concat(runInContainer(tool, devices));
    }
    writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
    await contactSheets(report);

    let problems = 0;
    for (const r of report) {
      const where = `${r.device} ${r.lang}${r.screen ? ` ${r.screen}` : ''}`;
      if (r.pageErrors) { problems++; console.log(`${where}: 페이지 오류 ${r.pageErrors.join(' | ')}`); }
      if (r.error) { problems++; console.log(`${where}: ${r.error}`); }
      if (r.issues?.length) { problems += r.issues.length; console.log(`${where}:\n  ${r.issues.join('\n  ')}`); }
      if (r.touch) console.log(`${where}: 터치 플레이 ${r.touch}`);
      if (r.touch?.startsWith('FAIL')) problems++;
    }
    console.log(`\n${report.filter((r) => r.screen).length}장 · 기계로 잡힌 문제 ${problems}건 · 결과 ${OUT}`);
    console.log('겹침·가림은 sheet-*.png를 눈으로 봐야 한다.');
    process.exitCode = problems ? 1 : 0;
  } finally {
    vite.kill();
  }
}

if (process.argv[2] === '--worker') {
  const [, , , engine, url, ...devices] = process.argv;
  mkdirSync(OUT, { recursive: true });
  worker(engine, devices, url).then((r) => process.stdout.write(JSON.stringify(r)), (e) => { console.error(e); process.exit(1); });
} else {
  main().catch((e) => { console.error(e); process.exit(1); });
}
