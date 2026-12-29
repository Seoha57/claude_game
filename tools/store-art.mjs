// 플레이 스토어 그림을 게임 화면·정의에서 만든다. 결과는 play-store/ (자세한 쓰임은 play-store/README.md).
//
//   npm run store:art                  # 전부
//   npm run store:art -- shots header  # 고른 것만: shots | feature | header | devicon
//   npm run store:art -- --at 2026-12-25T09:00:00+09:00  # 그 날짜에 나와 있는 것으로 (출시 전에 미리 만들 때)
//
//  - shots    screenshots/{ko,en}-N-화면.png  휴대폰 스크린샷 1080×1920 (360×640 @3x, 플레이 비율 제한 2:1 안)
//  - feature  feature-graphic-{ko,en}.png     대표 그래픽 1024×500
//  - header   developer-header.jpg            개발자 페이지 헤더 4096×2304, JPEG(투명 없음), 1MB 이하
//  - devicon  developer-icon-512.png          개발자 아이콘 512×512, 32비트 PNG
//  - og       public/og-image.png             링크 공유 미리보기 1200×630 (사이트에 올라간다 — 푸시해야 바뀐다)
// 앱 아이콘·시작 화면·스토어 앱 아이콘은 tools/app-icons.mjs.
//
// 직업 목록(ALL_CLASSES)과 카드·유물 수는 정의에서 읽는다. 직업을 추가하면 이걸 다시 돌리면 헤더·공유 그림에 새 캐릭터가 서고
// 대표 그래픽·공유 그림의 "N개 직업"이 바뀐다. (2026-12-03까지 공유 그림은 손으로 만든 "9개 직업 · 300+ 카드"였다.) play-store/README.md의 설명 글(직업 이름·숫자)은 손으로 고친다 —
// 돌리고 나면 콘솔에 지금 숫자를 찍어 준다.
// dev 서버를 직접 띄운다(포트 5178). Chromium만 있으면 된다 (npx playwright install chromium).

import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'play-store');
const PORT = 5178;
const URL = `http://127.0.0.1:${PORT}/`;
const PARTS = ['shots', 'feature', 'header', 'devicon', 'og'];
const want = process.argv.slice(2).filter((a) => PARTS.includes(a));
const parts = want.length ? want : PARTS;
const AT = process.argv.includes('--at') ? new Date(process.argv[process.argv.indexOf('--at') + 1]) : null;
if (AT && Number.isNaN(AT.getTime())) throw new Error('--at 날짜를 못 읽는다');

const SEEN = ['dod_rebrand_seen', 'dod_tut_combat', 'dod_tut_knight', 'dod_tut_bard', 'dod_tut_rest', 'dod_tut_reward', 'dod_tut_map', 'dod_account_seen', 'dod_map_guide_done', 'dod_hand_swiped', 'dod_all_classes', 'dod_map_pin_hint'];
// dod_all_content는 세우지 않는다 — 스토어 그림은 지금 나와 있는 것만 보여 준다(release.ts 주간 업데이트, 2026-12-04).
// 출시 땐 직업 셋·A0~A5. 주차가 지나 새 직업이 나오면 다시 돌린다.

async function newPage(browser, opts, lang = 'ko', extra = {}) {
  const ctx = await browser.newContext(opts);
  if (AT) await ctx.clock.setFixedTime(AT); // release.ts가 이 날짜 기준으로 연다
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('페이지 오류:', e.message));
  await page.addInitScript(({ lang, SEEN, extra }) => {
    localStorage.setItem('dod_lang', lang);
    for (const k of SEEN) localStorage.setItem(k, '1');
    localStorage.setItem('dod_pwa_dismiss', String(Date.now()));
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
  }, { lang, SEEN, extra });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    // 아직 안 나온 직업의 전용 카드 id — 카드 수·도감에서 뺀다
    window.__unreleasedCards = async () => {
      const R = await import('/src/release.ts');
      const files = { gunner: 'gunner', fighter: 'fighter', magician: 'magician', priest: 'priest', thief: 'thief', summoner: 'summoner', engineer: 'engineer', gambler: 'gambler', blood_mage: 'blood-mage', knight: 'knight', bard: 'bard' };
      const out = [];
      for (const [cls, f] of Object.entries(files)) {
        if (R.isClassReleased(cls)) { // 나온 직업이라도 나중 주차에 여는 카드는 뺀다
          const m = await import(`/src/content/${f}-cards.ts`);
          const defs = Object.entries(m).find(([k]) => k.endsWith('CARD_DEFS'))?.[1] ?? {};
          out.push(...Object.keys(defs).filter((id) => !R.isCardReleased(id)));
          continue;
        }
        const m = await import(`/src/content/${f}-cards.ts`);
        const defs = Object.entries(m).find(([k]) => k.endsWith('CARD_DEFS'))?.[1] ?? {};
        out.push(...Object.keys(defs));
      }
      return out;
    };
  });
  return { ctx, page };
}

