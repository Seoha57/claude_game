// 처음 온 사람 점검 (2026-12-28) — 아무것도 없는 폰에서 처음 켠 사람처럼 계정 화면부터 첫 패배, 둘째 판까지 눌러 본다.
//
//   npm run check:newcomer              # 출시 날(2026-12-31 0시 5분) 기준, 앱 한국어·앱 영어·웹 한국어 셋을 동시에 (3분까지)
//   npm run check:newcomer -- --at 2027-01-07T00:05:00+09:00
//
// check:playthrough와 다른 점: 안내(튜토리얼)를 끄지 않고, 직업·콘텐츠를 열어 두지 않고, HP를 올리지 않는다 — 그래서 실제로 진다.
// 탭은 화면에서 맨 위에 있는 것만 통한다(force 없음). 다른 것에 가려 두 번 연달아 못 누르면 문제로 적는다.
// 앱 셋은 window.Capacitor와 src/ads.ts를 가짜로 바꿔 끼운다: 첫 광고는 끝까지 보고, 그 뒤로는 광고가 없다.
// 처음 보는 화면·안내마다 .newcomer/에 찍는다 — 눈으로 넘겨 볼 것. 계정은 "나중에"만 누른다(운영 Firebase에 계정을 만들지 않게).
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, '.newcomer');
const PORT = 5186;
const URL = `http://127.0.0.1:${PORT}/`;
const args = process.argv.slice(2);
const AT = args.includes('--at') ? args[args.indexOf('--at') + 1] : '2026-12-31T00:05:00+09:00';
const LIMIT_MS = 170_000;
const FAKE_ADS = `let left = 1; let none = false;
export const ADS_TESTING = true;
export const adsAvailable = () => !none; export const warmAds = () => {}; export const initAds = async () => true;
export const showRewarded = () => new Promise((r) => setTimeout(() => { const ok = left-- > 0; if (left <= 0) none = true; r(ok); }, 800));`;
const PERSONAS = [
  { id: 'app-ko', lang: 'ko', app: true, size: [375, 667] },
  { id: 'app-en', lang: 'en', app: true, size: [360, 740] },
  { id: 'web-ko', lang: 'ko', app: false, size: [390, 844] },
];

