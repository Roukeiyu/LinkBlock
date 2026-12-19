import { expect, test, type Page } from '@playwright/test';
import { CHAPTER_GATE_MS } from '../src/avg/chapter-gate';

const CONTROLS = ['#avg-back', '#avg-log', '#avg-auto', '#avg-hide', '#avg-skip', '#avg-skip-all', '#avg-leave', '#avg-advance'] as const;

async function installWin(page: Page) {
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      window.storyWin = () => {
        game = new Game(20, 20, { enemies: [], boss: null, victory: { territoryPercent: 40 } });
        game.start(); game.move('down', true, 20);
      };` });
  });
}

async function winStage(page: Page) {
  await page.evaluate(() => (window as unknown as { storyWin: () => void }).storyWin());
  await page.clock.runFor(4000);
}

test('a chapter change shows a locked black card and does not rewind into the finished chapter', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await installWin(page);
  await page.goto('/');
  await page.clock.install();
  await page.locator('#menu-start').click();
  const story = page.locator('#avg');
  await expect(story).toBeVisible();
  await page.locator('#avg-skip').click();
  await expect(story).toBeHidden();
  await winStage(page);
  await expect(story).toBeVisible();
  const meta = page.locator('#avg-meta');
  const text = page.locator('#avg-text');
  await expect(meta).toContainText('解封');

  const first = await text.textContent();
  await page.locator('#avg-advance').click();
  await expect(text).not.toHaveText(first!);
  await page.locator('#avg-back').click();
  await expect(text).toHaveText(first!);

  await page.locator('#avg-skip').click();
  await expect(page.locator('#avg-chapter')).toBeHidden();
  await expect(meta).toContainText('临别');
  await page.locator('#avg-skip').click();
  await expect(story).toBeHidden();
  await winStage(page);
  await expect(story).toBeVisible();
  await expect(meta).toContainText('赠物');
  await page.locator('#avg-advance').click();
  await page.locator('#avg-back').click();
  await expect(meta).toContainText('赠物');
  const previous = (await text.textContent()) ?? '';

  await page.locator('#avg-skip').click();
  const card = page.locator('#avg-chapter');
  await expect(card).toBeVisible();
  await expect(page.locator('#avg-chapter-kicker')).toHaveText('下一章');
  await expect(page.locator('#avg-chapter-title')).toHaveText('第二章 · 沙漠神殿');
  await expect(page.locator('#avg-chapter-kind')).toHaveText('初见');
  await expect(story).toHaveClass(/is-chapter-gate/);
  await expect(story).toHaveAttribute('aria-busy', 'true');
  const cover = await card.evaluate(element => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      width: box.width,
      height: box.height,
      background: style.backgroundColor,
      opacity: style.opacity,
    };
  });
  expect(cover.background).toBe('rgb(0, 0, 0)');
  expect(Number(cover.opacity)).toBe(1);
  expect(cover.width).toBeGreaterThanOrEqual(1279);
  expect(cover.height).toBeGreaterThanOrEqual(719);
  for (const selector of CONTROLS) await expect(page.locator(selector)).toBeDisabled();
  await expect(text).toHaveText(previous);
  await expect(meta).toContainText('赠物');

  await card.click({ force: true });
  await page.locator('#avg-stage').evaluate(stage => (stage as HTMLElement).click());
  await page.locator('#avg-advance').click({ force: true });
  await page.locator('#avg-back').click({ force: true });
  await page.locator('#avg-skip').click({ force: true });
  await page.locator('#avg-leave').click({ force: true });
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyA');
  await page.keyboard.press('KeyL');
  await expect(text).toHaveText(previous);
  await expect(card).toBeVisible();
  await expect(page.locator('#title-screen')).toBeHidden();
  await page.screenshot({ path: '/opt/cursor/artifacts/avg-chapter-gate.png' });
  await expect(card).toBeVisible();
  for (const selector of CONTROLS) await expect(page.locator(selector)).toBeDisabled();

  await page.clock.runFor(CHAPTER_GATE_MS);
  await expect(card).toBeHidden();
  await expect(story).not.toHaveClass(/is-chapter-gate/);
  await expect(meta).toContainText('第二章 · 沙漠神殿');
  await expect(meta).toContainText('初见');
  await expect(meta).not.toContainText('赠物');
  const opening = (await text.textContent()) ?? '';
  expect(opening).not.toBe(previous);
  expect(opening.length).toBeGreaterThan(0);
  await expect(page.locator('#avg-back')).toBeDisabled();
  await page.locator('#avg-back').click({ force: true });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await expect(text).toHaveText(opening);
  await expect(meta).toContainText('初见');

  await page.locator('#avg-log').click();
  await expect(page.locator('#avg-log-panel')).toBeVisible();
  await expect(page.locator('#avg-log-list')).toContainText(opening.slice(0, 16));
  await expect(page.locator('#avg-log-list')).not.toContainText(previous.slice(0, 16));
  await page.locator('#avg-log-close').click();

  await page.locator('#avg-advance').click();
  await expect(text).not.toHaveText(opening);
  await expect(page.locator('#avg-back')).toBeEnabled();
  await page.locator('#avg-back').click();
  await expect(text).toHaveText(opening);
  await expect(meta).toContainText('沙漠神殿');
  await expect(meta).not.toContainText('解封');
});
