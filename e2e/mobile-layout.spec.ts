import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { enterCombat } from './helpers';

// 휴대폰 화면 회귀 테스트 — iPhone SE 크기(375×667, 지금 팔리는 폰 중 가장 작다).
//
// 2026-11-30에 휴대폰 흉내로 화면을 찍어 보고 고친 것들이 다시 깨지지 않는지 본다.
//  - 영어 전투에서 더미 버튼("Discard: 0")이 네 줄로 쌓여 손패가 화면 밖으로 밀렸다
//    (카드 가운데를 눌러도 아무 일 없었다).
//  - 전투 로그와 "?" 버튼이 적의 행동 예고를 덮었다.
//  - 키 작은 폰에서 제목이 ☰ 버튼 밑으로 올라갔다.
// 영어가 한국어보다 길어서 깨지는 일이 많아 두 언어를 다 본다.
// CI에는 firefox만 있어서 데스크톱 firefox 창을 폰 크기로 줄여 본다. 안드로이드·아이폰
// 엔진으로 전체 화면을 찍는 건 `npm run check:phones` (CLAUDE.md 참고).

const SAVE = readFileSync(new URL('./fixtures/en-save.json', import.meta.url), 'utf-8');
test.use({ viewport: { width: 375, height: 667 } });

async function open(page: Page, lang: 'ko' | 'en') {
  await page.addInitScript(([l, s]) => {
    localStorage.setItem('dod_lang', l);
    localStorage.setItem('dod_save', s);
    for (const k of ['dod_rebrand_seen', 'dod_tut_combat']) localStorage.setItem(k, '1');
    localStorage.setItem('dod_pwa_dismiss', String(Date.now()));
  }, [lang, SAVE] as const);
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(900);
}

