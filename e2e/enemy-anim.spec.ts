import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { enterCombat } from './helpers';

// 전투 화면에서 적 아이콘 프레임이 실제로 바뀌는지 본다.
// 프레임은 art-shapes.ts F()가 넣은 <g class="af afN-k">를 style.css 키프레임이 차례로 켠다.
// 선택자나 키프레임 이름이 어긋나면 에러 없이 첫 프레임에 멈춰 있기만 해서 눈으로는 놓치기 쉽다.
// 움직임 줄이기 설정에서는 멈춰 있어야 한다.

const SAVE = readFileSync(new URL('./fixtures/en-save.json', import.meta.url), 'utf-8');
test.use({ viewport: { width: 375, height: 667 } });

async function openCombat(page: Page) {
  await page.addInitScript((s) => {
    localStorage.setItem('dod_lang', 'ko');
    localStorage.setItem('dod_save', s);
    for (const k of ['dod_rebrand_seen', 'dod_tut_combat']) localStorage.setItem(k, '1');
    localStorage.setItem('dod_pwa_dismiss', String(Date.now()));
  }, SAVE);
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: '이어하기' }).click();
  await page.waitForTimeout(800);
  expect(await enterCombat(page), '전투에 들어가지 못했다').toBe(true);
  await page.waitForTimeout(600);
}

/** 0.15초 간격으로 첫 적 아이콘의 보이는 프레임 번호를 모은다. */
async function sampleFrames(page: Page): Promise<string[]> {
  const seen: string[] = [];
  for (let i = 0; i < 12; i++) {
    seen.push(await page.evaluate(() => {
      const gs = [...document.querySelectorAll<SVGGElement>('.enemy-art .af')];
      return gs.filter((g) => getComputedStyle(g).visibility === 'visible').map((g) => g.getAttribute('class')).join(' ');
    }));
    await page.waitForTimeout(150);
  }
  return seen;
}

test('전투에서 적 아이콘 프레임이 돈다', async ({ page }) => {
  test.setTimeout(120_000);
  await openCombat(page);
  const seen = await sampleFrames(page);
  expect(seen[0], '프레임 조각이 없다').not.toBe('');
  expect(new Set(seen).size, seen.join(' | ')).toBeGreaterThan(1);
  if (process.env.ANIM_SHOTS) {
    for (let i = 0; i < 4; i++) {
      await page.screenshot({ path: `${process.env.ANIM_SHOTS}/combat-${i}.png` });
      await page.waitForTimeout(300);
    }
  }
});

test('움직임 줄이기에서는 첫 프레임에 멈춘다', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCombat(page);
  const seen = await sampleFrames(page);
  expect(new Set(seen).size, seen.join(' | ')).toBe(1);
  const frames = seen[0].split(' ').filter((c) => /^af\d-\d$/.test(c));
  expect(frames.length).toBeGreaterThan(0);
  expect(frames.every((c) => c.endsWith('-0')), seen[0]).toBe(true);
});
