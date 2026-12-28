import { test, expect } from '@playwright/test';

// 계정 (2026-12-02): 처음 실행하면 계정 화면이 먼저 뜨고, "나중에"로 제목 화면에 간다.
// 제목 화면 왼쪽 위 계정 버튼으로 다시 연다. 실제 로그인은 Firebase를 거쳐서 여기서는 누르지 않는다
// (가짜 계정이 운영 Firebase에 생긴다) — 로그인 흐름은 src/ui/account-ui.test.ts가 가짜 Firebase로 본다.
// 다른 테스트는 계정 화면을 이미 본 것으로 시작한다(playwright.config storageState) — 여기만 빈 저장소로.
test.use({ storageState: { cookies: [], origins: [] } });

test('처음 실행: 계정 화면 → 나중에 → 제목, 계정 버튼으로 다시 연다', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('dod_rebrand_seen', '1'); });
  await page.goto('/', { waitUntil: 'load' });
  // 빈 저장소라 서비스워커가 처음 붙으면서 페이지를 한 번 다시 불러온다(main.ts) — 그 뒤에 누른다
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await expect(page.getByRole('button', { name: '게스트로 시작' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Google로 로그인/ })).toBeVisible();
  await page.getByRole('button', { name: '이메일로 로그인 / 가입' }).click();
  await expect(page.locator('input[type="email"]')).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();

  await page.waitForTimeout(400);
  await page.getByRole('button', { name: '나중에' }).click();
  await expect(page.getByRole('button', { name: /새 게임 시작/ })).toBeVisible();
  // 다시 들어와도 계정 화면은 한 번만
  await page.reload({ waitUntil: 'load' });
  await expect(page.getByRole('button', { name: /새 게임 시작/ })).toBeVisible();
  // 다시 불러온 직후엔 그림·동기화·광고가 뒤에서 들어오며 화면을 다시 그린다 — 사람처럼 잠깐 기다린다
  await page.waitForTimeout(1500);
  await page.locator('.title-account-btn').click();
  await expect(page.getByRole('button', { name: '게스트로 시작' })).toBeVisible();
  // 화면이 바뀐 직후 300ms는 탭을 막는다(router.ts holdTaps — 앞 화면의 탭이 새 화면에 떨어지지 않게).
  // 사람보다 빠른 테스트는 그 사이에 눌러 버려 가끔 안 먹었다.
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: '나중에' }).click();
  await expect(page.locator('.title-account-btn')).toContainText('로그인');
});

test.describe('영어 폰', () => {
  test.use({ locale: 'en-US' });
  test('처음 켜면 영어로 시작하고, 첫 화면에서 한국어로 바꿀 수 있다', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await expect(page.getByRole('button', { name: 'Later' })).toBeVisible();
    // 남는 한글은 언어 바꾸기 버튼의 "한국어"뿐
    expect((await page.locator('.account-screen').innerText()).replace('한국어', '')).not.toMatch(/[가-힣]/);
    await page.locator('.account-lang').click();
    await expect(page.getByRole('button', { name: '나중에' })).toBeVisible();
    await page.reload({ waitUntil: 'load' });
    await expect(page.getByRole('button', { name: '나중에' })).toBeVisible();
  });
});