/** 옆으로 스크롤되지 않는지. */
const sideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const lang of ['ko', 'en'] as const) {
  test(`[${lang}] 제목이 메뉴 버튼에 가리지 않는다`, async ({ page }) => {
    await open(page, lang);
    const r = await page.evaluate(() => {
      const h = document.querySelector('.title-screen h1')!.getBoundingClientRect();
      const m = document.querySelector('.hb-toggle')!.getBoundingClientRect();
      return { overlap: h.top < m.bottom && h.left < m.right && h.bottom > m.top, h1Top: h.top, menuBottom: m.bottom };
    });
    expect(r.overlap, JSON.stringify(r)).toBe(false);
    expect(await sideScroll(page)).toBeLessThanOrEqual(1);
  });

  test(`[${lang}] 전투에서 손패와 적의 행동 예고가 보인다`, async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, lang);
    await page.getByRole('button', { name: /^(Continue|이어하기)$/ }).click();
    await page.waitForTimeout(800);
    expect(await enterCombat(page), '전투에 들어가지 못했다').toBe(true);
    await page.waitForTimeout(800);

    // 먼저 눌러서 한 장 낸다 (카드 → 적). 로그는 첫 행동 뒤에야 보이므로, 예고가
    // 가려지는지는 이 다음에 봐야 한다.
    const energyBefore = await page.locator('.energy-orb').first().textContent();
    const card = page.locator('.hand-cards .card.attack:not(.disabled)').first();
    if (await card.count()) {
      await card.click();
      await page.waitForTimeout(300);
      await page.locator('[data-enemy-uid]').first().click();
      await page.waitForTimeout(800);
      expect(await page.locator('.energy-orb').first().textContent(), '카드가 나가지 않았다').not.toBe(energyBefore);
    }

    const m = await page.evaluate(() => {
      const vh = window.innerHeight;
      const cards = [...document.querySelectorAll('.hand-cards .card')].map((c) => {
        const r = c.getBoundingClientRect();
        return Math.max(0, Math.min(r.bottom, vh) - r.top) / r.height;
      });
      const pileRows = new Set([...document.querySelectorAll('.pile-link')]
        .map((e) => Math.round(e.getBoundingClientRect().top))).size;
      // 예고 칸 가운데를 눌렀을 때 그 칸이 잡히는지 (로그·버튼이 덮고 있으면 다른 게 잡힌다)
      const covered = [...document.querySelectorAll<HTMLElement>('.intent')].filter((it) => {
        const r = it.getBoundingClientRect();
        for (const [fx, fy] of [[0.15, 0.5], [0.5, 0.5], [0.85, 0.5]]) {
          const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
          if (!hit || !it.contains(hit)) return true;
        }
        return false;
      }).map((it) => `${it.textContent} ← ${(() => {
        const r = it.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width * 0.15, r.top + r.height / 2);
        return hit ? hit.className || hit.tagName : 'none';
      })()}`);
      // 적 수와 상관없이: 예고는 위쪽 띠(로그·?·설정 버튼) 아래에서 시작해야 한다.
      // 적이 하나면 가운데라 안 겹쳐 보여도, 둘이면 왼쪽 적이 로그 밑에 깔린다.
      const band = Math.max(...['.combat-log', '.combat-help', '.combat-gear']
        .map((sel) => document.querySelector(sel))
        .filter((e): e is Element => !!e && getComputedStyle(e).display !== 'none')
        .map((e) => e.getBoundingClientRect().bottom), 0);
      const intentTops = [...document.querySelectorAll('.intent')].map((e) => e.getBoundingClientRect().top);
      // 적이 몇이든 성립해야 하는 약속: 적 영역의 윗여백이 그 띠를 비워 둔다.
      const top = document.querySelector('.combat-top')!;
      const reserved = top.getBoundingClientRect().top + parseFloat(getComputedStyle(top).paddingTop);
      return { cards, pileRows, covered, band, intentTops, reserved };
    });

    expect(m.cards.length).toBeGreaterThan(0);
    // 손패는 옆으로 밀어 넘기지만, 세로로는 카드 대부분이 화면 안에 있어야 한다.
    for (const [i, visible] of m.cards.entries()) {
      expect(visible, `${i + 1}번째 카드가 ${Math.round(visible * 100)}%만 보인다`).toBeGreaterThanOrEqual(0.85);
    }
    expect(m.pileRows, '덱·버림·소멸 버튼 줄 수').toBeLessThanOrEqual(2);
    expect(m.covered, '가려진 행동 예고').toEqual([]);
    for (const top of m.intentTops) expect(top, `예고(${top}px)가 위쪽 띠(${m.band}px) 안에 있다`).toBeGreaterThanOrEqual(m.band);
    expect(m.reserved, `적 영역 윗여백(${m.reserved}px)이 위쪽 띠(${m.band}px)보다 얕다`).toBeGreaterThanOrEqual(m.band - 1);
    expect(await sideScroll(page)).toBeLessThanOrEqual(1);

  });
}

