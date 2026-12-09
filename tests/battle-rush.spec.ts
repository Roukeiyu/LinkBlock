import { expect, test, type Page } from '@playwright/test';

async function skipOpening(page: Page) {
  await expect(page.locator('#avg')).toBeVisible();
  await page.locator('#avg-skip').click();
}

async function expectRushThenBoard(page: Page) {
  await expect(page.locator('#avg')).toBeHidden();
  await expect(page.locator('#battle-rush')).toBeVisible();
  await expect(page.locator('#battle-rush')).toHaveClass(/is-on/);
  await expect(page.locator('.game-main')).toHaveClass(/is-battle-rush/);
  await expect(page.locator('#battle-rush')).toBeHidden({ timeout: 1200 });
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#title-screen')).toBeHidden();
}

/** Assert while a real rush would still be on screen (~0.42s). */
async function expectNoRush(page: Page) {
  await expect(page.locator('#battle-rush')).toBeHidden();
  await expect(page.locator('#battle-rush')).not.toHaveClass(/is-on/);
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);
}

test('the AVG handoff plays the battle rush and lands on the board', async ({ page }) => {
  await page.goto('/');
  await page.locator('#menu-start').click();
  await skipOpening(page);
  await expectRushThenBoard(page);
});

test('reduced motion skips the rush on the AVG handoff', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#menu-start').click();
  await skipOpening(page);
  await expect(page.locator('#avg')).toBeHidden();
  await expectNoRush(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
});

test('restart from the board does not play the rush', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'] }));
    localStorage.setItem('linkblock.fenglin.tutorial', JSON.stringify({ seen: [1] }));
  });
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expectNoRush(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#title-screen')).toBeHidden();

  await page.locator('#level-settings').click();
  await expect(page.locator('#state-label')).toHaveText('已暂停');
  await expect(page.locator('#restart')).toContainText('重新开始');
  await page.locator('#restart').click();
  await expectNoRush(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');

  await page.keyboard.press('KeyR');
  await expectNoRush(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
});

test('retry from the result screen does not play the rush', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'] }));
    localStorage.setItem('linkblock.fenglin.tutorial', JSON.stringify({ seen: [1] }));
  });
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: `${await response.text()}
        window.loseRun = () => { game.lives = 0; game.phase = 'lost'; sync(); };`,
    });
  });
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expectNoRush(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.evaluate(() => (window as unknown as { loseRun(): void }).loseRun());
  await expect(page.locator('#state-label')).toHaveText('本次探索结束');
  await expect(page.locator('#primary')).toContainText('重新挑战');
  await page.locator('#primary').click();
  await expectNoRush(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
});
