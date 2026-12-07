import { expect, type Page } from '@playwright/test';

/** Skip the scene on screen, or every queued scene when skip-all is available. */
export async function dismissAvg(page: Page) {
  const story = page.locator('#avg');
  await expect(story).toBeVisible();
  const skipAll = page.locator('#avg-skip-all');
  if (await skipAll.isVisible()) await skipAll.click();
  else await page.locator('#avg-skip').click();
  await expect(story).toBeHidden();
}

/** Gameplay tests that are not about the story still have to leave an opening. */
export async function dismissAvgIfOpen(page: Page) {
  if (await page.locator('#avg').isVisible()) await dismissAvg(page);
}
