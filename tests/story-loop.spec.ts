import { expect, test, type Page } from '@playwright/test';

async function installWin(page: Page) {
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      window.storyWin = () => {
        game = new Game(20, 20, { enemies: [], boss: null, victory: { territoryPercent: 40 } });
        game.start(); game.move('down', true, 20);
      };
      window.storyLose = () => {
        game.protection = 0; game.lives = 1; game.hit();
      };` });
  });
}

async function skipAvg(page: Page) {
  const story = page.locator('#avg');
  const skipAll = page.locator('#avg-skip-all');
  if (await skipAll.isVisible()) await skipAll.click();
  else await page.locator('#avg-skip').click();
  await expect(story).toBeHidden();
}

test('a new level opens on its chapter, then a clear walks into the next one', async ({ page }) => {
  await installWin(page);
  await page.goto('/');
  await page.clock.install();
  await page.locator('#menu-start').click();
  const story = page.locator('#avg');
  await expect(story).toBeVisible();
  await expect(page.locator('#avg-meta')).toContainText('初见');
  await expect(page.locator('#avg-skip-all')).toBeHidden();
  await page.locator('#avg-skip').click();
  await expect(story).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.evaluate(() => (window as unknown as { storyWin: () => void }).storyWin());
  await page.clock.runFor(4000);
  await expect(story).toBeVisible();
  await expect(page.locator('#avg-meta')).toContainText('通关解封');
  await expect(page.locator('#avg-skip-all')).toBeVisible();
  await skipAvg(page);
  await expect(page.locator('#level-title')).toContainText('第二关');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#next-level')).toBeHidden();
});

test('choices wait for a click, skip uses the default, and the journal can choose again', async ({ page }) => {
  await installWin(page);
  await page.goto('/');
  await page.clock.install();
  await page.locator('#menu-start').click();
  const story = page.locator('#avg');
  await expect(story).toBeVisible();
  const choices = page.locator('#avg-choices button');
  for (let i = 0; i < 40 && !(await choices.first().isVisible()); i++) await page.locator('#avg-advance').click();
  await expect(choices).toHaveCount(2);
  const prompt = await page.locator('#avg-text').textContent();
  await page.locator('#avg-auto').click();
  await page.clock.runFor(5000);
  await expect(page.locator('#avg-text')).toHaveText(prompt!);
  await expect(choices.first()).toBeVisible();
  await choices.nth(1).click();
  await expect(page.locator('#avg-text')).not.toHaveText(prompt!);
  await expect(page.locator('#avg-figure')).toHaveAttribute('data-expression', 'soft');
  await page.locator('#avg-advance').click();
  await expect(page.locator('#avg-text')).not.toHaveText(prompt!);
  await skipAvg(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.evaluate(() => (window as unknown as { storyWin: () => void }).storyWin());
  await page.clock.runFor(4000);
  await skipAvg(page);
  await page.locator('#home').click();
  await page.locator('#menu-story').click();
  await page.locator('#story-list button[data-level="1"][data-kind="opening"]').click();
  await expect(story).toBeVisible();
  for (let i = 0; i < 40 && !(await choices.first().isVisible()); i++) await page.locator('#avg-advance').click();
  await expect(choices.first()).toBeVisible();
  await choices.first().click();
  await expect(page.locator('#avg-text')).not.toHaveText(prompt!);
  await page.locator('#avg-leave').click();
  await expect(page.locator('#title-screen')).toBeVisible();
  await expect(story).toBeHidden();
});

test('failing a level does not replay the opening, and return does not trap the player', async ({ page }) => {
  await installWin(page);
  await page.goto('/');
  await page.clock.install();
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  await page.locator('#avg-leave').click();
  await expect(page.locator('#title-screen')).toBeVisible();
  await expect(page.locator('#avg')).toBeHidden();
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg-meta')).toContainText('初见');
  await page.locator('#avg-skip').click();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.keyboard.press('Space');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await page.evaluate(() => (window as unknown as { storyLose: () => void }).storyLose());
  await expect(page.locator('#overlay-title')).toHaveText('下一次，再远一点。');
  await page.locator('#primary').click();
  await expect(page.locator('#avg')).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
});

test('level 20 still ends on the existing campaign settlement', async ({ page }) => {
  await installWin(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({
    version: 3, unlocked: 20, cleared: Array.from({ length: 19 }, (_, index) => index + 1),
  })));
  await page.reload();
  await page.clock.install();
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg-meta')).toContainText('第二十关');
  await expect(page.locator('#avg-meta')).toContainText('初见');
  await page.locator('#avg-skip').click();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.evaluate(() => (window as unknown as { storyWin: () => void }).storyWin());
  await page.clock.runFor(4000);
  await expect(page.locator('#avg')).toBeVisible();
  await skipAvg(page);
  await expect(page.locator('#next-level')).toBeHidden();
  await expect(page.locator('#overlay-title')).toHaveText('20 关都解开了。');
  await expect(page.locator('#primary')).toContainText('从第一关再来');
});
