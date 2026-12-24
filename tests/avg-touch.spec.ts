import { expect, test, type Page } from '@playwright/test';

async function openMonsterStory(page: Page) {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.character-form', 'monster'));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  const advance = page.locator('#avg-advance');
  for (let i = 0; i < 10; i++) {
    const ready = await page.evaluate(() => {
      const figure = document.querySelector('#avg-figure') as HTMLImageElement;
      const motion = document.querySelector('#avg-figure-slot .avg-figure-motion') as HTMLElement & {
        avgTouch?: { zones: () => string[] };
      };
      const src = figure.currentSrc || figure.src;
      return !figure.hidden && /\/1-monster\.webp/.test(src) && motion.dataset.rig === '1-monster' && Boolean(motion.avgTouch);
    });
    if (ready) return;
    await advance.click();
  }
  throw new Error('卢坎 monster rig did not appear');
}

async function tapZone(page: Page, zone: string) {
  const point = await page.evaluate(name => {
    const motion = document.querySelector('#avg-figure-slot .avg-figure-motion') as HTMLElement & {
      avgTouch?: { sample: (zone: string) => { x: number; y: number } | null };
    };
    return motion.avgTouch?.sample(name) ?? null;
  }, zone);
  expect(point, `${zone} sample`).toBeTruthy();
  await page.mouse.click(point!.x, point!.y);
}

test('AVG monster taps react by zone and do not advance the dialogue line', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await openMonsterStory(page);

  const before = await page.evaluate(() => ({
    text: document.querySelector('#avg-text')?.textContent ?? '',
    meta: document.querySelector('#avg-meta')?.textContent ?? '',
    zones: (document.querySelector('#avg-figure-slot .avg-figure-motion') as HTMLElement & {
      avgTouch?: { zones: () => string[] };
    }).avgTouch?.zones() ?? [],
  }));
  expect(before.zones).toEqual(expect.arrayContaining(['head', 'chest', 'face', 'tail']));
  expect(before.zones).not.toContain('wing');

  await tapZone(page, 'chest');
  await expect.poll(() => page.locator('#avg-figure-slot .avg-figure-motion').getAttribute('data-touch-zone')).toBe('chest');
  const afterChest = await page.evaluate(() => ({
    text: document.querySelector('#avg-text')?.textContent ?? '',
    meta: document.querySelector('#avg-meta')?.textContent ?? '',
    note: (document.querySelector('#avg-figure-slot .avg-figure-motion') as HTMLElement & {
      avgTouch?: { state: () => { note: string; chest: number; headRot: number } };
    }).avgTouch?.state(),
  }));
  expect(afterChest.text).toBe(before.text);
  expect(afterChest.meta).toBe(before.meta);
  expect(afterChest.note?.note).toContain('胸部');
  expect(afterChest.note?.note).toContain('卢坎');

  await tapZone(page, 'head');
  await expect.poll(() => page.locator('#avg-figure-slot .avg-figure-motion').getAttribute('data-touch-zone')).toBe('head');
  const afterHead = await page.evaluate(() => document.querySelector('#avg-text')?.textContent ?? '');
  expect(afterHead).toBe(before.text);

  await page.locator('#avg-advance').click();
  await expect.poll(() => page.evaluate(() => document.querySelector('#avg-text')?.textContent ?? '')).not.toBe(before.text);

  await page.keyboard.press('Space');
  await expect(page.locator('#avg')).toBeVisible();
  expect(errors).toEqual([]);
});

test('clicking empty AVG stage still advances dialogue around a monster rig', async ({ page }) => {
  test.setTimeout(90_000);
  await openMonsterStory(page);
  const before = await page.locator('#avg-text').textContent();
  const stage = await page.locator('#avg-stage').boundingBox();
  expect(stage).toBeTruthy();
  await page.mouse.click(stage!.x + 36, stage!.y + 36);
  await expect.poll(() => page.locator('#avg-text').textContent()).not.toBe(before);
});