// 2026-12-01: 적 2~3마리에 상태가 서너 개씩 붙으면 적이 세로로 쌓여(줄바꿈) 손패와 턴 종료 버튼이
// 화면 밖으로 사라졌다 (전투 화면은 스크롤이 안 된다). 실제 빌드에서는 전투 상태를 못 만지니,
// 들어간 전투의 적 칸을 복제하고 상태 칩을 붙여 붐비는 전투 모양을 만든다.
test('[en] 적 셋에 상태가 잔뜩 붙어도 손패와 턴 종료가 화면 안이다', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 'en');
  await page.getByRole('button', { name: /^Continue$/ }).click();
  await page.waitForTimeout(800);
  expect(await enterCombat(page), '전투에 들어가지 못했다').toBe(true);
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => {
    const row = document.querySelector('.enemies > div')!;
    const first = row.querySelector('.enemy')!;
    while (row.querySelectorAll('.enemy').length < 3) row.appendChild(first.cloneNode(true));
    const chips = ['st-vulnerable|Vulnerable 3 turns|3', 'st-poison|Poison 12 (Total 78)|12', 'st-weak|Weak 2 turns|2', 'st-burn|Burn 4 (Total 10)|4', 'st-strength|Strength 5|5'];
    for (const st of document.querySelectorAll('.enemy .statuses, .player-stats .statuses')) {
      for (const c of chips) {
        const [cls, full, short] = c.split('|');
        const d = document.createElement('div');
        d.className = `status debuff ${cls}`;
        d.innerHTML = `<span class="st-full">${full}</span><span class="st-short">${short}</span>`;
        st.appendChild(d);
      }
    }
    const vh = window.innerHeight;
    const vis = (e: Element) => { const r = e.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / r.height; };
    // 복제한 칸은 등장 애니메이션(translateY)이 처음부터 다시 돈다 — 변형을 안 타는 offsetTop으로 본다
    const enemyTops = [...document.querySelectorAll<HTMLElement>('.enemies .enemy')].map((e) => e.offsetTop);
    return {
      cards: [...document.querySelectorAll('.hand-cards .card')].map(vis),
      endTurn: vis(document.querySelector('.end-turn-btn')!),
      rows: new Set(enemyTops).size,
    };
  });
  expect(m.rows, '적이 한 줄에 서지 않고 쌓였다').toBe(1);
  expect(m.endTurn, '턴 종료 버튼이 화면 밖').toBeGreaterThanOrEqual(0.99);
  for (const [i, v] of m.cards.entries()) expect(v, `${i + 1}번째 카드가 ${Math.round(v * 100)}%만 보인다`).toBeGreaterThanOrEqual(0.85);
  expect(await sideScroll(page)).toBeLessThanOrEqual(1);
});

// 유물·상태 설명이 요소 가운데 위에 뜨는 CSS 말풍선이라 화면 왼쪽 끝 유물의 설명이 잘렸다.
test('[en] 더미 버튼이 턴 종료 옆 한 줄에 선다', async ({ page }) => {
  // 2026-12-01: 영어 "Deck: 5 · Discard: 0 · Exhaust: 0 · Deck"이 턴 종료 옆 171px에 안 들어가
  // 두 줄로 접혔다. 휴대폰에선 뽑을 더미 버튼을 숨기고(손패 옆 카드 더미가 같은 일) 여백을 줄였다.
  test.setTimeout(120_000);
  await open(page, 'en');
  await page.getByRole('button', { name: /^Continue$/ }).click();
  await page.waitForTimeout(800);
  expect(await enterCombat(page), '전투에 들어가지 못했다').toBe(true);
  await page.waitForTimeout(1500);
  const tops = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.pile-counts .pile-link')]
    .filter((e) => e.offsetWidth > 0).map((e) => `${e.textContent}@${e.offsetTop}`));
  expect(tops.length, tops.join(' ')).toBe(3);
  expect(new Set(tops.map((x) => x.split('@')[1])).size, tops.join(' ')).toBe(1);
});

