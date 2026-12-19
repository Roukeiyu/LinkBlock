import { expect, test } from '@playwright/test';
import { dismissAvgIfOpen } from './story-flow';

test('ambient particle loops never create a transient title scrollbar', async ({ page }) => {
  for (const [width, height] of [[1280, 800], [390, 844], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.locator('#title-screen img').evaluateAll(images =>
      Promise.all(images.map(image => (image as HTMLImageElement).decode())));
    const overflow = await page.evaluate(() => {
      const title = document.querySelector<HTMLElement>('#title-screen')!;
      const animations = [...document.querySelectorAll('.dust i')].flatMap(el => el.getAnimations());
      animations.forEach(animation => animation.pause());
      // Inspect entry, travel and the loop boundary without missing a short flash.
      return [0, .005, .02, .5, .995, 1, 1.005].map(progress => {
        for (const animation of animations) {
          const timing = animation.effect!.getTiming();
          animation.currentTime = (timing.delay ?? 0) + Number(timing.duration) * progress;
        }
        return { progress, x: title.scrollWidth - title.clientWidth, y: title.scrollHeight - title.clientHeight };
      }).filter(sample => sample.x > 0 || sample.y > 0);
    });
    expect(overflow, `title overflow at ${width}×${height}`).toEqual([]);
  }
});

test('menu grid navigation and native audio controls work with the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#menu-levels')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#menu-story')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#menu-settings')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#menu-settings-panel')).toBeVisible();
  await expect(page.locator('#menu-settings')).toContainText('音量、形态与进度');
  await expect(page.locator('#menu-settings-panel')).not.toContainText('主角名字');
  await expect(page.locator('#menu-music')).toHaveCount(0);
  await expect(page.locator('#menu-sfx')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.locator('#menu-music-volume')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#menu-music-volume')).toHaveValue('63');
  await expect(page.locator('#menu-settings-panel')).toBeVisible();
  await page.locator('#menu-settings').click();
  await expect(page.locator('#menu-settings-panel')).toBeHidden();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#menu-story')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#story')).toBeVisible();
  await page.locator('#story-close').click();
  await page.locator('#menu-start').focus();
  await page.keyboard.press('Enter');
  await dismissAvgIfOpen(page);
  await expect(page.locator('#title-screen')).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
});

test('small portrait menu keeps every entry reachable when settings expand', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  for (const button of await page.locator('.menu-btn:visible').all()) {
    const box = await button.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await page.locator('#menu-settings').click();
  await page.locator('#menu-sfx-volume').focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#menu-sfx-volume')).toHaveValue('1');
  await page.locator('#menu-levels').click();
  await expect(page.locator('#level-select')).toBeVisible();
  await page.locator('#levels-close').click();
  await page.locator('#menu-start').click();
  await dismissAvgIfOpen(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
});

test('story sits beside level select, and attribute points sit beside start only after level 8', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.locator('#title-screen')).not.toContainText('关卡攻略');
  await expect(page.getByRole('button', { name: '关卡攻略' })).toHaveCount(0);
  const levels = await page.locator('#menu-levels').boundingBox();
  const story = await page.locator('#menu-story').boundingBox();
  const gallery = await page.locator('#menu-gallery').boundingBox();
  const settings = await page.locator('#menu-settings').boundingBox();
  expect(Math.abs(story!.y - levels!.y)).toBeLessThan(4);
  expect(story!.x).toBeGreaterThan(levels!.x + 8);
  expect(gallery!.y).toBeGreaterThan(levels!.y + 8);
  expect(Math.abs(gallery!.x - levels!.x)).toBeLessThan(4);
  expect(settings!.x).toBeGreaterThan(gallery!.x + 8);
  expect(Math.abs(settings!.y - gallery!.y)).toBeLessThan(4);
  await page.locator('#menu-levels').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#menu-story')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#menu-settings')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#menu-gallery')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#menu-levels')).toBeFocused();
  await page.locator('#menu-story').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#story')).toBeVisible();
  await page.locator('#story-close').click();

  await page.evaluate(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({
    version: 3, unlocked: 7, cleared: [1, 2, 3, 4, 5, 6],
  })));
  await page.reload();
  await expect(page.locator('#cover-stats')).toBeHidden();
  await expect(page.locator('#open-stats')).toBeHidden();
  await page.locator('#menu-settings').click();
  await expect(page.locator('#menu-stats')).toBeHidden();
  await page.locator('#menu-settings').click();

  await page.evaluate(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({
    version: 3, unlocked: 8, cleared: [1, 2, 3, 4, 5, 6, 7],
  })));
  await page.reload();
  await expect(page.locator('#cover-stats')).toBeVisible();
  await expect(page.locator('#cover-stats')).toContainText('属性分配');
  await expect(page.locator('#open-stats')).not.toHaveAttribute('hidden');
  const start = await page.locator('#menu-start').boundingBox();
  const stats = await page.locator('#cover-stats').boundingBox();
  expect(stats!.x).toBeGreaterThanOrEqual(start!.x + start!.width - 1);
  expect(stats!.width).toBeLessThan(start!.width);
  expect(Math.abs(stats!.y - start!.y)).toBeLessThan(8);
  expect(stats!.height).toBeGreaterThanOrEqual(44);
  await page.locator('#menu-start').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#cover-stats')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#stats-list .stat-row span')).toHaveText(['移速', '拾取范围']);
  await page.locator('#stats-close').click();
  await page.locator('#menu-settings').click();
  await expect(page.locator('#menu-stats')).toBeVisible();
  const statsWidth = (await page.locator('#menu-stats').boundingBox())!.width;
  const clearWidth = (await page.locator('#clear-progress').boundingBox())!.width;
  expect(Math.abs(statsWidth - clearWidth)).toBeLessThan(2);
  await page.locator('#menu-settings').click();

  await page.setViewportSize({ width: 390, height: 844 });
  const startPhone = await page.locator('#menu-start').boundingBox();
  const statsPhone = await page.locator('#cover-stats').boundingBox();
  expect(statsPhone!.x).toBeGreaterThanOrEqual(startPhone!.x + startPhone!.width - 1);
  expect(statsPhone!.x + statsPhone!.width).toBeLessThanOrEqual(390);
  expect(statsPhone!.width).toBeLessThan(startPhone!.width);
  expect(statsPhone!.height).toBeGreaterThanOrEqual(44);

  await page.setViewportSize({ width: 320, height: 568 });
  const statsNarrow = await page.locator('#cover-stats').boundingBox();
  expect(statsNarrow!.x).toBeGreaterThanOrEqual(0);
  expect(statsNarrow!.x + statsNarrow!.width).toBeLessThanOrEqual(320);
  expect(statsNarrow!.height).toBeGreaterThanOrEqual(44);

  await page.locator('#menu-start').click();
  await dismissAvgIfOpen(page);
  await expect(page.locator('#title-screen')).toBeHidden();
  await expect(page.locator('#level-title')).toContainText('第八章');
  await page.locator('#level-settings').click();
  await page.locator('#open-system').click();
  await expect(page.locator('#open-stats')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#back-menu').click();
  await page.locator('#menu-settings').click();
  await page.locator('#clear-progress').click();
  await page.locator('#confirm-clear-progress').click();
  await expect(page.locator('#cover-stats')).toBeHidden();
  await expect(page.locator('#menu-stats')).toBeHidden();
  await expect(page.locator('#open-stats')).toBeHidden();
  await expect(page.locator('.menu-start-row')).not.toHaveClass(/is-stats/);
});
