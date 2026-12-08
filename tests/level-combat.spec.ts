import { expect, test } from '@playwright/test';
import { dismissAvgIfOpen } from './story-flow';
import type { Game } from '../src/engine';

declare global { interface Window { battle: () => Game; firedProjectiles: number } }

test.beforeEach(async ({ page }) => {
  // Test-only inspection; the shipped application has no debug entry point.
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nwindow.battle = () => game;` });
  });
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ unlocked: 10 })));
});

for (const [screen, width, height] of [['desktop', 1280, 800], ['portrait', 390, 844], ['small', 320, 568], ['landscape', 844, 390]] as const) {
  test(`ten distinct battles and readable guidance on ${screen}`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height });
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto('/'); await page.clock.install();
    await page.locator('#menu-start').click();
    await dismissAvgIfOpen(page);
    await page.locator('#level-settings').click();
    await page.locator('#combat-help').click();
    await expect(page.locator('#combat-guide section')).toHaveCount(20);
    await expect(page.locator('#combat-guide section').first()).toContainText('场上最多 6 只小怪');
    await expect(page.locator('#combat-guide section').nth(4)).toContainText('每 4 秒最多补 1 只');
    const guide = await page.locator('.combat-guide-card').boundingBox();
    expect(guide!.y).toBeGreaterThanOrEqual(0);
    expect(guide!.y + guide!.height).toBeLessThanOrEqual(height + 1);
    await page.keyboard.press('Escape'); await expect(page.locator('#combat-guide')).toBeHidden();
    await page.locator('#back-menu').click();
    await expect(page.locator('#title-screen')).toBeVisible();
    const names = ['十字 / X 交替', '流沙扇射', '旋转电弧', '血翼夹击', '缺口围猎', '快慢双潮', '三方狐火', '冰晶排射', '四翼石羽', '熔冠轮舞'];
    for (let id = 1; id <= 10; id++) {
      if (id > 1) await page.locator('#home').click();
      await page.locator('#menu-levels').click();
      await page.locator(`#level-list [data-level="${id}"]`).click();
      await dismissAvgIfOpen(page);
      await expect(page.locator('#state-label')).toHaveText('选择起点');
      await page.locator('#board').focus(); await page.keyboard.press('Space');
      await expect(page.locator('#state-label')).toHaveText('探索中');
      expect(await page.evaluate(() => window.battle().enemies.length)).toBe(id <= 5 ? id + 5 : id + 7);
      expect(await page.evaluate(() => window.battle().bossAttack?.name)).toBe(names[id - 1]);
      // Keep the scene alive to observe the first real warning and volley.
      await page.evaluate(() => {
        const game = window.battle();
        game.protection = 1000;
        window.firedProjectiles = 0;
        const attack = game.bossAttack!, update = attack.update.bind(attack);
        // Count real emissions: a volley near an arena edge may leave the
        // screen before a later snapshot, despite having fired correctly.
        attack.update = (seconds, context) => update(seconds, {
          ...context,
          spawn: hazard => {
            const emitted = context.spawn(hazard);
            if (emitted) window.firedProjectiles++;
            return emitted;
          },
        });
      });
      const interval = await page.evaluate(() => (window.battle().bossAttack as unknown as { interval: number }).interval);
      await page.clock.runFor((interval - 0.5) * 1000);
      // The render loop caps large frame deltas. On a busy runner, advancing
      // the browser clock is therefore not necessarily the same as advancing
      // the attack clock; wait until the warning is actually near its end.
      for (let i = 0; i < 50; i++) {
        const state = await page.evaluate(() => ({
          clock: (window.battle().bossAttack as unknown as { clock: number }).clock,
          fired: window.firedProjectiles,
        }));
        if (state.clock >= interval - 0.5 || state.fired) break;
        await page.clock.runFor(100);
      }
      expect(await page.evaluate(() => window.firedProjectiles), `level ${id} should still be warning`).toBe(0);
      expect(await page.evaluate(() => window.battle().bossAttack!.warning)).toBeGreaterThan(0);
      const angles = await page.evaluate(() => [...(window.battle().bossAttack!.warningAngles ?? [])]);
      if (id > 1) expect(angles.length).toBeGreaterThan(0);
      const help = await page.locator('#level-settings').boundingBox();
      expect(help!.x).toBeGreaterThanOrEqual(0); expect(help!.x + help!.width).toBeLessThanOrEqual(width);
      await page.locator('#level-settings').click();
      const sheet = await page.locator('#level-settings-panel').boundingBox();
      expect(sheet!.x).toBeGreaterThanOrEqual(-1);
      expect(sheet!.x + sheet!.width).toBeLessThanOrEqual(width + 1);
      await page.locator('#combat-help').click();
      const elapsed = await page.evaluate(() => window.battle().elapsed);
      const beforePause = await page.evaluate(() => window.firedProjectiles);
      await page.keyboard.press('KeyR'); await page.keyboard.press('KeyP');
      await page.clock.runFor(1000);
      expect(await page.evaluate(() => window.battle().elapsed)).toBe(elapsed);
      expect(await page.evaluate(() => window.firedProjectiles)).toBe(beforePause);
      await page.locator('#combat-guide-close').click();
      await page.locator('#primary').click();
      const resumedAt = await page.evaluate(() => window.battle().elapsed);
      for (let i = 0; i < 50 && await page.evaluate(() => window.battle().elapsed) < resumedAt + 0.7; i++) {
        await page.clock.runFor(100);
      }
      expect(await page.evaluate(() => window.battle().elapsed), `level ${id} should resume`).toBeGreaterThanOrEqual(resumedAt + 0.7);
      expect(await page.evaluate(() => window.firedProjectiles), `level ${id} should fire its first volley`).toBeGreaterThan(0);
      await page.locator('#level-settings').click();
      await page.locator('#restart').click();
      await expect(page.locator('#state-label')).toHaveText('选择起点');
      expect(await page.evaluate(() => window.battle().hazards.length)).toBe(0);
    }
    expect(errors).toEqual([]);
  });
}
