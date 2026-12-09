import { expect, test } from '@playwright/test';

test('starting a seen level snaps through the rush and lands on the board', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'] })));
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(page.locator('#battle-rush')).toBeVisible();
  await expect(page.locator('#battle-rush')).toHaveClass(/is-on/);
  await expect(page.locator('.game-main')).toHaveClass(/is-battle-rush/);
  await expect(page.locator('#battle-rush')).toBeHidden({ timeout: 1200 });
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#title-screen')).toBeHidden();
});

test('reduced motion skips the rush', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'] })));
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(page.locator('#battle-rush')).toBeHidden();
  await expect(page.locator('.game-main')).not.toHaveClass(/is-battle-rush/);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
});
