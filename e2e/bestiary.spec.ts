import { test, expect } from '@playwright/test';
import { startRunInCombat, fightToEnd, readStorage, dismissNotices } from './helpers';

// 실제 전투를 끝까지 돌린다. 맵·적 조합·뽑기가 전부 랜덤이라 40초에 끝날 때도,
// 6분 가까이 갈 때도 있다. 그래서 CI에서는 빼고(@slow) 손으로 돌린다:
//   npm run test:e2e
// 여기서 보는 "승리 → 도감 기록" 배선 중 기록 로직 자체는
// src/progression.test.ts의 '도감' 묶음이 유닛으로 덮고 있다.
test('적을 쓰러뜨리면 도감에 처치 기록이 남는다', { tag: '@slow' }, async ({ page }) => {
  expect(await startRunInCombat(page), '세 번 시도했는데 전투 노드를 못 찾음').toBe(true);

  const before = await readStorage(page, 'dod_codex');
  expect(before?.enemies ?? {}).toEqual({});

  await fightToEnd(page);
  await expect(page.getByText('승리!')).toBeVisible();

  const after = await readStorage(page, 'dod_codex');
  const kills = after?.enemies ?? {};
  expect(Object.keys(kills).length, '처치한 적이 기록되지 않음').toBeGreaterThan(0);
  for (const n of Object.values(kills)) expect(n).toBeGreaterThan(0);

  // 기존 카드·유물 기록이 날아가지 않아야 한다 (CODEX_VERSION을 올리면 깨진다)
  expect(Array.isArray(after.cards)).toBe(true);
  expect(Array.isArray(after.relics)).toBe(true);
});

// 적 수는 src/content/enemies.ts의 ENEMY_DEFS 전부다 — e2e는 dod_all_content로 출시 일정을 다 열고 돈다
// (achievements.ts totalEnemies()의 다 연 값, progression.test가 맞춘다). 적을 추가하면 여기도 바꾼다.
// 2026-11-30: 53 → 58 → 61. 2026-12-09: 10주차 새 적 10(불려 나오는 점액 새끼 포함) → 71. 시계탑 파수꾼(10주차 보스) → 72. 2026-12-21 보물 고블린 → 73. 2026-12-24 전장 물체 넷 → 77. 2026-12-30 갈림길 일곱·4챕터 다섯 → 89.
const TOTAL_ENEMIES = 89;

test('도감 적 탭이 전체 적을 보여준다', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await dismissNotices(page);
  await page.locator('button', { hasText: '☰' }).first().click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /도감/ }).first().click();
  await page.waitForTimeout(800);

  await page.locator('.codex-tab', { hasText: '적' }).first().click();
  await page.waitForTimeout(500);

  await expect(page.locator('.codex-relic-slot')).toHaveCount(TOTAL_ENEMIES);
  await expect(page.locator('.codex-stats')).toContainText(`/ ${TOTAL_ENEMIES}`);
});

test('제목 화면에서 칭호와 카드 프레임을 고를 수 있다', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await dismissNotices(page);

  // 아무것도 달성하지 않은 상태 → 칭호는 전부 잠겨 있어야 한다
  const titleSelect = page.locator('select.frame-select');
  await expect(titleSelect).toHaveCount(1);
  const enabled = await titleSelect.locator('option:not(:disabled)').allTextContents();
  expect(enabled).toEqual(['칭호 없음']);

  // 카드 프레임은 뒷면 격자 창에서 고른다. 처음엔 기본만 열려 있고 잠긴 칸은 눌러도 안 바뀐다.
  await page.locator('.frame-open-btn').click();
  // 프레임 수는 늘어난다(2026-12-02 첨탑·정점) — 개수를 손으로 적지 않고 처음과 끝, 새 칸만 본다
  await expect(page.locator('.frame-tile[data-frame="default"]')).toHaveCount(1);
  await expect(page.locator('.frame-tile[data-frame="mythic"]')).toHaveCount(1);
  await expect(page.locator('.frame-tile[data-frame="spire"].locked')).toHaveCount(1);
  await expect(page.locator('.frame-tile:not(.locked)')).toHaveCount(1);
  // 잠긴 칸은 aria-disabled라 Playwright가 풀리길 기다린다 — 그래도 눌러 보려고 force
  await page.locator('.frame-tile[data-frame="celestial"]').click({ force: true });
  await expect(page.locator('.frame-picker-overlay')).toHaveCount(1);
  await page.locator('.frame-tile[data-frame="default"]').click();
  await expect(page.locator('.frame-picker-overlay')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('dod_card_frame'))).toBe('default');
});
