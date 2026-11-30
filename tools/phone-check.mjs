// 휴대폰 화면 전체 점검 — 안드로이드·아이폰 기기 흉내로 화면 26개를 한국어·영어로 찍는다.
//
//   npm run check:phones            # 안드로이드 + 아이폰
//   npm run check:phones -- android # 안드로이드만 (Chromium)
//   npm run check:phones -- iphone  # 아이폰만 (WebKit)
//
// 결과는 .phone-check/ 에 남는다: 화면별 스크린샷, 기기·언어별 모아 보기(sheet-*.png),
// report.json. 7일 넘은 파일은 다음 실행 때 지운다. 콘솔에는 기계로 잡히는 것만 찍는다 (옆으로 스크롤, 화면 밖 요소,
// 잘린 글자, 손가락으로 카드를 냈을 때 안 나가는 것). 겹침·가림 같은 건 모아 보기를
// 눈으로 봐야 한다 — 2026-11-30에 찾은 문제 대부분이 그랬다.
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
};

const SCREENS = ['title', 'character_select', 'neow_blessing', 'map', 'combat', 'reward', 'shop', 'rest', 'event',
  'chapter_clear', 'win', 'lose', 'true_ending_choice', 'true_win', 'codex', 'stats', 'help', 'achievements',
  'history', 'daily', 'settings', 'challenge', 'sync', 'endless_wave_clear', 'endless_result', 'leaderboard'];

const slug = (s) => s.replace(/[^A-Za-z0-9]/g, '');

// ── 워커: 한 엔진으로 기기들을 돌린다 (컨테이너 안에서도 이 함수가 돈다) ──────────
async function worker(engineName, devices, url) {
  const pw = await import('@playwright/test');
  const browser = await pw[engineName].launch();
  const report = [];
  for (const lang of ['ko', 'en']) for (const dev of devices) {
    const ctx = await browser.newContext({ ...pw.devices[dev] });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((l) => {
      localStorage.setItem('dod_lang', l);
      for (const k of ['dod_rebrand_seen', 'dod_tut_combat', 'dod_tut_rest', 'dod_tut_reward']) localStorage.setItem(k, '1');
      localStorage.setItem('dod_pwa_dismiss', String(Date.now()));
    }, lang);
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    for (const screen of SCREENS) {
      const res = await page.evaluate(gotoAndInspect, screen).catch((e) => ({ error: String(e).slice(0, 160) }));
      await page.screenshot({ path: `${OUT}/${lang}-${slug(dev)}-${screen}.png`, fullPage: true }).catch(() => {});
      if (screen === 'combat') res.touch = await touchPlay(page);
      report.push({ engine: engineName, device: dev, lang, screen, ...res });
    }
    if (errors.length) report.push({ engine: engineName, device: dev, lang, pageErrors: [...new Set(errors)] });
    await ctx.close();
  }
  await browser.close();
  return report;
}

// 브라우저 안에서 돈다: 런을 만들고 화면을 바꾼 뒤 기계로 잡히는 문제를 모은다.
async function gotoAndInspect(screen) {
  const state = await import('/src/state.ts');
  const combat = await import('/src/combat/combat.ts');
  state.startNewRun(1234, 0, 'swordmaster');
  const run = state.getRun();
  const stand = (kind) => { const n = run.map.find((m) => m.kind === kind) ?? run.map[1]; n.kind = kind; run.currentNodeId = n.id; run.floor = n.y; };
  if (screen === 'combat') state.setCombat(combat.startCombat(run.player, ['jaw_worm', 'cultist'], 7));
  if (['reward', 'shop', 'rest', 'event'].includes(screen)) stand(screen);
  if (screen.startsWith('endless')) run.endless = { wave: 12, score: 0 };
  state.setScreen(screen);
  await new Promise((r) => setTimeout(r, 700));
  document.querySelectorAll('.tutorial-overlay, .mini-tutorial').forEach((e) => e.remove());

  const vw = window.innerWidth;
  const issues = [];
  if (document.documentElement.scrollWidth > vw + 1) issues.push(`옆으로 스크롤: ${document.documentElement.scrollWidth}px > ${vw}px`);
  const inScroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth) return true; } return false; };
  const label = (el) => `${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/).slice(0, 2).join('.')} "${(el.textContent || '').trim().slice(0, 30)}"`;
  for (const el of document.querySelectorAll('#app *')) {
    if (el.children.length) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.position === 'fixed') continue;
    if ((r.right > vw + 2 || r.left < -2) && !inScroller(el)) issues.push(`화면 밖: ${label(el)}`);
    if (el.scrollWidth > el.clientWidth + 2 && /(hidden|clip)/.test(cs.overflow + cs.overflowX) && (el.textContent || '').trim()) issues.push(`글자 잘림: ${label(el)}`);
  }
  return { issues: [...new Set(issues)] };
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
    '-e', 'HOME=/tmp', '-v', `${ROOT}:${ROOT}`, '-w', ROOT, image,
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
    for (let i = 0; i < SCREENS.length; i += 7) {
      const chunk = SCREENS.slice(i, i + 7);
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
  if (!which.length) which.push('android', 'iphone');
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
    for (const kind of which) {
      const { engine, devices } = DEVICES[kind];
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
