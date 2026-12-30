// 주간 업데이트 주차 넘김 점검 (2026-12-04) — 날짜를 바꿔 가며 실제 화면에서 주차마다 열리는 게 맞는지 본다.
//
//   npm run check:release            한국어
//   npm run check:release -- --lang en
//
// release.ts의 LAUNCH_AT은 비어 있어(출시일 미정) 날짜가 화면에 영향을 주지 않는다. 그래서 localhost에서만 읽는
// localStorage dod_launch_at으로 가짜 출시 시각을 넣고, 브라우저 시계(page.clock)를 주차마다 옮긴다.
// 기대값은 dev 서버에서 src/release.ts를 그대로 불러와 RELEASES에서 만든다 — 일정을 바꾸면 점검도 따라온다.
//
// 플레이어 셋을 본다:
//   고인물    런 많이·A10 깸. 지난주까지 봤다(dod_seen_stage = 주차-1) → 이번 주 것만 알림, 새 직업 NEW
//   복귀      1주차에 보고 안 들어오다가 5주차에 옴 → 그 사이 것을 모아 알림
//   새 플레이어  처음 켬 → 알림 없음, 런 조건 때문에 시작 셋만 열림
// 주차 경계 1분 전·1시간 뒤도 본다. 화면은 .release-check/에 찍는다.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, '.release-check');
const PORT = process.argv.includes('en') ? 5179 : 5178; // 두 언어를 동시에 돌릴 수 있게
const URL = `http://127.0.0.1:${PORT}/`;
const LANG = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : 'ko';
const WEEK = 7 * 86_400_000;
const HOUR = 3_600_000;
// 가짜 출시 시각 — 날짜로 정해 둔 마지막 단계(PRELAUNCH_OPENS) 일주일 뒤 오전 10시. 고정 날짜로 두면 일정에 줄을 더할 때마다
// 정한 날짜가 가짜 출시 뒤로 넘어가 기대값이 꼬였다 (2026-12-28). 정해 둔 날짜 자체는 아래 "정한 날짜"에서 가짜 없이 본다.
const LAUNCH = new Date(Math.max(...[...readFileSync(resolve(ROOT, 'src/release.ts'), 'utf8').matchAll(/\{ stage: \d+, at: '([^']+)' \}/g)].map((m) => Date.parse(m[1]))) + WEEK + 10 * HOUR).toISOString();

const veteranStats = () => ({
  version: 1, totalWins: 40, totalLosses: 40,
  perCharacter: { swordmaster: { runs: 40, wins: 20, trueWins: 5, losses: 20, bestAscension: 10 }, fighter: { runs: 30, wins: 10, losses: 20, bestAscension: 4 }, priest: { runs: 10, wins: 2, losses: 8, bestAscension: 1 } },
});

async function openAt(browser, { at, seen, stats, ascension, seenPatch = null, launch = LAUNCH }) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(({ lang, launch, seen, stats, ascension, seenPatch }) => {
    if (sessionStorage.getItem('__seeded')) return; // 새로 고침 때 다시 덮어쓰지 않는다
    sessionStorage.setItem('__seeded', '1');
    localStorage.clear();
    localStorage.setItem('dod_account_seen', '1');
    localStorage.setItem('dod_hand_swiped', '1');
    localStorage.setItem('dod_map_pin_hint', '1');
    localStorage.setItem('dod_lang', lang);
    if (launch) localStorage.setItem('dod_launch_at', launch);
    if (seen !== null) localStorage.setItem('dod_seen_stage', String(seen));
    if (seenPatch) localStorage.setItem('dod_seen_patch', seenPatch);
    if (stats) localStorage.setItem('dod_stats', JSON.stringify(stats));
    if (ascension) localStorage.setItem('dod_ascension', String(ascension));
  }, { lang: LANG, launch, seen, stats, ascension, seenPatch });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.clock.install({ time: at });
  await page.goto(URL);
  await page.waitForSelector('.title-screen', { timeout: 15_000 });
  return { ctx, page, errors };
}

/** 화면에서 읽은 것 */
async function readTitle(page) {
  return page.evaluate(() => {
    const ascs = [...document.querySelectorAll('.title-screen button')].map((b) => b.textContent.trim()).filter((s) => /^A\d+$/.test(s)).map((s) => Number(s.slice(1)));
    const news = document.querySelector('.update-news');
    return {
      maxAsc: ascs.length ? Math.max(...ascs) : 0,
      soon: document.querySelector('.asc-soon-note')?.textContent ?? null,
      news: news ? news.textContent : null,
      lockedModes: [...document.querySelectorAll('button.mode-locked')].map((b) => b.textContent.trim()),
      hscroll: document.documentElement.scrollWidth > innerWidth + 1,
    };
  });
}

async function readSelect(page) {
  return page.evaluate(() => ({
    released: [...document.querySelectorAll('.cs-item:not(.cs-item--unreleased)')].map((i) => i.getAttribute('data-class')),
    locked: [...document.querySelectorAll('.cs-item--locked')].map((i) => i.getAttribute('data-class')),
    newBadges: [...document.querySelectorAll('.cs-item .cs-new:not(.cs-rec)')].map((n) => n.closest('.cs-item').getAttribute('data-class')),
    unreleasedLabels: [...document.querySelectorAll('.cs-item--unreleased')].map((i) => i.textContent),
    hscroll: document.documentElement.scrollWidth > innerWidth + 1,
  }));
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const vite = spawn(resolve(ROOT, 'node_modules/.bin/vite'), ['--port', String(PORT), '--host', '127.0.0.1', '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  const issues = [];
  const bad = (where, msg) => { issues.push(`${where}: ${msg}`); console.log(`  ✗ ${msg}`); };
  try {
    await new Promise((ok, fail) => {
      const t = setTimeout(() => fail(new Error('dev 서버가 안 뜬다')), 30_000);
      vite.stdout.on('data', (d) => { if (String(d).includes('ready')) { clearTimeout(t); ok(); } });
      vite.on('exit', (c) => fail(new Error(`dev 서버 종료 (exit ${c})`)));
    });
    const pw = await import('@playwright/test');
    const browser = await pw.chromium.launch();

    // 기대값: 앱의 release.ts·이름 표를 그대로 불러온다
    const probe = await browser.newPage();
    await probe.goto(URL);
    const plan = await probe.evaluate(async (lang) => {
      localStorage.setItem('dod_lang', lang);
      const i18n = await import('/src/i18n.ts');
      i18n.setLang(lang);
      const r = await import('/src/release.ts');
      const art = await import('/src/ui/art.ts');
      const modes = await import('/src/mode-unlocks.ts');
      const names = Object.fromEntries(Object.keys(art.CHAR_NAMES).map((k) => [k, art.CHAR_NAMES[k]]));
      const notes = (await import('/src/content/patch-notes.ts')).PATCH_NOTES;
      const modeNames = Object.fromEntries(['daily', 'challenge', 'tower', 'leaderboard', 'endless'].map((m) => [m, modes.modeName(m)]));
      return { releases: r.RELEASES, prelaunchStage: r.PRELAUNCH_STAGE, prelaunchOpens: r.PRELAUNCH_OPENS ?? [], latestPatch: notes.length ? notes[notes.length - 1].id : null, names, modeNames };
    }, LANG);
    await probe.close();
    const { releases, prelaunchStage, prelaunchOpens, latestPatch, names, modeNames } = plan;
    // 출시 전에 날짜로 연 단계(PRELAUNCH_OPENS)도 가짜 출시 시각보다 앞이면 미리 연 단계로 친다
    const prelaunch = Math.max(prelaunchStage, ...prelaunchOpens.filter((o) => Date.parse(o.at) <= Date.parse(LAUNCH)).map((o) => o.stage));
    // 출시 전에 미리 연 단계(PRELAUNCH_STAGE)가 있으면 출시 뒤 그 주차까지는 그 단계다
    const eff = (s) => Math.max(prelaunch, s);
    const upTo = (s) => releases.slice(0, s + 1);
    const classesAt = (s) => upTo(s).flatMap((r) => r.classes ?? []);
    const modesAt = (s) => upTo(s).flatMap((r) => r.modes ?? []);
    const ascAt = (s) => upTo(s).reduce((m, r) => r.maxAscension ?? m, 0);
    const launchMs = Date.parse(LAUNCH);
    const kstDate = (ms) => { const d = new Date(ms + 9 * HOUR); return LANG === 'en' ? null : `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`; };

    // ── 정한 날짜(PRELAUNCH_OPENS): 가짜 출시 없이 1분 전과 1분 뒤 ──
    await Promise.all(prelaunchOpens.flatMap((o) => [[-60_000, o.stage - 1], [60_000, o.stage]].map(async ([d, stage]) => {
      const where = `정한 날짜 ${o.at.slice(5, 10)} ${d < 0 ? '1분 전' : '1분 뒤'}`;
      const { ctx, page, errors } = await openAt(browser, { at: Date.parse(o.at) + d, seen: o.stage - 1, seenPatch: latestPatch, stats: veteranStats(), ascension: 10, launch: null });
      const ti = await readTitle(page);
      if (d < 0 && ti.news) bad(where, `아직인데 알림이 떴다: ${ti.news}`);
      if (d > 0) for (const c of releases[o.stage].classes ?? []) if (!ti.news?.includes(names[c])) bad(where, `알림에 ${names[c]}가 없다`);
      await page.click('.title-screen button:has-text("' + (LANG === 'en' ? 'New Game' : '새 게임 시작') + '")');
      await page.waitForSelector('.character-select-screen');
      const cs = await readSelect(page);
      if ([...cs.released].sort().join() !== [...classesAt(stage)].sort().join()) bad(where, `나온 직업 ${cs.released.join(',')} ≠ 일정 ${classesAt(stage).join(',')}`);
      // 새 적만 여는 주(10주차)는 날짜를 붙일 직업이 없다
      const nextDate = releases[stage + 1]?.classes?.length ? prelaunchOpens.find((x) => x.stage === stage + 1) : null;
      const date = nextDate && kstDate(Date.parse(nextDate.at));
      if (date && !cs.unreleasedLabels.some((l) => l.includes(date))) bad(where, `안 나온 직업에 다음 날짜(${date})가 없다`);
      if (errors.length) bad(where, `페이지 오류: ${errors.join(' | ')}`);
      await ctx.close();
    })));
    console.log(`정한 날짜 ${prelaunchOpens.length}개 앞뒤 1분`);

    // ── 고인물: 주차마다 ──
    for (let s = 0; s < releases.length; s++) {
      const at = launchMs + s * WEEK + HOUR;
      const e = eff(s);
      const where = `${s + 1}주차`;
      console.log(`${where} (${new Date(at).toISOString().slice(0, 10)})`);
      const { ctx, page, errors } = await openAt(browser, { at, seen: Math.max(0, e - 1), stats: veteranStats(), ascension: 10 });
      const ti = await readTitle(page);
      const expAsc = Math.min(10, ascAt(e));
      if (ti.maxAsc !== expAsc) bad(where, `제목 등반 최고 A${ti.maxAsc}, 기대 A${expAsc}`);
      if (expAsc < 10) {
        if (!ti.soon) bad(where, '다음 등반 안내가 없다');
        else {
          const nextStage = releases.findIndex((r) => (r.maxAscension ?? -1) > expAsc);
          const date = kstDate(launchMs + nextStage * WEEK);
          if (date && !ti.soon.includes(date)) bad(where, `다음 등반 안내 "${ti.soon}"에 ${date}가 없다`);
        }
      } else if (ti.soon) bad(where, `A10까지 열렸는데 안내가 남았다: ${ti.soon}`);
      if (!modesAt(e).includes('tower') !== ti.lockedModes.some((t) => t.includes(modeNames.tower))) bad(where, `시련의 탑 잠김 표시가 일정과 다르다 (${ti.lockedModes.join(', ')})`);
      // 이번 주 알림
      const step = e > 0 ? releases[e] : null;
      if (!step) { if (ti.news) bad(where, `출시 주인데 알림이 떴다: ${ti.news}`); }
      else {
        if (!ti.news) bad(where, '새 업데이트 알림이 없다');
        else for (const c of step.classes ?? []) if (!ti.news.includes(names[c])) bad(where, `알림에 ${names[c]}가 없다`);
        for (const m of step.modes ?? []) if (ti.news && !ti.news.includes(modeNames[m])) bad(where, `알림에 ${modeNames[m]}가 없다`);
        // 새 적만 여는 주(10주차~)
        if (step.enemies?.length && ti.news && !ti.news.includes(LANG === 'en' ? 'New enemies' : '새 적')) bad(where, '알림에 새 적이 없다');
        // 두 번째 시작의 유물은 "새 시작" 줄로 알린다 (title-ui.ts)
        if (step.altStarts && ti.news && !ti.news.includes(LANG === 'en' ? 'New start' : '새 시작')) bad(where, '알림에 두 번째 시작이 없다');
        if (step.regions && ti.news && !ti.news.includes(LANG === 'en' ? 'Chapter 2 fork' : '2챕터 갈림길')) bad(where, '알림에 갈림길이 없다');
        if (step.relics?.length && !step.altStarts && ti.news && !ti.news.includes(LANG === 'en' ? 'New relics' : '새 유물')) bad(where, '알림에 새 유물이 없다');
        if (step.events?.length && ti.news && !ti.news.includes(LANG === 'en' ? 'New events' : '새 이벤트')) bad(where, '알림에 새 이벤트가 없다');
        if (step.cards?.length && ti.news && !ti.news.includes(LANG === 'en' ? 'New cards' : '새 카드')) bad(where, '알림에 새 카드가 없다');
        if (step.dailyRules?.length && ti.news && !ti.news.includes(LANG === 'en' ? 'New Daily Challenge rules' : '오늘의 도전 새 규칙')) bad(where, '알림에 오늘의 도전 새 규칙이 없다');
      }
      if (ti.hscroll) bad(where, '제목이 옆으로 스크롤된다');
      await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${LANG}-week${s + 1}-title.png`, fullPage: true });
      if (ti.news) {
        await page.click('.update-news-ok');
        if (await page.locator('.update-news').count()) bad(where, '확인을 눌러도 알림이 남았다');
        await page.reload();
        await page.waitForSelector('.title-screen');
        if (await page.locator('.update-news').count()) bad(where, '새로 고침하니 알림이 다시 떴다');
      }
      // 캐릭터 선택
      await page.click('.title-screen button:has-text("' + (LANG === 'en' ? 'New Game' : '새 게임 시작') + '")');
      await page.waitForSelector('.character-select-screen');
      const cs = await readSelect(page);
      const expCls = classesAt(e);
      if ([...cs.released].sort().join() !== [...expCls].sort().join()) bad(where, `나온 직업 ${cs.released.join(',')} ≠ 일정 ${expCls.join(',')}`);
      if (cs.locked.length) bad(where, `고인물인데 잠긴 직업: ${cs.locked.join(',')}`);
      const expNew = expCls.filter((c) => !releases[0].classes.includes(c)); // 고인물은 시작 셋만 해 봤다
      if ([...cs.newBadges].sort().join() !== [...expNew].sort().join()) bad(where, `NEW ${cs.newBadges.join(',') || '없음'} ≠ 기대 ${expNew.join(',') || '없음'}`);
      if (e + 1 < releases.length && releases[e + 1].classes?.length) {
        const date = kstDate(launchMs + (e + 1) * WEEK);
        if (date && !cs.unreleasedLabels.some((l) => l.includes(date))) bad(where, `안 나온 직업에 다음 주 날짜(${date})가 없다`);
      }
      if (cs.hscroll) bad(where, '캐릭터 선택이 옆으로 스크롤된다');
      await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${LANG}-week${s + 1}-select.png` });
      if (errors.length) bad(where, `페이지 오류: ${errors.join(' | ')}`);
      await ctx.close();
    }

    // ── 주차 경계: 미리 연 단계 다음 주차 1분 전은 아직 그 단계 ──
    {
      const b = prelaunch + 1;
      const where = `${b + 1}주차 1분 전`;
      console.log(where);
      const { ctx, page } = await openAt(browser, { at: launchMs + b * WEEK - 60_000, seen: prelaunch, seenPatch: latestPatch, stats: veteranStats(), ascension: 10 });
      const ti = await readTitle(page);
      if (ti.news) bad(where, `아직인데 알림이 떴다: ${ti.news}`);
      if (ti.maxAsc !== ascAt(prelaunch)) bad(where, `등반 A${ti.maxAsc}, 기대 A${ascAt(prelaunch)}`);
      // 화면을 켜 둔 채 시각이 넘어가면, 제목에 다시 들어올 때 열린다
      await page.clock.fastForward(2 * 60_000);
      await page.click('.title-screen button:has-text("' + (LANG === 'en' ? 'New Game' : '새 게임 시작') + '")');
      await page.waitForSelector('.character-select-screen');
      const cs = await readSelect(page);
      if (cs.released.length !== classesAt(b).length) bad(where, `켜 둔 채 넘어간 뒤 직업 ${cs.released.length}개, 기대 ${classesAt(b).length}`);
      await ctx.close();
    }

    // ── 복귀: 1주차에 보고 5주차에 옴 ──
    {
      const s = 4;
      const where = `복귀(1주차 → ${s + 1}주차)`;
      console.log(where);
      const { ctx, page } = await openAt(browser, { at: launchMs + s * WEEK + HOUR, seen: 0, stats: veteranStats(), ascension: 10 });
      const ti = await readTitle(page);
      const missed = releases.slice(1, s + 1);
      for (const c of missed.flatMap((r) => r.classes ?? [])) if (!ti.news?.includes(names[c])) bad(where, `알림에 ${names[c]}가 없다`);
      if (!ti.news?.includes(`A${ascAt(0) + 1}~A${ascAt(s)}`)) bad(where, `알림에 등반 A${ascAt(0) + 1}~A${ascAt(s)}가 없다: ${ti.news}`);
      await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${LANG}-returning-title.png`, fullPage: true });
      await ctx.close();
    }

    // ── 새 플레이어: 4주차에 처음 켬 ──
    {
      const s = 3;
      const where = `새 플레이어(${s + 1}주차)`;
      console.log(where);
      const { ctx, page } = await openAt(browser, { at: launchMs + s * WEEK + HOUR, seen: null, stats: null, ascension: 0 });
      const ti = await readTitle(page);
      if (ti.news) bad(where, `처음 켰는데 알림이 떴다: ${ti.news}`);
      await page.click('.title-screen button:has-text("' + (LANG === 'en' ? 'New Game' : '새 게임 시작') + '")');
      await page.waitForSelector('.character-select-screen');
      const cs = await readSelect(page);
      const open = cs.released.filter((c) => !cs.locked.includes(c));
      if ([...open].sort().join() !== [...releases[0].classes].sort().join()) bad(where, `열린 직업 ${open.join(',')}, 기대 시작 셋`);
      if (cs.newBadges.length) bad(where, `잠긴 직업에 NEW: ${cs.newBadges.join(',')}`);
      await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${LANG}-newplayer-select.png` });
      await ctx.close();
    }

    await browser.close();
    console.log(`\n${releases.length}주차 + 경계·복귀·새 플레이어 · 문제 ${issues.length} · 화면 ${OUT}`);
    process.exitCode = issues.length ? 1 : 0;
  } finally {
    vite.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