// 정의에서 읽는 숫자 — 대표 그래픽 문구와 콘솔 안내에 쓴다
async function readFacts(browser) {
  const { ctx, page } = await newPage(browser, { viewport: { width: 400, height: 400 } });
  const facts = await page.evaluate(async () => {
    const { ALL_CLASSES } = await import('/src/achievements.ts');
    const { CARD_DEFS } = await import('/src/content/cards.ts');
    const { RELIC_DEFS } = await import('/src/content/relics.ts');
    const { isCurseLike } = await import('/src/ui/deck-overlay.ts');
    const R = await import('/src/release.ts');
    const hidden = new Set(await window.__unreleasedCards());
    const classes = ALL_CLASSES.filter((c) => R.isClassReleased(c));
    return {
      classes,
      cards: Object.keys(CARD_DEFS).filter((id) => !isCurseLike(id) && !hidden.has(id) && R.isCardReleased(id)).length,
      relics: Object.values(RELIC_DEFS).filter((r) => (!r.forClass || classes.includes(r.forClass)) && R.isRelicReleased(r.id)).length,
      maxAsc: R.releasedMaxAscension(),
      modes: ['daily', 'challenge', 'leaderboard', 'endless', 'tower'].filter((m) => R.isModeReleased(m)),
      bigModes: R.isModeReleased('tower') && R.isModeReleased('endless'),
    };
  });
  await ctx.close();
  return facts;
}
const floor10 = (n) => `${Math.floor(n / 10) * 10}+`;

