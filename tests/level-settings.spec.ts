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

test('the gear opens one pause card that holds continue, restart and system volume', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.locator('#menu-start').click();
  await dismissAvgIfOpen(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');

  const gear = page.locator('#level-settings');
  await expect(page.locator('.top-controls > button')).toHaveCount(1);
  await expect(gear).toHaveAttribute('aria-label', '暂停');
  await expect(gear).not.toContainText('设置');
  await expect(page.locator('#level-settings-panel, #pause')).toHaveCount(0);
  await expect(page.locator('#combat-help')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '攻略' })).toHaveCount(0);
  await expect(page.locator('#music, #sound, #menu-music, #menu-sfx')).toHaveCount(0);
  await expect(page.locator('#overlay')).toBeHidden();

  await gear.click();
  await expect(page.locator('#state-label')).toHaveText('已暂停');
  await expect(gear).toHaveAttribute('aria-expanded', 'true');
  const card = page.locator('.overlay-card');
  await expect(card).toBeVisible();
  await expect(card).toContainText('暂驻');
  await expect(card).toContainText('印还温着。');
  await expect(card).toContainText('先把线放下。林风与潮声守着这道印。');
  await expect(card).not.toContainText('TAKE A BREATH');
  await expect(card).not.toContainText('风景会等你');
  await expect(card).not.toContainText('休息一下');
  await expect(card).not.toContainText('方向键移动');
  await expect(card).not.toContainText('攻略');
  await expect(page.locator('#overlay-hint')).toBeHidden();
  await expect(page.locator('#overlay-actions button:visible')).toHaveText([
    /继续探索/,
    /重新开始/,
    '选关',
    '图鉴',
    '剧情回顾',
    '系统设置',
    '返回主界面',
  ]);

  await page.locator('#open-system').click();
  await expect(page.locator('#overlay-actions')).toBeHidden();
  await expect(page.locator('#music-volume')).toBeVisible();
  await expect(page.locator('#sfx-volume')).toBeVisible();
  await expect(page.locator('#system-settings')).not.toContainText('开启');
  await page.keyboard.press('Escape');
  await expect(page.locator('#system-settings')).toBeHidden();
  await expect(page.locator('#overlay-actions')).toBeVisible();
  await expect(page.locator('#state-label')).toHaveText('已暂停');

  await page.keyboard.press('KeyP');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#overlay')).toBeHidden();
  await page.locator('#board').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await page.keyboard.press('Escape');
  await expect(page.locator('#state-label')).toHaveText('已暂停');
  await expect(page.locator('#primary')).toContainText('继续探索');

  const track = page.locator('audio[data-active="true"]');
  await expect.poll(() => track.evaluate((el: HTMLAudioElement) => !el.paused && el.currentTime > 0)).toBe(true);
  await page.locator('#open-system').click();
  await page.locator('#music-volume').evaluate((el: HTMLInputElement) => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect.poll(() => track.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('linkblock.fenglin.audio')!).musicVolume)).toBe(0);
  await page.locator('#sfx-volume').evaluate((el: HTMLInputElement) => { el.value = '40'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(page.locator('#menu-sfx-volume')).toHaveValue('40');
  await page.keyboard.press('KeyP');
  await expect(page.locator('#state-label')).toHaveText('探索中');

  await page.keyboard.press('KeyR');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#score')).toHaveText('000000');
});
