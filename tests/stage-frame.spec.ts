import { expect, test, type Page } from '@playwright/test';

const RATIO = 16 / 9;

function near(actual: number, expected: number, slack = 2) {
  expect(Math.abs(actual - expected), `expected ${actual} within ${slack} of ${expected}`).toBeLessThanOrEqual(slack);
}

async function box(page: Page, selector: string) {
  return page.locator(selector).evaluate(element => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      ratio: rect.width / rect.height,
      objectFit: style.objectFit,
      visibility: style.visibility,
    };
  });
}

async function openAvg(page: Page) {
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  await expect.poll(async () => page.locator('#avg-bg').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
}

test('desktop windows letterbox or pillarbox a 16:9 shell without stretching the AVG', async ({ page }) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 1600, height: 800 },
    { width: 1920, height: 1080 },
    { width: 900, height: 1100 },
  ]) {
    await page.setViewportSize(viewport);
    await openAvg(page);
    const shell = await box(page, '#app');
    const stage = await box(page, '#avg-stage');
    const bg = await box(page, '#avg-bg');
    const fitted = {
      width: Math.min(viewport.width, viewport.height * RATIO),
      height: Math.min(viewport.height, viewport.width / RATIO),
    };
    expect(shell.ratio, `${viewport.width}x${viewport.height}`).toBeCloseTo(RATIO, 2);
    near(shell.width, fitted.width);
    near(shell.height, fitted.height);
    near(shell.x, (viewport.width - fitted.width) / 2);
    near(shell.y, (viewport.height - fitted.height) / 2);
    near(stage.width, shell.width);
    near(stage.height, shell.height);
    expect(bg.objectFit).toBe('cover');
    near(bg.width, stage.width);
    near(bg.height, stage.height);
    const natural = await page.locator('#avg-bg').evaluate((image: HTMLImageElement) => image.naturalWidth / image.naturalHeight);
    expect(natural).toBeCloseTo(RATIO, 2);
    const figure = page.locator('#avg-figure');
    for (let i = 0; i < 6 && await figure.evaluate((image: HTMLImageElement) => image.hidden); i++) await page.locator('#avg-advance').click();
    await expect(figure).toBeVisible();
    const figureBox = await box(page, '#avg-figure');
    near(figureBox.x + figureBox.width / 2, stage.x + stage.width * 0.58, 8);
    await page.locator('#avg-hide').click();
    await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
    const hiddenBg = await box(page, '#avg-bg');
    expect(hiddenBg.visibility).not.toBe('hidden');
    near(hiddenBg.width, stage.width);
    near(hiddenBg.height, stage.height);
  }
});

test('desktop playfield stays inside the 16:9 shell at 3:2', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'] })));
  for (const viewport of [{ width: 1600, height: 900 }, { width: 1280, height: 800 }, { width: 900, height: 1100 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.locator('#menu-start').click();
    await expect(page.locator('#avg')).toBeHidden();
    await expect(page.locator('#title-screen')).toBeHidden();
    const shell = await box(page, '#app');
    const board = await box(page, '.board-shell');
    expect(shell.ratio, `${viewport.width}x${viewport.height}`).toBeCloseTo(RATIO, 2);
    expect(board.ratio).toBeCloseTo(3 / 2, 1);
    expect(board.width).toBeGreaterThan(240);
    expect(board.x).toBeGreaterThanOrEqual(shell.x - 1);
    expect(board.y).toBeGreaterThanOrEqual(shell.y - 1);
    expect(board.x + board.width).toBeLessThanOrEqual(shell.x + shell.width + 1);
    expect(board.y + board.height).toBeLessThanOrEqual(shell.y + shell.height + 1);
  }
});

test('portrait phones cover-crop the AVG and still show the background when dialogue is hidden', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAvg(page);
  const shell = await box(page, '#app');
  const stage = await box(page, '#avg-stage');
  const bg = await box(page, '#avg-bg');
  near(shell.width, 390);
  near(shell.height, 844);
  expect(shell.ratio).toBeLessThan(1);
  near(stage.width, shell.width);
  near(stage.height, shell.height);
  expect(bg.objectFit).toBe('cover');
  near(bg.width, stage.width);
  near(bg.height, stage.height);
  const figure = page.locator('#avg-figure');
  for (let i = 0; i < 6 && await figure.evaluate((image: HTMLImageElement) => image.hidden); i++) await page.locator('#avg-advance').click();
  await expect(figure).toBeVisible();
  const figureBox = await box(page, '#avg-figure');
  near(figureBox.x + figureBox.width / 2, stage.x + stage.width / 2, 8);
  await page.locator('#avg-hide').click();
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
  const hiddenBg = await box(page, '#avg-bg');
  expect(hiddenBg.visibility).not.toBe('hidden');
  near(hiddenBg.width, 390);
  near(hiddenBg.height, 844);
});

test('a landscape phone keeps the full-bleed stage instead of the desktop 16:9 bars', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openAvg(page);
  const shell = await box(page, '#app');
  const bg = await box(page, '#avg-bg');
  near(shell.width, 844);
  near(shell.height, 390);
  expect(Math.abs(shell.ratio - RATIO)).toBeGreaterThan(0.2);
  expect(bg.objectFit).toBe('cover');
  near(bg.width, shell.width);
  near(bg.height, shell.height);
  await page.locator('#avg-hide').click();
  const hiddenBg = await box(page, '#avg-bg');
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
  near(hiddenBg.width, 844);
  near(hiddenBg.height, 390);
});