// ── 휴대폰 스크린샷 ─────────────────────────────────────────────
const SHOTS = ['title', 'character_select', 'combat', 'map', 'reward', 'rest', 'codex'];
async function shots(browser) {
  mkdirSync(`${OUT}/screenshots`, { recursive: true });
  for (const lang of ['ko', 'en']) {
    const { ctx, page } = await newPage(browser, { viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, lang, {
      // 제목 화면이 처음 온 사람처럼 비어 보이지 않게: 몇 판 한 기록, 로그인한 계정
      dod_stats: JSON.stringify({ version: 1, totalRuns: 12, perCharacter: { priest: { bestAscension: 4 }, fighter: { bestAscension: 3 } } }),
      dod_account: JSON.stringify({ uid: 'g', kind: 'google', nickname: 'Hero' }),
    });
    for (const [i, s] of SHOTS.entries()) {
      await page.evaluate(stageScreen, s);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/screenshots/${lang}-${i + 1}-${s}.png` });
    }
    await ctx.close();
  }
}

// 브라우저 안에서 돈다
async function stageScreen(screen) {
  const state = await import('/src/state.ts');
  const combat = await import('/src/combat/combat.ts');
  if (screen === 'codex') { // 빈 도감은 "???"뿐이라 4분의 3쯤 채운다 — 나와 있는 직업의 카드·유물만
    const codex = await import('/src/codex.ts');
    const { CARD_DEFS } = await import('/src/content/cards.ts');
    const { RELIC_DEFS } = await import('/src/content/relics.ts');
    const R = await import('/src/release.ts');
    const hidden = new Set(await window.__unreleasedCards());
    codex.recordCards(Object.keys(CARD_DEFS).filter((id, i) => i % 4 !== 3 && !hidden.has(id)));
    codex.recordRelics(Object.keys(RELIC_DEFS).filter((id, i) => i % 3 !== 2 && (!RELIC_DEFS[id].forClass || R.isClassReleased(RELIC_DEFS[id].forClass))));
  }
  state.startNewRun(4242, 2, 'priest');
  const run = state.getRun();
  if (screen === 'rest') { const n = run.map.find((m) => m.kind === 'rest') ?? run.map[1]; n.kind = 'rest'; run.currentNodeId = n.id; run.floor = n.y; run.player.hp = Math.round(run.player.maxHp * 0.6); }
  if (screen === 'combat') { // 2챕터 보스, 손패는 시작 카드 말고 성직자 카드가 보이게 (출시 직업)
    run.player.potions = ['fire_potion', 'health_potion'];
    const { PRIEST_CARD_DEFS: M } = await import('/src/content/priest-cards.ts');
    const picks = Object.values(M).filter((d) => d.rarity !== 'starter' && d.rarity !== 'curse').slice(0, 40).filter((_, i) => i % 6 === 1).slice(0, 4);
    picks.forEach((d, i) => run.player.deck.unshift({ uid: 'x' + i, defId: d.id, upgraded: i === 0 ? 1 : 0 }));
    const cs = combat.startCombat(run.player, ['the_collector'], 11);
    Object.assign(cs.enemies[0].statuses, { vulnerable: 2, burn: 6 });
    Object.assign(cs.player.statuses, { strength: 2 });
    const p = cs.player, seen = new Set(), hand = [];
    const all = [...p.hand, ...p.draw].sort((a, b) => (a.uid.startsWith('x') ? -1 : 0) - (b.uid.startsWith('x') ? -1 : 0));
    for (const c of all) if (!seen.has(c.defId) && hand.length < 5) { seen.add(c.defId); hand.push(c); }
    for (const c of all) if (hand.length < 5 && !hand.includes(c)) hand.push(c);
    p.hand = hand; p.draw = all.filter((c) => !hand.includes(c));
    state.setCombat(cs);
  }
  if (screen === 'reward') { const n = run.map.find((m) => m.kind === 'combat') ?? run.map[1]; run.currentNodeId = n.id; run.floor = n.y; }
  state.setScreen(screen);
  await new Promise((r) => setTimeout(r, 1200));
  if (!document.getElementById('no-toast')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'no-toast', textContent: '.achievement-toast { display: none !important }' })); // 하나씩 차례로 뜨므로 지워도 다음 것이 나온다
  document.querySelectorAll('.tutorial-overlay, .mini-tutorial, .achievement-toast, .synergy-toast, .toast').forEach((e) => e.remove());
  for (const a of document.getAnimations()) { if (Number.isFinite(a.effect?.getComputedTiming?.().endTime)) try { a.finish(); } catch { /* 무한 반복 */ } }
  window.scrollTo(0, 0);
}

// 캐릭터 그림을 페이지 맨 위에 덮은 판에 그린다. html 안의 {{svg:직업}}을 그림으로 바꾼다.
async function paint(page, html) {
  await page.evaluate(async (html) => {
    const { CHARACTER_SVG } = await import('/src/ui/art-characters.ts');
    document.body.innerHTML = `<div id="art" style="position:fixed;left:0;top:0;z-index:99999;overflow:hidden;font-family:'Noto Sans KR','Trebuchet MS',sans-serif">${html.replace(/\{\{svg:(\w+)\}\}/g, (_, id) => CHARACTER_SVG[id] ?? '')}</div>`;
    document.querySelectorAll('#art svg').forEach((s) => { s.setAttribute('width', '100%'); s.setAttribute('height', '100%'); });
  }, html);
  await page.waitForTimeout(500);
}
const charBox = (id, x, y, size, z = 1, extra = '') =>
  `<div style="position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;z-index:${z};filter:drop-shadow(0 6px 12px rgba(0,0,0,.6))${extra}">{{svg:${id}}}</div>`;

// ── 대표 그래픽 1024×500 ─────────────────────────────────────────
// 오른쪽 캐릭터는 나와 있는 직업에서(다섯이 다 나오면 고정 자리), 왼쪽 칩의 숫자는 정의에서 온다.
async function feature(browser, facts) {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1024, height: 500 } });
  // 나와 있는 직업만 세운다(release.ts). 다섯 이상이면 원래 자리, 그 전엔 가운데 하나 크게 + 양옆
  const five = ['swordmaster', 'magician', 'thief', 'blood_mage', 'gunner'];
  const cast = five.every((c) => facts.classes.includes(c))
    ? [['swordmaster', 150, 20, 170], ['magician', 10, 120, 150], ['thief', 285, 120, 150], ['blood_mage', 60, 255, 135], ['gunner', 235, 255, 135]]
    : [[facts.classes[0], 115, 40, 200], [facts.classes[1], 0, 175, 170], [facts.classes[2], 260, 175, 170]].filter(([id]) => id);
  for (const lang of ['ko', 'en']) {
    const T = lang === 'ko'
      ? { big: '덱 오브 던전', small: 'Deck of Dungeon', tag: '덱빌딩 로그라이트 카드 게임', chips: [`${facts.classes.length}개 직업`, `${floor10(facts.cards)} 카드`, facts.bigModes ? '시련의 탑 · 무한 던전' : '계속 업데이트'], size: 68, ls: 2 }
      : { big: 'Deck of Dungeon', small: '덱 오브 던전', tag: 'Deckbuilding roguelite card game', chips: [`${facts.classes.length} classes`, `${floor10(facts.cards)} cards`, facts.bigModes ? 'Trial Tower · Endless' : 'More coming'], size: 60, ls: 0 };
    await paint(page, `<div style="width:1024px;height:500px;position:relative;background:radial-gradient(ellipse at 72% 55%, #4a2e24 0%, #2a1c1e 45%, #160f11 100%)">
      <div style="position:absolute;inset:14px;border:2px solid #d4a05b;border-radius:10px;opacity:.75"></div>
      <div style="position:absolute;left:64px;top:118px;width:470px">
        <div style="font-size:${T.size}px;font-weight:800;color:#f3e3c6;letter-spacing:${T.ls}px;line-height:1.05;text-shadow:0 4px 18px rgba(0,0,0,.6)">${T.big}</div>
        <div style="font-size:26px;color:#d4a05b;margin-top:10px">${T.small}</div>
        <div style="font-size:22px;color:#cbb79a;margin-top:28px">${T.tag}</div>
        <div style="display:flex;gap:10px;margin-top:22px;flex-wrap:wrap">${T.chips.map((c) => `<span style="font-size:17px;color:#f3e3c6;background:rgba(212,160,91,.14);border:1px solid rgba(212,160,91,.5);border-radius:8px;padding:6px 12px">${c}</span>`).join('')}</div>
      </div>
      <div style="position:absolute;right:40px;top:40px;width:430px;height:420px">${cast.map(([id, x, y, s]) => charBox(id, x, y, s)).join('')}</div>
    </div>`);
    await page.screenshot({ path: `${OUT}/feature-graphic-${lang}.png`, clip: { x: 0, y: 0, width: 1024, height: 500 } });
  }
  await ctx.close();
}

// 모든 직업을 한 줄로: 정의 순서(검사가 첫째)를 가운데부터 좌우로 번갈아 놓고, 가운데가 크고 양옆으로 갈수록 작고 살짝 뒤로.
// 몇 명이든 width 안에 맞춘다. cx = 가운데 x, base = 가운데 캐릭터 발끝 y.
function lineup(ids, cx, base0, width) {
  const n = ids.length, order = new Array(n), mid = Math.floor((n - 1) / 2);
  ids.forEach((id, k) => { order[mid + (k % 2 ? Math.ceil(k / 2) : -k / 2)] = id; });
  const step = Math.min(94, width / n), big = step * 1.83;
  return order.map((id, i) => {
    const d = Math.abs(i - (n - 1) / 2), size = big - d * step * 0.106, x = cx + (i - (n - 1) / 2) * step - size / 2, base = base0 - d * 7;
    return charBox(id, x, base - size, size, 20 - Math.round(d * 2), `;filter:drop-shadow(0 6px 12px rgba(0,0,0,.65)) brightness(${1 - d * 0.04})`);
  }).join('');
}

// ── 개발자 페이지 헤더 4096×2304 ─────────────────────────────────
// 모든 직업이 한 줄로 선다. 가운데가 크고 양옆으로 갈수록 작고 살짝 뒤로. 몇 명이든 폭 900px 안에 맞춘다.
async function header(browser, facts) {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1024, height: 576 }, deviceScaleFactor: 4 });
  const chars = lineup(facts.classes, 512, 330, 900);
  await paint(page, `<div style="width:1024px;height:576px;position:relative;background:radial-gradient(ellipse at 50% 62%, #5a3826 0%, #2c1d1f 42%, #140e10 100%)">
    <div style="position:absolute;left:112px;width:800px;top:380px;height:150px;background:radial-gradient(closest-side, rgba(212,160,91,.22), transparent)"></div>
    <div style="position:absolute;left:0;right:0;top:40px;text-align:center">
      <div style="font-size:64px;font-weight:800;color:#f3e3c6;text-shadow:0 4px 20px rgba(0,0,0,.6)">Deck of Dungeon</div>
      <div style="font-size:22px;color:#d4a05b;margin-top:6px;letter-spacing:3px">덱 오브 던전</div>
    </div>
    <div style="position:absolute;left:0;top:140px;width:1024px;height:340px">${chars}</div>
    <div style="position:absolute;left:0;right:0;bottom:30px;text-align:center;font-size:18px;color:#cbb79a;letter-spacing:1px">Deckbuilding roguelite · 덱빌딩 로그라이트</div>
  </div>`);
  await page.screenshot({ path: `${OUT}/developer-header.jpg`, type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: 1024, height: 576 } });
  await ctx.close();
}

// ── 개발자 아이콘 512 ───────────────────────────────────────────
// 앱 아이콘과 같은 금색 카드 테두리 안에 검사. 플레이가 받는 32비트(RGBA) PNG로 캔버스에서 다시 인코딩한다.
async function devicon(browser) {
  const { ctx, page } = await newPage(browser, { viewport: { width: 512, height: 512 } });
  await paint(page, `<div style="width:512px;height:512px;position:relative;background:linear-gradient(#3a2a30,#1a1416)">
    <div style="position:absolute;left:80px;top:56px;width:332px;height:380px;border:10px solid rgba(212,160,91,.85);border-radius:36px;background:radial-gradient(ellipse at 50% 60%, rgba(212,160,91,.22), transparent 70%)"></div>
    ${charBox('swordmaster', 96, 86, 320)}
  </div>`);
  const shot = (await page.screenshot({ clip: { x: 0, y: 0, width: 512, height: 512 } })).toString('base64');
  const data = await page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/png').split(',')[1];
  }, shot);
  writeFileSync(`${OUT}/developer-icon-512.png`, Buffer.from(data, 'base64'));
  await ctx.close();
}

// ── 링크 공유 미리보기 1200×630 (public/og-image.png) ────────────
async function og(browser, facts) {
  const { ctx, page } = await newPage(browser, { viewport: { width: 1200, height: 630 } });
  const chips = [`${facts.classes.length}개 직업`, `${floor10(facts.cards)} 카드`, facts.bigModes ? '시련의 탑 · 무한 던전' : '계속 업데이트', '무료 플레이']; // 2026-12-07 '매주 새 직업'은 빼 달라고 함
  await paint(page, `<div style="width:1200px;height:630px;position:relative;background:radial-gradient(ellipse at 50% 70%, #5a3826 0%, #2c1d1f 45%, #140e10 100%)">
    <div style="position:absolute;inset:12px;border:2px solid #d4a05b;border-radius:10px;opacity:.75"></div>
    <div style="position:absolute;left:0;right:0;top:44px;text-align:center">
      <div style="font-size:66px;font-weight:800;color:#f3e3c6;letter-spacing:3px;text-shadow:0 4px 20px rgba(0,0,0,.6)">덱 오브 던전</div>
      <div style="font-size:26px;color:#d4a05b;margin-top:2px">Deck of Dungeon</div>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:18px">${chips.map((c) => `<span style="font-size:17px;color:#f3e3c6;background:rgba(212,160,91,.14);border:1px solid rgba(212,160,91,.5);border-radius:8px;padding:5px 12px">${c}</span>`).join('')}</div>
    </div>
    <div style="position:absolute;left:200px;width:800px;top:470px;height:130px;background:radial-gradient(closest-side, rgba(212,160,91,.22), transparent)"></div>
    <div style="position:absolute;left:0;top:250px;width:1200px;height:340px">${lineup(facts.classes, 600, 330, 1000)}</div>
  </div>`);
  await page.screenshot({ path: resolve(ROOT, 'public/og-image.png'), clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await ctx.close();
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const vite = spawn(resolve(ROOT, 'node_modules/.bin/vite'), ['--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  const browser = await chromium.launch();
  try {
    await new Promise((ok, fail) => {
      const t = setTimeout(() => fail(new Error('dev 서버가 안 뜬다')), 30_000);
      vite.stdout.on('data', (d) => { if (String(d).includes('ready')) { clearTimeout(t); ok(); } });
      vite.on('exit', (c) => fail(new Error(`dev 서버 종료 (exit ${c})`)));
    });
    const facts = await readFacts(browser);
    for (const part of parts) {
      await { shots, feature, header, devicon, og }[part](browser, facts);
      console.log(`✓ ${part}`);
    }
    console.log(`\n${AT ? AT.toISOString() + ' 기준' : '지금'} 정의: 직업 ${facts.classes.length}개(${facts.classes.join(', ')}), 카드 ${facts.cards}장, 유물 ${facts.relics}개, 등반 A0~A${facts.maxAsc}, 모드 ${facts.modes.join(', ')}.`);
    console.log('play-store/README.md 설명 글의 직업 이름·숫자가 이와 맞는지 본다.');
  } finally {
    await browser.close();
    vite.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
