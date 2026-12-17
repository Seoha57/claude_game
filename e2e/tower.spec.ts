import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dismissNotices } from './helpers';

// 시련의 탑 (2026-12-02): 제목 → 시련의 탑 → 저장한 덱 고르기 → 1단계 → 1층 전투 (2026-12-09 15층·층 규칙).
// 저장 덱은 무한 던전 픽스처(게임을 깬 검사 런)에서 그대로 떠서 넣는다.
const run = JSON.parse(readFileSync(new URL('./fixtures/endless-save.json', import.meta.url), 'utf-8')).runState;
const deck = {
  id: 'e2e-deck', cls: run.characterClass,
  cards: run.player.deck.map(({ defId, upgraded, bonusDamage }: Record<string, unknown>) => ({ defId, upgraded, bonusDamage })),
  relics: run.player.relics, maxHp: run.player.maxHp, maxEnergy: run.player.maxEnergy,
  ascension: 0, savedAt: 0,
};

test('시련의 탑 — 저장한 덱으로 1단계를 시작해 첫 전투에 들어간다', async ({ page }) => {
  await page.addInitScript((d) => {
    localStorage.setItem('dod_saved_decks', JSON.stringify([null, d, null]));
    // 시련의 탑은 A3을 깨야 열린다 (src/mode-unlocks.ts)
    localStorage.setItem('dod_stats', JSON.stringify({ version: 1, perCharacter: { gunner: { bestAscension: 3 } } }));
  }, deck);
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await dismissNotices(page);

  await page.getByRole('button', { name: /시련의 탑/ }).click();
  await page.waitForTimeout(400);
  await expect(page.locator('.tower-deck')).toHaveCount(3);
  await expect(page.locator('.tower-deck.selected')).toContainText('검사');
  await expect(page.locator('.tower-level-num')).toHaveText('1단계');
  // 아직 1단계도 안 깼으니 올릴 수 없다
  await expect(page.locator('.tower-level-btn').last()).toBeDisabled();

  // 층 구성(규칙·보스)을 펼쳐 볼 수 있다 — 15층, 보스 셋
  await page.locator('.tower-plan summary').click();
  await expect(page.locator('.tower-plan-row')).toHaveCount(15);
  await expect(page.locator('.tower-plan-row.boss')).toHaveCount(3);
  await page.locator('.tower-start-btn').click();
  await page.waitForTimeout(500);
  await expect(page.getByRole('heading', { name: /시련의 탑 · 1단계/ })).toBeVisible();
  // 1층 규칙을 미리 알려 준다
  await expect(page.locator('.tower-floor-note')).toContainText('층 규칙');
  // 1층은 갈림길 (2026-12-17): 평탄한 길·험한 길 버튼 둘, 평탄한 길로 들어간다
  await expect(page.locator('.tower-path-btn')).toHaveCount(2);
  await expect(page.locator('.tower-path-btn.risky')).toContainText('험한 길');
  await page.locator('.tower-path-btn.safe').click();
  await page.waitForTimeout(1200);
  await expect(page.locator('.combat-screen')).toBeVisible();
  // 저장한 덱 그대로 — 유물 수가 같다
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dod_save') ?? 'null')?.runState?.player?.relics?.length ?? null))
    .toBe(deck.relics.length);
});
