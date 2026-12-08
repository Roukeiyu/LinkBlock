import { expect, test } from '@playwright/test';
import { dismissAvgIfOpen } from './story-flow';

test('the shore lesson waits until the story enters the puzzle and the island is chosen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#cover-stats')).toBeHidden();
  await expect(page.locator('#open-stats')).toBeHidden();
  await expect(page.locator('#menu-guide')).toHaveCount(0);
  await expect(page.locator('#title-screen')).not.toContainText('关卡攻略');
  await expect(page.locator('#menu-story')).toBeVisible();
  await page.locator('#menu-settings').click();
  await expect(page.locator('#menu-stats')).toBeHidden();
  await expect(page.locator('#clear-progress')).toBeVisible();
  await page.locator('#menu-settings').click();
  await expect(page.locator('#stats-dialog')).toBeHidden();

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
  await expect(page.locator('#open-stats')).toBeHidden();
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
  await page.locator('#level-settings').click();
  await page.locator('#open-system').click();
  await page.locator('#open-stats').click();
  const labels = await page.locator('#stats-list .stat-row span').allTextContents();
  expect(labels).toEqual(['移速', '拾取范围', '道具持续时间', '冷却缩短', '镇杀']);
  await expect(page.locator('#stats-note')).toContainText('对局中不能重新分配');
  await expect(page.locator('#stats-list button:not([disabled])')).toHaveCount(0);
});