test('낸 카드는 바로 날아가 사라진다 (고른 카드의 맥박이 남지 않는다)', async ({ page }) => {
  // 2026-12-01: 휴대폰에서 공격 카드를 고르고 적을 누르면, 고른 카드(.selected)의 무한 맥박 애니메이션이
  // 날아가는 복제본에 따라붙어 날아가는 애니메이션을 덮었다. 0.5초 동안 제자리에서 깜빡이는 잔상이 남았다.
  test.setTimeout(120_000);
  await open(page, 'en');
  await page.getByRole('button', { name: /^Continue$/ }).click();
  await page.waitForTimeout(800);
  expect(await enterCombat(page), '전투에 들어가지 못했다').toBe(true);
  await page.waitForTimeout(1500);
  const attack = page.locator('.hand-cards .card.attack:not(.disabled)').first();
  test.skip(!(await attack.count()), '손에 낼 수 있는 공격 카드가 없다');
  await attack.click();
  await page.waitForTimeout(250);
  // 첫 턴에 카드를 고르면(다시 그리기) 적 등장 연출이 처음부터 다시 돌았다 — 적이 사라졌다 떨어지며 나타났다.
  expect(await page.locator('.enemy.enemy-intro').count(), '카드를 고르자 적 등장 연출이 다시 돈다').toBe(0);
  await page.locator('[data-enemy-uid]:not(.dead)').first().click();
  const seen = await page.evaluate(() => new Promise<string[]>((res) => {
    const out: string[] = []; const t0 = performance.now();
    const tick = () => {
      for (const g of document.querySelectorAll('body > .card')) out.push(`${Math.round(performance.now() - t0)}:${getComputedStyle(g).animationName}`);
      if (performance.now() - t0 < 500) requestAnimationFrame(tick); else res(out);
    };
    tick();
  }));
  expect(seen.filter((x) => x.includes('mobile-selected-pulse')), seen.join(' ')).toEqual([]);
  // 0.4초가 지나면 복제본이 남아 있지 않다.
  expect(seen.filter((x) => Number(x.split(':')[0]) > 400), seen.join(' ')).toEqual([]);
});

test('[en] 화면 끝 유물 설명이 화면 안에 뜬다', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 'en');
  await page.getByRole('button', { name: /^Continue$/ }).click();
  await page.waitForTimeout(800);
  expect(await enterCombat(page), '전투에 들어가지 못했다').toBe(true);
  await page.waitForTimeout(1200);
  await page.locator('.relic-chip').first().hover();
  await page.waitForTimeout(200);
  const r = await page.evaluate(() => {
    const tip = document.querySelector('.float-tip');
    if (!tip || getComputedStyle(tip).display === 'none') return null;
    const b = tip.getBoundingClientRect();
    return { left: b.left, right: b.right, top: b.top, vw: window.innerWidth, over: tip.scrollWidth - tip.clientWidth };
  });
  expect(r, '설명이 안 떴다').not.toBeNull();
  expect(r!.left).toBeGreaterThanOrEqual(0);
  expect(r!.right).toBeLessThanOrEqual(r!.vw);
  expect(r!.top).toBeGreaterThanOrEqual(0);
  expect(r!.over, '글자가 상자 밖으로 넘친다').toBeLessThanOrEqual(1);

  // 손패 가로 스크롤은 설명을 닫지 않는다. 전투는 다시 그릴 때마다 손패 스크롤을 되돌리는데,
  // 그 scroll 이벤트가 방금 띄운 물약·유물 설명을 닫았다 (2026-12-01).
  await page.evaluate(() => {
    const hand = document.querySelector('.combat-bottom')!;
    hand.dispatchEvent(new Event('scroll'));
  });
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.float-tip')!).display), '손패 스크롤에 설명이 닫혔다').toBe('block');
});

// 휴대폰에서는 캐릭터 목록이 옆으로 넘기는 한 줄이 된다. 고를 때마다 화면을 통째로
// 다시 그려서, 뒤쪽 캐릭터를 누르면 목록이 맨 앞으로 튕겼다 (고른 캐릭터가 화면 밖으로 사라졌다).
test('캐릭터를 고르면 목록이 맨 앞으로 튕기지 않는다', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('dod_lang', 'ko');
    for (const k of ['dod_rebrand_seen', 'dod_tut_combat']) localStorage.setItem(k, '1');
    localStorage.setItem('dod_pwa_dismiss', String(Date.now()));
  });
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  const newGame = page.getByRole('button', { name: '새 게임 시작' });
  if (await newGame.count()) { await newGame.click(); await page.waitForTimeout(600); }
  const list = page.locator('.cs-list');
  await expect(list).toBeVisible();

  const items = page.locator('.cs-item');
  const last = items.last();
  await last.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const before = await list.evaluate((e) => e.scrollLeft);
  expect(before, '목록이 옆으로 넘어가지 않는다 (테스트 전제)').toBeGreaterThan(0);
  const name = (await last.locator('.cs-item-name').textContent())!;
  await last.click();
  await page.waitForTimeout(300);

  const after = await page.evaluate(() => {
    const l = document.querySelector('.cs-list')!.getBoundingClientRect();
    const a = document.querySelector('.cs-item--active')!.getBoundingClientRect();
    return { scrollLeft: document.querySelector('.cs-list')!.scrollLeft, inView: a.left >= l.left - 1 && a.right <= l.right + 1 };
  });
  await expect(page.locator('.cs-item--active .cs-item-name')).toHaveText(name);
  expect(after.inView, `고른 캐릭터가 목록 밖에 있다 (scrollLeft ${before} → ${after.scrollLeft})`).toBe(true);
});

