import { expect, test, type Page } from '@playwright/test';

async function skipOpeningIntoLevel(page: Page) {
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  await expect(page.locator('#battle-rush')).toBeHidden();
  await page.locator('#avg-skip').click();
}

async function armRushWatch(page: Page) {
  await page.evaluate(() => {
    const rush = document.querySelector<HTMLElement>('#battle-rush')!;
    const stage = document.querySelector<HTMLElement>('.game-main')!;
    const played = () => !rush.hidden || rush.classList.contains('is-on') || stage.classList.contains('is-battle-rush');
    const flag = window as Window & { __rushPlayed?: boolean };
    flag.__rushPlayed = played();
    const mark = () => { if (played()) flag.__rushPlayed = true; };
    new MutationObserver(mark).observe(rush, { attributes: true, attributeFilter: ['class', 'hidden'] });
    new MutationObserver(mark).observe(stage, { attributes: true, attributeFilter: ['class'] });
  });
}

function rushPlayed(page: Page) {
  return page.evaluate(() => Boolean((window as Window & { __rushPlayed?: boolean }).__rushPlayed));
}

test('the AVG handoff plays the rush and lands on the board', async ({ page }) => {
  await skipOpeningIntoLevel(page);
  await expect(page.locator('#battle-rush')).toBeVisible();
  await expect(page.locator('#battle-rush')).toHaveClass(/is-on/);
  await expect(page.locator('.game-main')).toHaveClass(/is-battle-rush/);
  await expect(page.locator('#avg')).toBeHidden();
  await expect(page.locator('#battle-rush')).toBeHidden({ timeout: 1200 });
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#title-screen')).toBeHidden();
});

test('a victory AVG handoff into the next level plays the rush', async ({ page }) => {
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      window.storyWin = () => {
        game = new Game(20, 20, { enemies: [], boss: null, victory: { territoryPercent: 40 } });
        game.start(); game.move('down', true, 20);
      };` });
  });
  await skipOpeningIntoLevel(page);
  await expect(page.locator('#battle-rush')).toBeHidden({ timeout: 1200 });
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.evaluate(() => (window as unknown as { storyWin: () => void }).storyWin());
  await expect(page.locator('#avg')).toBeVisible({ timeout: 4000 });
  const skipAll = page.locator('#avg-skip-all');
  if (await skipAll.isVisible()) await skipAll.click();
  else await page.locator('#avg-skip').click();
  await expect(page.locator('#battle-rush')).toBeVisible();
  await expect(page.locator('#battle-rush')).toHaveClass(/is-on/);
  await expect(page.locator('.game-main')).toHaveClass(/is-battle-rush/);
  await expect(page.locator('#level-title')).toContainText('第二关');
  await expect(page.locator('#battle-rush')).toBeHidden({ timeout: 1200 });
  await expect(page.locator('#state-label')).toHaveText('选择起点');
});

test('reduced motion skips the rush on the AVG handoff', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipOpeningIntoLevel(page);
  await expect(page.locator('#battle-rush')).toBeHidden();
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#avg')).toBeHidden();
});

test('restart from the board does not play the rush', async ({ page }) => {
  await skipOpeningIntoLevel(page);
  await expect(page.locator('#battle-rush')).toBeVisible();
  await page.keyboard.press('KeyR');
  await expect(page.locator('#battle-rush')).toBeHidden();
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.waitForTimeout(500);
  await expect(page.locator('#battle-rush')).toBeHidden();
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);

  await page.locator('#level-settings').click();
  await expect(page.locator('#state-label')).toHaveText('已暂停');
  await expect(page.locator('#restart')).toContainText('重新开始');
  await armRushWatch(page);
  await page.locator('#restart').click();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.waitForTimeout(500);
  expect(await rushPlayed(page)).toBe(false);
  await expect(page.locator('#battle-rush')).toBeHidden();
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);
});

test('retry from the result screen does not play the rush', async ({ page }) => {
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      window.storyLose = () => { game.protection = 0; game.lives = 1; game.hit(); };` });
  });
  await skipOpeningIntoLevel(page);
  await expect(page.locator('#battle-rush')).toBeHidden({ timeout: 1200 });
  await page.locator('#board').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await page.evaluate(() => (window as unknown as { storyLose: () => void }).storyLose());
  await expect(page.locator('#primary')).toContainText('重新挑战');
  await armRushWatch(page);
  await page.locator('#primary').click();
  await expect(page.locator('#avg')).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.waitForTimeout(500);
  expect(await rushPlayed(page)).toBe(false);
  await expect(page.locator('#battle-rush')).toBeHidden();
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);
});

test('menu start and level select skip the rush when the opening was already seen', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'] })));
  await page.goto('/');
  await armRushWatch(page);
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.waitForTimeout(500);
  expect(await rushPlayed(page)).toBe(false);
  await expect(page.locator('#battle-rush')).toBeHidden();

  await page.locator('#home').click();
  await expect(page.locator('#title-screen')).toBeVisible();
  await armRushWatch(page);
  await page.locator('#menu-levels').click();
  await page.locator('#level-list button[data-level="1"]').click();
  await expect(page.locator('#avg')).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.waitForTimeout(500);
  expect(await rushPlayed(page)).toBe(false);
  await expect(page.locator('#battle-rush')).toBeHidden();
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);
});
