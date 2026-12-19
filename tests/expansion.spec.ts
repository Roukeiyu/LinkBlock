import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../src/levels';
import { dismissAvg } from './story-flow';

/** Skip the opening or the post-clear queue. A first clear then drops into the next level. */
async function dismissStory(page: Page) {
  if (!(await page.locator('#avg').isVisible())) return;
  await dismissAvg(page);
}

test('all chapter art, masks, enemies, rewards and audio load from real bundled files', async ({ page, request }) => {
  await page.goto('/');
  for (const level of LEVELS) {
    const paths = [level.restored, level.sealed, level.mask, level.portraitSealed, level.portraitRescued,
      level.rewardNinety!, level.rewardPerfect!, level.sprites.mist, level.sprites.thorn, level.sprites.ghost,
      level.sprites.spore, level.sprites.crow, level.sprites.tree];
    const images = await page.evaluate(async files => Promise.all(files.map(file => new Promise<{ file: string; width: number; height: number }>((resolve, reject) => {
      const image = new Image(); image.onload = () => resolve({ file, width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = () => reject(new Error(file)); image.src = file;
    }))), paths);
    expect(images.every(image => image.width > 0 && image.height > 0)).toBe(true);
    const main = images.find(image => image.file === level.restored)!;
    expect(images.find(image => image.file === level.mask)).toMatchObject({ width: main.width, height: main.height });
    expect(images.find(image => image.file === level.sealed)).toMatchObject({ width: main.width, height: main.height });
    const maskShare = await page.evaluate(async path => {
      const image = new Image(); image.src = path; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = 96; canvas.height = 64;
      const ctx = canvas.getContext('2d')!; ctx.drawImage(image, 0, 0, 96, 64);
      const data = ctx.getImageData(0, 0, 96, 64).data;
      return Array.from({ length: 96 * 64 }, (_, i) => data[i * 4] > 127 ? 1 : 0).reduce((a: number, b) => a + b, 0) / (96 * 64);
    }, level.mask);
    expect(maskShare).toBeGreaterThan(.1); expect(maskShare).toBeLessThan(.8);
    // The same character mask must hide the redrawn character in the sealed
    // plate; verify the actual packaged pixels, not just the filenames.
    const sealedShare = await page.evaluate(async paths => {
      const pixels = async (path: string) => {
        const image = new Image(); image.src = path; await image.decode();
        const canvas = document.createElement('canvas'); canvas.width = 192; canvas.height = 128;
        const ctx = canvas.getContext('2d')!; ctx.drawImage(image, 0, 0, 192, 128);
        return ctx.getImageData(0, 0, 192, 128).data;
      };
      const [mask, sealed] = await Promise.all(paths.map(pixels));
      let character = 0, hidden = 0;
      for (let i = 0; i < mask.length; i += 4) if (mask[i] > 250) {
        character++; if (Math.max(sealed[i], sealed[i + 1], sealed[i + 2]) < 75) hidden++;
      }
      return hidden / character;
    }, [level.mask, level.sealed]);
    expect(sealedShare).toBeGreaterThan(.95);
    const spriteCoverage = await page.evaluate(async files => Promise.all(files.map(async path => {
      const image = new Image(); image.src = path; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 64;
      const ctx = canvas.getContext('2d')!; ctx.drawImage(image, 0, 0, 64, 64);
      const rgba = ctx.getImageData(0, 0, 64, 64).data;
      let solid = 0;
      for (let i = 3; i < rgba.length; i += 4) if (rgba[i] > 127) solid++;
      return solid / (64 * 64);
    })), [level.sprites.mist, level.sprites.thorn, level.sprites.ghost, level.sprites.spore, level.sprites.crow, level.sprites.tree]);
    for (const share of spriteCoverage) { expect(share).toBeGreaterThan(.05); expect(share).toBeLessThan(.95); }
    for (const ext of ['ogg', 'mp3']) {
      const response = await request.get(`/audio/${level.music}.${ext}`);
      expect(response.ok()).toBe(true); expect((await response.body()).length).toBeGreaterThan(10000);
    }
  }
});

test('old five-clear save opens chapter six, chapter rewards persist, and only chapter twenty ends the campaign', async ({ page }) => {
  test.setTimeout(120000);
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      window.expansionWin = () => {
        game = new Game(20, 20, { enemies: [], boss: null, victory: { territoryPercent: 40 } });
        game.start(); game.move('down', true, 20);
      };` });
  });
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 2, unlocked: 5, cleared: [1, 2, 3, 4, 5] })));
  await page.reload(); await page.clock.install();
  await expect(page.locator('#seal-count')).toHaveText('已解封 5/20');
  await page.locator('#menu-levels').click();
  await expect(page.locator('#level-list button')).toHaveCount(60);
  await expect(page.locator('#level-list button:not([disabled])')).toHaveCount(16);
  await page.locator('#level-list [data-level="16"]').click();
  await dismissStory(page);
  await expect(page.locator('#level-title')).toContainText('第六章');
  await page.evaluate(() => (window as unknown as { expansionWin: () => void }).expansionWin());
  await page.clock.runFor(4000);
  await dismissStory(page);
  await expect(page.locator('#level-title')).toContainText('临别赠物');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.reload();
  await expect(page.locator('#seal-count')).toHaveText('已解封 5/20');
  await page.evaluate(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 20, cleared: Array.from({ length: 19 }, (_, index) => index + 1) })));
  await page.reload();
  await page.locator('#menu-start').click();
  await dismissStory(page);
  await expect(page.locator('#level-title')).toContainText('第二十章');
  await page.evaluate(() => (window as unknown as { expansionWin: () => void }).expansionWin());
  await page.clock.runFor(4000);
  await dismissStory(page);
  await expect(page.locator('#level-title')).toContainText('临别赠物');
  await page.evaluate(() => (window as unknown as { expansionWin: () => void }).expansionWin());
  await page.clock.runFor(4000);
  await dismissStory(page);
  await expect(page.locator('#next-level')).toBeHidden();
  await expect(page.locator('#overlay-title')).toHaveText('20 章都解开了。');
  await expect(page.locator('#primary')).toContainText('从第一章再来');
  await page.locator('#primary').click();
  await expect(page.locator('#level-title')).toContainText('第一章');
  await page.reload();
  await expect(page.locator('#seal-count')).toHaveText('已解封 20/20');
  await page.locator('#menu-levels').click();
  await expect(page.locator('#level-list [data-level="60"]')).toBeEnabled();
  await page.locator('#level-list [data-level="60"]').click();
  await dismissStory(page);
  await expect(page.locator('#level-title')).toContainText('隐藏');
  await page.evaluate(() => (window as unknown as { expansionWin: () => void }).expansionWin());
  await page.clock.runFor(4000);
  await dismissStory(page);
  await page.reload();
  await page.locator('#menu-gallery').click();
  await expect(page.locator('.gallery-level')).toHaveCount(20);
  await expect(page.locator('.gallery-item')).toHaveCount(60);
  const chapterTwenty = [
    ['clear', LEVELS[19].restored],
    ['ninety', LEVELS[19].rewardNinety!],
    ['perfect', LEVELS[19].rewardPerfect!],
  ] as const;
  for (const [rewardId, path] of chapterTwenty) {
    const reward = page.locator(`.gallery-item[data-level="20"][data-reward="${rewardId}"]`);
    await expect(reward).toBeEnabled();
    await reward.scrollIntoViewIfNeeded();
    const image = reward.locator('img');
    const galleryUrl = await image.evaluate((img: HTMLImageElement) => img.src);
    expect(new URL(galleryUrl).pathname).toBe(new URL(path, page.url()).pathname);
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await reward.click();
    await expect(page.locator('#viewer-img')).toHaveJSProperty('src', galleryUrl);
    await expect.poll(() => page.locator('#viewer-img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await page.locator('#viewer-close').click();
  }
});