// 같은 화면을 다시 그리면 바깥 상자가 새로 생겨 맨 위로 튕겼다. 설정 화면에서 언어를 바꾸면
// (맨 아래 버튼) 위로 올라가 버렸다. 2026-11-30에 화면 19개의 선택지를 두 단계 깊이까지
// 눌러 보며 찾았고, 나머지는 문제가 없었다.
test('설정에서 언어를 바꿔도 보던 자리에 남는다', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('dod_lang', 'ko');
    for (const k of ['dod_rebrand_seen', 'dod_tut_combat']) localStorage.setItem(k, '1');
    localStorage.setItem('dod_pwa_dismiss', String(Date.now()));
  });
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.locator('.hb-toggle').click();
  await page.getByRole('button', { name: /설정/ }).click();
  await page.waitForTimeout(500);
  const en = page.getByRole('button', { name: 'English' });
  await en.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const scrolled = () => page.evaluate(() =>
    Math.max(window.scrollY, ...[...document.querySelectorAll('#app, #app *')].map((e) => e.scrollTop)));
  const before = await scrolled();
  expect(before, '설정 화면이 휴대폰에서 스크롤되지 않는다 (테스트 전제)').toBeGreaterThan(20);
  await en.click();
  await page.waitForTimeout(400);
  await expect(page.getByRole('button', { name: '한국어' })).toBeInViewport();
  expect(await scrolled()).toBeGreaterThan(before - 20);
});

// 2026-12-01: 유물이 많으면 넓은 화면에서 에너지 원이 가로로 눌려 타원이 됐다(flex가 먼저 줄였다).
// 재다가 태블릿 폭(601~1024px)에서는 플레이어 줄이 접히지 않아 유물이 세로 한 줄로 쌓이고, 영어에서는
// 더미 버튼과 턴 종료가 화면 오른쪽 밖으로 나가는 것도 찾았다 (820px 영어는 유물 2개만 있어도).
for (const width of [820, 1280]) {
  test(`[en ${width}px] 유물이 많아도 에너지 원은 둥글고 턴 종료는 화면 안이다`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: width === 820 ? 1180 : 800 });
    await open(page, 'en');
    await page.getByRole('button', { name: /^Continue$/ }).click();
    await page.waitForTimeout(800);
    expect(await enterCombat(page), '전투에 들어가지 못했다').toBe(true);
    await page.waitForTimeout(1200);
    const m = await page.evaluate(() => {
      const bar = document.querySelector('.relic-bar')!;
      const chip = bar.querySelector('.relic-chip')!;
      while (bar.querySelectorAll('.relic-chip').length < 30) bar.appendChild(chip.cloneNode(true));
      const o = document.querySelector('.energy-orb')!.getBoundingClientRect();
      const e = document.querySelector('.end-turn-btn')!.getBoundingClientRect();
      const piles = [...document.querySelectorAll('.pile-link')].map((p) => p.getBoundingClientRect().right);
      return { w: o.width, h: o.height, endRight: e.right, pileRight: Math.max(...piles), vw: innerWidth };
    });
    expect(Math.abs(m.w - m.h), `에너지 원 ${m.w}×${m.h}`).toBeLessThan(1);
    expect(m.endRight, '턴 종료가 화면 밖').toBeLessThanOrEqual(m.vw);
    expect(m.pileRight, '더미 버튼이 화면 밖').toBeLessThanOrEqual(m.vw);
  });
}