async function play(browser, p) {
  const ctx = await browser.newContext({ viewport: { width: p.size[0], height: p.size[1] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: p.lang === 'ko' ? 'ko-KR' : 'en-US', timezoneId: 'Asia/Seoul',
    userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
  // 로그인 서버에는 닿지 않게 한다
  await ctx.route(/googleapis\.com|firebaseapp\.com|firebaseio\.com/, (r) => r.abort());
  if (p.app) await ctx.route('**/src/ads.ts*', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE_ADS }));
  // androidBridge까지 있어야 앱이다 — 없으면 @capacitor/core가 불려 오는 순간 isNativePlatform을 '웹'으로 바꿔 버린다 (2026-12-31)
  if (p.app) await ctx.addInitScript(() => { window.androidBridge = { postMessage() {} }; window.Capacitor = { isNativePlatform: () => true }; });
  const page = await ctx.newPage();
  const issues = [], path = [];
  // 앱인 척할 뿐 네이티브 쪽은 없다 — 플러그인이 없다는 오류만 빼고 적는다
  page.on('pageerror', (e) => { if (!/plugin is not implemented on android/.test(e.message)) issues.push(`페이지 오류: ${e.message.slice(0, 200)}`); });
  await page.clock.install({ time: Date.parse(AT) });
  await page.goto(URL);
  await page.waitForSelector('#app > *');
  await page.waitForTimeout(1200);

  const shots = new Set();
  const shoot = async (key) => {
    if (shots.has(key)) return;
    shots.add(key); path.push(key);
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${OUT}/${p.id}-${String(shots.size).padStart(2, '0')}-${key.replace(/[^\w가-힣-]/g, '_')}.png` });
    const bad = await page.evaluate((en) => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push('옆으로 스크롤된다');
      if (en) { const m = document.body.innerText.replace('🌐 한국어', '').match(/[가-힣][^\n]{0,30}/); if (m) out.push(`영어 화면에 한글: ${m[0]}`); }
      return out;
    }, p.lang === 'en');
    for (const b of bad) issues.push(`${key}: ${b}`);
  };
  let blocked = 0;
  const tap = async (sel, nth = 0) => {
    const all = page.locator(sel).filter({ visible: true });
    if ((await all.count()) <= nth) return false;
    try { await all.nth(nth).tap({ timeout: 1500 }); blocked = 0; return true; } catch (e) {
      const by = /<([^>]{0,80})[^\n]*intercepts pointer events/.exec(String(e))?.[1];
      // 잠깐 떠 있는 알림·화면 전환이면 다음 번에 눌린다. 연달아 막히면 문제
      if (by && ++blocked === 3) { issues.push(`${sel}을(를) 못 누른다 — <${by}>에 가림`); await page.screenshot({ path: `${OUT}/${p.id}-blocked-${issues.length}.png` }); }
      return false;
    }
  };
  const read = () => page.evaluate(async () => {
    const s = await import('/src/state.ts'); const r = s.getRunOrNull(), c = s.getCombatOrNull();
    const vis = (q) => [...document.querySelectorAll(q)].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
    const tip = vis('.tutorial-tooltip');
    return { screen: s.getScreen(), kind: r?.map.find((m) => m.id === r.currentNodeId)?.kind, cls: r?.characterClass, ch: r?.chapter, floor: r?.floor, hp: r?.player.hp, max: r?.player.maxHp,
      turn: c?.turn, phase: c?.phase, en: c?.player.energy, hand: c?.player.hand.length, foe: c?.enemies.reduce((a, e) => a + Math.max(0, e.hp), 0),
      tut: tip ? tip.querySelector('.tutorial-title').textContent : null, tutNext: !!vis('.tutorial-next'), splash: !!vis('.splash-overlay'), status: !!vis('.status-intro'), told: vis('.splash-next-boss-name')?.textContent, foeNames: [...document.querySelectorAll('.enemy-name')].map((e) => e.textContent.trim()), revive: !!vis('.revive-btn'), reviveMsg: !!vis('.revive-msg'),
      runs: JSON.parse(localStorage.getItem('dod_stats') ?? '{}').totalLosses ?? 0 };
  });
  const t0 = Date.now();
  let told = null, won2 = false;
  let same = 0, last = '', losses = 0, revived = 0, classesOpen = [], turns = 0;
  const N = p.lang === 'en' ? { later: 'Later', neu: 'New Game', home: 'Title Screen' } : { later: '나중에', neu: '새 게임 시작', home: '제목 화면으로' };
  while (Date.now() - t0 < LIMIT_MS) {
    const st = await read();
    const fp = JSON.stringify(st);
    same = fp === last ? same + 1 : 0; last = fp;
    if (same === 25) { issues.push(`멈춤: ${st.screen}${st.tut ? ` (안내 "${st.tut}")` : ''}`); await page.screenshot({ path: `${OUT}/${p.id}-stuck.png` }); break; }
    if (st.told) told = st.told;
    if (st.splash) { await shoot(`splash-ch${st.ch}`); await tap('.splash-overlay'); await page.waitForTimeout(400); continue; }
    if (st.tut) { await shoot(`안내-${st.tut}`); if (st.tutNext) { await tap('.tutorial-next'); await page.waitForTimeout(250); continue; } }
    if (st.status) await shoot('새상태이상');
    switch (st.screen) {
      case 'account': await shoot('account'); await tap(`button:has-text("${N.later}")`); break;
      case 'title':
        await shoot(`title-${losses}패`);
        // 스토어 버튼은 안드로이드 브라우저에서만 — 앱 안에서 보이면 안 된다 (store-link.ts)
        if (!!(await page.locator('.store-link-btn').count()) === p.app) issues.push(p.app ? '앱인데 스토어 버튼이 보인다' : '안드로이드 웹인데 스토어 버튼이 없다');
        if (losses >= 2) break;
        await tap(`button:has-text("${N.neu}")`); break;
      case 'character_select': {
        classesOpen[losses] = await page.locator('.cs-item:not(.cs-item--unreleased):not(.cs-item--locked)').evaluateAll((l) => l.map((e) => e.dataset.class));
        await shoot(`select-${losses}패`);
        // 둘째 판은 첫 판을 끝내고 새로 열린 직업으로
        const fresh = losses ? classesOpen[1].find((c) => !classesOpen[0]?.includes(c)) : null;
        // 첫 판은 추천 직업이 맨 앞에 골라져 있어야 한다 (class-unlocks.ts RECOMMENDED_CLASS)
        if (!losses) {
          const top = await page.locator('.cs-item').first().evaluate((e) => ({ cls: e.dataset.class, on: e.classList.contains('cs-item--active'), rec: !!e.querySelector('.cs-rec') }));
          if (!top.on || !top.rec) issues.push(`맨 앞 직업이 추천으로 골라져 있지 않다: ${JSON.stringify(top)}`);
        }
        if (fresh) { await tap(`.cs-item[data-class="${fresh}"]`); await page.waitForTimeout(400); await shoot(`select-new-${fresh}`); }
        await tap('.cs-start-btn'); break;
      }
      case 'neow_blessing': await shoot('neow'); await tap('.neow-card'); break;
      case 'map': {
        await shoot(st.floor ? 'map-다음' : 'map-처음');
        if (await tap('.map-node-sheet .mns-enter')) break;
        const n = await page.locator('.map-node.accessible').count();
        if (await tap('.map-node.accessible', Math.floor(Math.random() * n))) { await page.waitForTimeout(350); await shoot('map-칸설명'); await tap('.map-node-sheet .mns-enter'); }
        break;
      }
      case 'combat': {
        if (st.phase === 'lost') {
          if (!st.revive) break;
          await shoot(st.reviveMsg ? '부활-광고없음' : '부활-제안');
          await page.waitForTimeout(400);
          if (st.reviveMsg) await tap('.revive-skip'); else { revived++; await tap('.revive-btn'); await page.waitForTimeout(1300); }
          break;
        }
        if (st.phase === 'won') { await page.waitForTimeout(700); await shoot('승리'); await tap('.combat-top button'); break; }
        await shoot(`combat-${st.kind}`);
        // 챕터 시작 때 예고한 보스가 정말 나오는지
        if (st.kind === 'boss' && told && st.foeNames.length) { if (!st.foeNames.some((n) => n.includes(told))) issues.push(`예고한 보스는 ${told}, 나온 적은 ${st.foeNames}`); else if (!path.includes('보스=예고')) path.push('보스=예고'); told = null; }
        // 첫 판은 져야 다음(부활 제안·첫 패배·직업 해금)을 본다. 운 좋게 이겨 나가면 시간 안에 못 졌다(2026-12-29) —
        // 1챕터를 넘겼거나 100초가 지나면 카드를 내지 않고 턴만 넘긴다
        const giveUp = !losses && (st.ch >= 2 || Date.now() - t0 > 100_000);
        const hit = !giveUp && await tap('.hand-cards .card:not(.disabled):not(.no-energy)');
        await page.waitForTimeout(150);
        if (await page.locator('.hand-cards .card.selected').count()) await tap('[data-enemy-uid]:not(.dead)');
        await page.waitForTimeout(150);
        const af = await read();
        if (!hit || (af.hand === st.hand && af.en === st.en && af.foe === st.foe)) { turns++; await tap('.end-turn-btn'); await page.waitForTimeout(200); if ((await read()).turn === st.turn) await tap('.end-turn-btn'); }
        break;
      }
      case 'reward':
        if (losses && st.kind !== 'reward') won2 = true; // 둘째 판은 첫 전투를 이기는 데까지
        await shoot(`reward-${st.kind}`);
        if (await page.locator('.reward-cards .card.selected').count()) await tap('.reward-confirm');
        else if (!(await tap('.reward-cards .card:not(.disabled)'))) await tap('.reward-screen button:not(.ad-reroll-btn)');
        break;
      case 'shop': {
        await shoot('shop');
        const before = await page.locator('.reward-screen .card').count();
        if (before && same < 2) await tap('.reward-screen .card:not(.disabled)');
        await tap(p.lang === 'en' ? 'button:has-text("Leave Shop")' : 'button:has-text("상점 나가기")'); break;
      }
      case 'rest': await shoot('rest'); await tap(p.lang === 'en' ? 'button:has-text("Rest")' : 'button:has-text("휴식")') || await tap('#app button'); break;
      case 'event':
        await shoot('event');
        if (!(await tap(p.lang === 'en' ? 'button:has-text("Return to Map")' : 'button:has-text("지도로 돌아가기")'))) await tap('.event-choices > *:not(.disabled)');
        break;
      case 'chapter_clear': await shoot('chapter_clear'); await tap('.boss-relic-choice'); await tap('.region-pick'); await tap(p.lang === 'en' ? 'button:has-text("Start")' : 'button:has-text("시작")'); break;
      case 'lose': losses++; await page.waitForTimeout(600); await shoot(`lose-${losses}`);
        for (let i = 0; i < 6 && (await read()).screen === 'lose'; i++) { await tap(`button:has-text("${N.home}")`); await page.waitForTimeout(500); }
        break;
      default: await shoot(st.screen); await tap('#app button');
    }
    if ((losses >= 2 && st.screen === 'title') || won2) break;
    await page.waitForTimeout(180);
  }
  const fin = await read();
  await ctx.close();
  // 약속대로인지: 첫 판을 끝내면 직업이 하나 열리고, 앱은 부활을 제안하고, 웹은 하지 않는다
  if (classesOpen[0]?.length !== 3) issues.push(`처음 열린 직업이 셋이 아니다: ${classesOpen[0]}`);
  if (losses >= 1 && classesOpen[1] && classesOpen[1].length !== 4) issues.push(`첫 판 뒤 열린 직업이 넷이 아니다: ${classesOpen[1]}`);
  if (losses && p.app && !revived) issues.push('앱인데 부활 제안이 안 떴다');
  if (!p.app && revived) issues.push('웹인데 부활 제안이 떴다');
  if (!losses) issues.push(`시간 안에 첫 패배까지 못 갔다 (챕터 ${fin.ch} ${fin.floor}층)`);
  console.log(`${issues.length ? '✗' : '✓'} ${p.id} · ${losses}패 · 부활 ${revived} · 직업 ${classesOpen.map((c) => c?.length).join('→')} · 끝 ${fin.screen} 챕터 ${fin.ch} ${fin.floor}층 · ${Math.round((Date.now() - t0) / 1000)}초\n   ${path.join(' > ')}`);
  for (const i of issues) console.log(`   - ${i}`);
  return issues.length;
}

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith('.png')) unlinkSync(resolve(OUT, f));
const vite = spawn(resolve(ROOT, 'node_modules/.bin/vite'), ['--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
try {
  await new Promise((ok, no) => { vite.stdout.on('data', (d) => String(d).includes('ready') && ok()); vite.on('exit', () => no(new Error('dev 서버가 안 떴다'))); });
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  const r = await Promise.all(PERSONAS.map((p) => play(browser, p).catch((e) => { console.log(`✗ ${p.id} 중단: ${String(e).slice(0, 300)}`); return 1; })));
  await browser.close();
  console.log(`\n문제 ${r.reduce((a, b) => a + b, 0)}건 · 화면 ${OUT}`);
  process.exitCode = r.some(Boolean) ? 1 : 0;
} finally { vite.kill(); }
