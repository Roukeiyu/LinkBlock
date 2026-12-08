import { expect, test, type Page } from '@playwright/test';
import type { Game } from '../src/engine';
import { RANGE_PER_POINT, SPEED_PER_POINT, STATS_KEY } from '../src/stats';
import { dismissAvgIfOpen } from './story-flow';

declare global { interface Window { battle: () => Game } }

const LOCKED_NOTE = '对局中不能重新分配，返回封面后可调整';

function rank(page: Page, label: string) {
  return page.locator('#stats-list .stat-row', { hasText: label }).locator('b');
}
function saved(page: Page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), STATS_KEY);
}
function modifiers(page: Page) {
  return page.evaluate(() => window.battle().modifiers);
}

test('in-run allocation is fixed, the cover can change the save, and the next run uses it', async ({ page }) => {
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nwindow.battle = () => game;` });
  });
  await page.addInitScript(() => {
    localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 8, cleared: [1] }));
    localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({ clear: true, ninety: true, perfect: true }));
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.install();
  await page.goto('/');
  await expect(page.locator('#cover-stats-note')).toHaveText('还可分配 3 点');
  await expect(page.locator('#combat-guide')).toContainText(LOCKED_NOTE);
  await expect(page.locator('#combat-guide')).not.toContainText('随时');
  await expect(page.locator('#stats-note')).not.toContainText('随时');

  await page.locator('#cover-stats').click();
  await expect(page.locator('#stats-note')).toContainText('可在封面调整');
  await expect(page.locator('#stats-note')).not.toContainText(LOCKED_NOTE);
  await expect(page.locator('#stats-points')).toHaveText('已获得 3 点 · 还可分配 3 点');
  await page.locator('#stats-list button[data-stat="speed"][data-delta="1"]').click();
  await expect(rank(page, '移速')).toHaveText('1');
  await expect(page.locator('#stats-close')).toBeVisible();
  await page.locator('#stats-close').click();
  expect(await saved(page)).toMatchObject({ speed: 1, range: 0, slay: 0 });

  await page.locator('#menu-settings').click();
  await page.locator('#menu-stats').click();
  await expect(page.locator('#stats-list button[data-stat="range"][data-delta="1"]')).toBeEnabled();
  await page.locator('#stats-list button[data-stat="range"][data-delta="1"]').click();
  await expect(rank(page, '拾取范围')).toHaveText('1');
  await page.locator('#stats-close').click();
  await page.locator('#menu-settings').click();
  await expect(page.locator('#menu-settings-panel')).toBeHidden();
  expect(await saved(page)).toMatchObject({ speed: 1, range: 1, slay: 0 });

  await page.locator('#menu-start').click();
  await dismissAvgIfOpen(page);
  await expect(page.locator('#level-title')).toContainText('第八关');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect.poll(() => modifiers(page)).toMatchObject({ speed: 1 + SPEED_PER_POINT, range: RANGE_PER_POINT, slay: 0 });

  await page.locator('#level-settings').click();
  await page.locator('#open-system').click();
  await page.locator('#open-stats').click();
  await expect(page.locator('#state-label')).toHaveText('已暂停');
  await expect(page.locator('#stats-note')).toContainText(LOCKED_NOTE);
  await expect(page.locator('#stats-points')).toHaveText('已获得 3 点 · 本局已分配 2 点');
  await expect(rank(page, '移速')).toHaveText('1');
  await expect(page.locator('#stats-list button:not([disabled])')).toHaveCount(0);
  const lockedSave = await page.evaluate(key => localStorage.getItem(key), STATS_KEY);
  await page.locator('#stats-list button[data-stat="speed"][data-delta="1"]').evaluate(button => {
    button.removeAttribute('disabled');
    button.click();
  });
  expect(await page.evaluate(key => localStorage.getItem(key), STATS_KEY)).toBe(lockedSave);
  await expect(rank(page, '移速')).toHaveText('1');
  expect(await modifiers(page)).toMatchObject({ speed: 1 + SPEED_PER_POINT, range: RANGE_PER_POINT });
  await page.locator('#stats-close').click();

  await page.keyboard.press('KeyP');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.locator('#board').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await page.locator('#level-settings').click();
  await page.locator('#open-system').click();
  await page.locator('#open-stats').click();
  await expect(page.locator('#stats-note')).toContainText(LOCKED_NOTE);
  await expect(page.locator('#stats-list button:not([disabled])')).toHaveCount(0);
  await expect(rank(page, '移速')).toHaveText('1');
  await page.locator('#stats-close').click();
  await page.locator('#back-menu').click();
  await expect(page.locator('#title-screen')).toBeVisible();
  await page.locator('#menu-settings').click();
  await page.locator('#menu-stats').click();
  await expect(page.locator('#stats-note')).toContainText(LOCKED_NOTE);
  await expect(page.locator('#stats-list button:not([disabled])')).toHaveCount(0);
  await expect(rank(page, '移速')).toHaveText('1');
  await page.locator('#stats-close').click();

  await page.locator('#cover-stats').click();
  await expect(page.locator('#stats-note')).toContainText('下一局');
  await expect(page.locator('#stats-list button[data-stat="speed"][data-delta="1"]')).toBeEnabled();
  await page.locator('#stats-list button[data-stat="speed"][data-delta="1"]').click();
  await expect(rank(page, '移速')).toHaveText('2');
  await page.locator('#stats-close').click();
  expect(await saved(page)).toMatchObject({ speed: 2, range: 1, slay: 0 });
  expect(await modifiers(page)).toMatchObject({ speed: 1 + SPEED_PER_POINT, range: RANGE_PER_POINT });
  await expect(page.locator('#cover-stats-note')).toHaveText('还可分配 0 点');

  await page.locator('#menu-stats').click();
  await expect(rank(page, '移速')).toHaveText('1');
  await expect(page.locator('#stats-list button:not([disabled])')).toHaveCount(0);
  await page.locator('#stats-close').click();

  await page.locator('#menu-start').click();
  await expect(page.locator('#title-screen')).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('探索中');
  expect(await modifiers(page)).toMatchObject({ speed: 1 + SPEED_PER_POINT, range: RANGE_PER_POINT });
  await page.locator('#level-settings').click();
  await page.locator('#open-system').click();
  await page.locator('#open-stats').click();
  await expect(rank(page, '移速')).toHaveText('1');
  await expect(page.locator('#stats-note')).toContainText(LOCKED_NOTE);
  await page.locator('#stats-close').click();

  await page.keyboard.press('KeyR');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect.poll(() => modifiers(page)).toMatchObject({ speed: 1 + SPEED_PER_POINT * 2, range: RANGE_PER_POINT, slay: 0 });
  await page.locator('#level-settings').click();
  await page.locator('#open-system').click();
  await page.locator('#open-stats').click();
  await expect(rank(page, '移速')).toHaveText('2');
  await expect(rank(page, '拾取范围')).toHaveText('1');
  await expect(page.locator('#stats-points')).toHaveText('已获得 3 点 · 本局已分配 3 点');
  await expect(page.locator('#stats-list button:not([disabled])')).toHaveCount(0);
  await expect(page.locator('#stats-note')).toContainText(LOCKED_NOTE);
  expect(errors).toEqual([]);
});
