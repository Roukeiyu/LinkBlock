import { expect, test } from '@playwright/test';
import { dismissAvgIfOpen } from './story-flow';

for (const scenario of [
  { name: 'the final territory capture heals two lives to full', lives: 2, bossHealth: 0, full: true, boss: false },
  { name: 'a wounded Boss victory', lives: 1, bossHealth: 1, full: false, boss: true },
  { name: 'a final healing capture also defeats the Boss', lives: 2, bossHealth: 1, full: true, boss: true },
  { name: 'territory victory only damages the surviving Boss', lives: 1, bossHealth: 2, full: false, boss: false },
]) test(`reward conditions persist after ${scenario.name}`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    // Make the final capture through the real engine. The production won-event
    // handler decides rewards, updates the gallery and writes the save.
    await route.fulfill({ response, body: `${await response.text()}
      window.rewardWin = ({ lives, bossHealth }) => {
        game = new Game(100, 100, { enemies: [], boss: bossHealth ? undefined : null, victory: { territoryPercent: 10 } });
        game.start(); game.lives = lives; game.hitsTaken = 3 - lives;
        if (game.boss) { game.boss.x = 70; game.boss.y = 15; game.boss.previous = { x: 70, y: 15 }; game.bossHealth = bossHealth; }
        game.move('down', true, 30); game.move('right', true, 40); game.move('up', true, 30);
        return { phase: game.phase, lives: game.lives, healed: game.lastCaptureHeal, reason: game.winReason };
      };
    ` });
  });
  await page.clock.install(); await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.goto('/'); await page.locator('#menu-start').click(); await dismissAvgIfOpen(page);
  const result = await page.evaluate(args => (window as unknown as { rewardWin: (args: { lives: number; bossHealth: number }) => {
    phase: string; lives: number; healed: boolean; reason: string;
  } }).rewardWin(args), { lives: scenario.lives, bossHealth: scenario.bossHealth });
  expect(result).toEqual({ phase: 'won', lives: scenario.lives + 1, healed: true, reason: scenario.boss ? 'boss' : 'territory' });
  await page.clock.runFor(4000);
  await expect(page.locator('#charms [data-reward="clear"]')).toHaveAttribute('aria-label', '初见');
  await expect(page.locator('#charms [data-reward="ninety"]')).toHaveAttribute('aria-label', '赠物');
  await expect(page.locator('#charms [data-reward="perfect"]')).toHaveAttribute('aria-label', '隐藏');
  await expect(page.locator('#charms [data-reward="clear"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#charms [data-reward="ninety"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#charms [data-reward="perfect"]')).toHaveAttribute('aria-pressed', 'false');
  const note = await page.locator('#reward-note').textContent();
  expect(note).toContain('初见画像');
  expect(note).not.toContain('满血');
  expect(note).not.toContain('击破');
  await page.reload(); await page.locator('#menu-gallery').click();
  await expect(page.locator('.gallery-item[data-level="1"][data-reward="clear"]')).toBeEnabled();
  await expect(page.locator('.gallery-item[data-level="1"][data-reward="clear"] img')).toHaveAttribute('src', /levels\/1\/v10\/restored\.webp/);
  for (const [reward, label] of [['ninety', '通过本章临别赠物'], ['perfect', '通过本章隐藏关']] as const) {
    const card = page.locator(`.gallery-item[data-level="1"][data-reward="${reward}"]`);
    await expect(card).toBeDisabled();
    await expect(card).toContainText(label);
  }
  expect(errors).toEqual([]);
});

test('monster-form gallery keeps chapter 1 placeholder plates', async ({ page }) => {
  const formalRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/cg/1/')) formalRequests.push(request.url());
  });
  await page.addInitScript(() => {
    localStorage.setItem('linkblock.fenglin.character-form', 'monster');
    localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 4, cleared: [1, 2, 3] }));
    localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({ clear: true, ninety: true, perfect: true }));
  });
  await page.goto('/');
  await page.locator('#menu-gallery').click();
  await expect(page.locator('.gallery-item[data-level="1"][data-reward="clear"] img')).toHaveAttribute('src', /monster\/1\/restored\.webp/);
  await expect(page.locator('.gallery-item[data-level="1"][data-reward="ninety"] img')).toHaveAttribute('src', /monster\/1\/ninety\.webp/);
  await expect(page.locator('.gallery-item[data-level="1"][data-reward="perfect"] img')).toHaveAttribute('src', /monster\/1\/perfect\.webp/);
  expect(formalRequests).toEqual([]);
});
