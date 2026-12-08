import { expect, test } from '@playwright/test';
import { dismissAvgIfOpen } from './story-flow';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'] })));
});

test('the title settings sheet keeps volumes and drops name and mute switches', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#menu-settings')).toContainText('音量、形态与进度');
  await expect(page.locator('#menu-settings')).not.toContainText('名字');
  await page.locator('#menu-settings').click();
  const panel = page.locator('#menu-settings-panel');
  await expect(panel).toBeVisible();
  await expect(panel.locator('#menu-music-volume')).toBeVisible();
  await expect(panel.locator('#menu-sfx-volume')).toBeVisible();
  await expect(panel.locator('#menu-form')).toBeVisible();
  await expect(panel.locator('#clear-progress')).toBeVisible();
  await expect(panel.getByRole('button', { name: /音乐开启|音效开启/ })).toHaveCount(0);
  await expect(panel.locator('#menu-name, #menu-name-roll')).toHaveCount(0);
  await expect(panel).not.toContainText('主角名字');
});

test('in-level chrome is one settings button for pause, restart, volume and the guide', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.locator('#menu-start').click();
  await dismissAvgIfOpen(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');

  const topButtons = page.locator('.top-controls > button');
  await expect(topButtons).toHaveCount(1);
  await expect(topButtons).toHaveText('设置');
  await expect(page.locator('#level-settings-panel')).toBeHidden();
  await expect(page.locator('#combat-help')).toBeHidden();
  await expect(page.locator('#pause')).toBeHidden();
  await expect(page.locator('#music, #sound, #menu-music, #menu-sfx')).toHaveCount(0);

  await page.locator('#level-settings').click();
  const sheet = page.locator('#level-settings-panel');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('#pause')).toContainText('暂停');
  await expect(sheet.locator('#restart')).toContainText('重新开始');
  await expect(sheet.locator('#music-volume')).toBeVisible();
  await expect(sheet.locator('#sfx-volume')).toBeVisible();
  await expect(sheet.locator('#combat-help')).toHaveText('攻略');
  await expect(page.locator('#level-settings')).toHaveAttribute('aria-expanded', 'true');

  await page.locator('#board').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await page.locator('#pause').click();
  await expect(page.locator('#state-label')).toHaveText('已暂停');
  await expect(page.locator('#pause')).toContainText('继续');
  await page.keyboard.press('KeyP');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await expect(page.locator('#pause')).toContainText('暂停');

  const track = page.locator('audio[data-active="true"]');
  await expect.poll(() => track.evaluate((el: HTMLAudioElement) => !el.paused && el.currentTime > 0)).toBe(true);
  await page.locator('#music-volume').evaluate((el: HTMLInputElement) => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect.poll(() => track.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('linkblock.fenglin.audio')!).musicVolume)).toBe(0);
  await page.locator('#sfx-volume').evaluate((el: HTMLInputElement) => { el.value = '40'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(page.locator('#menu-sfx-volume')).toHaveValue('40');

  await page.locator('#combat-help').click();
  await expect(page.locator('#combat-guide')).toBeVisible();
  await expect(page.locator('#state-label')).toHaveText('已暂停');
  await expect(page.locator('#level-settings-panel')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#combat-guide')).toBeHidden();

  await page.keyboard.press('KeyR');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#score')).toHaveText('000000');
});