// 2026-12-01: 세로가 짧은 넓은 화면(아이패드 가로 Safari 944×656, 노트북 창)에서 적 영역이 내용 높이만큼
// 버텨 손패가 화면 아래로 15px쯤 잘렸다. 위 붐비는 전투 테스트와 같은 식으로 적 셋에 상태를 붙여 본다.
test('[en 944×656] 세로가 짧은 넓은 화면에서도 손패가 다 보인다', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 944, height: 656 });
  await open(page, 'en');
  await page.getByRole('button', { name: /^Continue$/ }).click();
  await page.waitForTimeout(800);
  expect(await enterCombat(page), '전투에 들어가지 못했다').toBe(true);
  await page.waitForTimeout(1500);
  const m = await page.evaluate(async () => {
    const row = document.querySelector('.enemies > div')!;
    const first = row.querySelector('.enemy')!;
    while (row.querySelectorAll('.enemy').length < 3) row.appendChild(first.cloneNode(true));
    const chips = ['Vulnerable 3 turns', 'Poison 12 (Total 78)', 'Weak 2 turns', 'Burn 4 (Total 10)', 'Strength 5', 'Plating 4', 'Freeze 1 turn'];
    for (const st of document.querySelectorAll('.enemy .statuses')) {
      for (const c of chips) {
        const d = document.createElement('div');
        d.className = 'status debuff';
        d.innerHTML = `<span class="st-full">${c}</span><span class="st-short">1</span>`;
        st.appendChild(d);
      }
    }
    for (const a of document.getAnimations()) if (Number.isFinite(a.effect?.getComputedTiming?.().endTime)) a.finish();
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    const vh = window.innerHeight;
    const cards = [...document.querySelectorAll('.hand-cards .card')].map((e) => e.getBoundingClientRect().bottom);
    return { maxBottom: Math.max(...cards), vh, end: document.querySelector('.end-turn-btn')!.getBoundingClientRect().bottom };
  });
  expect(m.maxBottom, `손패 아래 끝 ${m.maxBottom}px, 화면 ${m.vh}px`).toBeLessThanOrEqual(m.vh + 1);
  expect(m.end).toBeLessThanOrEqual(m.vh);
});

// 2026-12-29: 시작 버튼이 직업 설명 끝에 있어 처음 온 사람이 내려야 찾았다(805px 자리). 스크롤하지 않아도 통째로 보여야 한다.
for (const lang of ['ko', 'en'] as const) {
  test(`[${lang}] 캐릭터 선택의 시작 버튼이 스크롤 없이 보인다`, async ({ page }) => {
    await page.addInitScript((l) => {
      localStorage.setItem('dod_lang', l);
      localStorage.setItem('dod_rebrand_seen', '1');
      localStorage.setItem('dod_pwa_dismiss', String(Date.now()));
    }, lang);
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForTimeout(900);
    await page.getByRole('button', { name: /^(새 게임 시작|New Game)/ }).click();
    const start = page.locator('button.cs-start-btn');
    await expect(start).toBeInViewport({ ratio: 0.99 });
    expect(await page.locator('.character-select-screen').evaluate((e) => e.scrollHeight - e.clientHeight), '설명이 화면보다 길다 (테스트 전제)').toBeGreaterThan(0);
    await page.locator('.character-select-screen').evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await expect(start).toBeInViewport({ ratio: 0.99 });
    expect(await sideScroll(page)).toBeLessThanOrEqual(1);
  });
}
