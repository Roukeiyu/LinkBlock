import { expect, test } from '@playwright/test';
import { dismissAvgIfOpen } from './story-flow';

test('the shore lesson waits until the story enters the puzzle and the island is chosen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#cover-stats-note')).toHaveText('第8关开放');
  await page.locator('#cover-stats').click();
  await expect(page.locator('#stats-list .stat-row')).toHaveCount(0);
  await expect(page.locator('#stats-points')).toContainText('第 8 关');
  await page.locator('#stats-close').click();

  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  await expect(page.locator('#avg-meta')).toContainText('初见');
  await expect(page.locator('#lesson')).toBeHidden();
  await page.locator('#avg-skip').click();
  await expect(page.locator('#avg')).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#lesson')).toBeHidden();
  await page.locator('#board').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await expect(page.locator('#lesson')).toBeVisible();
  await expect(page.locator('#lesson')).toContainText('岛岸');
  await expect(page.locator('#lesson')).toContainText('手机');
  await page.locator('#lesson-skip').click();
  await expect(page.locator('#lesson')).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('探索中');
  expect(errors).toEqual([]);
});

test('a save that already reached level 16 does not replay the lesson', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({
    version: 3, unlocked: 16, cleared: Array.from({ length: 15 }, (_, index) => index + 1),
  })));
  await page.goto('/');
  await page.locator('#menu-start').click();
  await dismissAvgIfOpen(page);
  await expect(page.locator('#level-title')).toContainText('第十六关');
  await page.locator('#board').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await expect(page.locator('#lesson')).toBeHidden();
  await page.locator('#open-stats').click();
  const labels = await page.locator('#stats-list .stat-row span').allTextContents();
  expect(labels).toEqual(['移速', '拾取范围', '道具持续时间', '冷却缩短', '镇杀']);
  await expect(page.locator('#stats-note')).toContainText('对局中不能重新分配');
  await expect(page.locator('#stats-list button:not([disabled])')).toHaveCount(0);
});
