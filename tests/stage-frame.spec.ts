import { expect, test, type Page } from '@playwright/test';

const RATIO = 16 / 9;

function near(actual: number, expected: number, slack = 2) {
  expect(Math.abs(actual - expected), `expected ${actual} within ${slack} of ${expected}`).toBeLessThanOrEqual(slack);
}

async function box(page: Page, selector: string) {
  return page.locator(selector).evaluate(element => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      ratio: rect.width / rect.height,
      objectFit: style.objectFit,
      visibility: style.visibility,
    };
  });
}

async function openAvg(page: Page) {
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  await expect.poll(async () => page.locator('#avg-bg').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
}

test('desktop windows letterbox or pillarbox a 16:9 shell without stretching the AVG', async ({ page }) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 1600, height: 800 },
    { width: 1920, height: 1080 },
    { width: 900, height: 1100 },
  ]) {
    await page.setViewportSize(viewport);
    await openAvg(page);
    const shell = await box(page, '#app');
    const stage = await box(page, '#avg-stage');
    const bg = await box(page, '#avg-bg');
    const fitted = {
      width: Math.min(viewport.width, viewport.height * RATIO),
      height: Math.min(viewport.height, viewport.width / RATIO),
    };
    expect(shell.ratio, `${viewport.width}x${viewport.height}`).toBeCloseTo(RATIO, 2);
    near(shell.width, fitted.width);
    near(shell.height, fitted.height);
    near(shell.x, (viewport.width - fitted.width) / 2);
    near(shell.y, (viewport.height - fitted.height) / 2);
    near(stage.width, shell.width);
    near(stage.height, shell.height);
    expect(bg.objectFit).toBe('cover');
    near(bg.width, stage.width);
    near(bg.height, stage.height);
    const natural = await page.locator('#avg-bg').evaluate((image: HTMLImageElement) => image.naturalWidth / image.naturalHeight);
    expect(natural).toBeCloseTo(RATIO, 2);
    const figure = page.locator('#avg-figure');
    for (let i = 0; i < 16 && await figure.evaluate((image: HTMLImageElement) => image.hidden); i++) await page.locator('#avg-advance').click();
    await expect(figure).toBeVisible();
    await expect(page.locator('.avg-panel')).toHaveClass(/is-narration/);
    const slot = await box(page, '.avg-figure-slot');
    const dock = await box(page, '.avg-dock');
    expect(slot.x + slot.width / 2, `${viewport.width}x${viewport.height} narration`).toBeLessThan(stage.x + stage.width * 0.42);
    near(slot.y + slot.height, dock.y, 3);
    expect(slot.y + slot.height).toBeLessThanOrEqual(dock.y + 2);
    await page.locator('#avg-hide').click();
    await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
    const hiddenBg = await box(page, '#avg-bg');
    expect(hiddenBg.visibility).not.toBe('hidden');
    near(hiddenBg.width, stage.width);
    near(hiddenBg.height, stage.height);
  }
});

test('desktop playfield stays inside the 16:9 shell at 3:2', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'] })));
  for (const viewport of [{ width: 1600, height: 900 }, { width: 1280, height: 800 }, { width: 900, height: 1100 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.locator('#menu-start').click();
    await expect(page.locator('#avg')).toBeHidden();
    await expect(page.locator('#title-screen')).toBeHidden();
    const shell = await box(page, '#app');
    const board = await box(page, '.board-shell');
    expect(shell.ratio, `${viewport.width}x${viewport.height}`).toBeCloseTo(RATIO, 2);
    expect(board.ratio).toBeCloseTo(3 / 2, 1);
    expect(board.width).toBeGreaterThan(240);
    expect(board.x).toBeGreaterThanOrEqual(shell.x - 1);
    expect(board.y).toBeGreaterThanOrEqual(shell.y - 1);
    expect(board.x + board.width).toBeLessThanOrEqual(shell.x + shell.width + 1);
    expect(board.y + board.height).toBeLessThanOrEqual(shell.y + shell.height + 1);
  }
});

test('portrait phones cover-crop the AVG and still show the background when dialogue is hidden', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAvg(page);
  const shell = await box(page, '#app');
  const stage = await box(page, '#avg-stage');
  const bg = await box(page, '#avg-bg');
  near(shell.width, 390);
  near(shell.height, 844);
  expect(shell.ratio).toBeLessThan(1);
  near(stage.width, shell.width);
  near(stage.height, shell.height);
  expect(bg.objectFit).toBe('cover');
  near(bg.width, stage.width);
  near(bg.height, stage.height);
  const figure = page.locator('#avg-figure');
  for (let i = 0; i < 16 && await figure.evaluate((image: HTMLImageElement) => image.hidden); i++) await page.locator('#avg-advance').click();
  await expect(figure).toBeVisible();
  await expect(page.locator('.avg-panel')).toHaveClass(/is-narration/);
  const slot = await box(page, '.avg-figure-slot');
  const mid = slot.x + slot.width / 2;
  expect(mid).toBeGreaterThan(stage.x + stage.width * 0.2);
  expect(mid).toBeLessThan(stage.x + stage.width * 0.45);
  await page.locator('#avg-hide').click();
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
  const hiddenBg = await box(page, '#avg-bg');
  expect(hiddenBg.visibility).not.toBe('hidden');
  near(hiddenBg.width, 390);
  near(hiddenBg.height, 844);
});

async function plate(page: Page, selector: string) {
  return page.locator(selector).evaluate(element => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      x: rect.x, y: rect.y, width: rect.width, height: rect.height,
      fit: style.objectFit, position: style.objectPosition,
    };
  });
}

test('spoken lines use a wood plaque and narration keeps the torn parchment', async ({ page }) => {
  async function voiceStyle() {
    return page.locator('#avg-advance').evaluate(element => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      const stage = document.querySelector('#avg-stage')!.getBoundingClientRect();
      const speaker = document.querySelector('#avg-speaker')!.getBoundingClientRect();
      return {
        borderImage: style.borderImageSource,
        background: style.backgroundColor,
        color: style.color,
        boxInside: box.left >= stage.left - 1 && box.right <= stage.right + 1 && box.top >= stage.top - 1 && box.bottom <= stage.bottom + 1,
        speakerInside: speaker.width === 0 || (speaker.top >= box.top - 1 && speaker.bottom <= box.bottom + 1 && speaker.left >= box.left - 1 && speaker.right <= box.right + 1),
        speakerAtLeft: speaker.width === 0 || speaker.left <= box.left + 28,
        speakerIsTab: speaker.width === 0 || speaker.width < box.width * 0.75,
      };
    });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await openAvg(page);
  const advance = page.locator('#avg-advance');
  const panel = page.locator('.avg-panel');
  await expect(panel).toHaveClass(/is-narration/);
  await expect(panel).not.toHaveClass(/is-speech/);
  await expect(advance).toHaveAttribute('data-voice', 'narration');
  await expect(advance).toHaveAttribute('aria-roledescription', '旁白');
  await expect(page.locator('#avg-speaker')).toBeHidden();
  const narration = await voiceStyle();
  expect(narration.borderImage).toContain('torn-parchment.webp');
  expect(narration.boxInside).toBe(true);

  for (let i = 0; i < 24 && await page.locator('#avg-speaker').isHidden(); i++) await advance.click();
  await expect(page.locator('#avg-speaker')).toHaveText('卢坎');
  await expect(page.locator('#avg-text')).toContainText('谁在路上');
  await expect(panel).toHaveClass(/is-speech/);
  await expect(panel).toHaveClass(/is-npc/);
  await expect(panel).not.toHaveClass(/is-player/);
  await expect(panel).not.toHaveClass(/is-narration/);
  await expect(advance).toHaveAttribute('data-voice', 'speech');
  await expect(advance).toHaveAttribute('aria-roledescription', '对白');
  const speech = await voiceStyle();
  expect(speech.borderImage).toBe('none');
  expect(speech.background).toBe('rgb(58, 36, 20)');
  expect(speech.color).toBe('rgb(244, 230, 204)');
  expect(speech.boxInside).toBe(true);
  expect(speech.speakerInside).toBe(true);
  expect(speech.speakerAtLeft).toBe(true);
  expect(speech.speakerIsTab).toBe(true);
  expect(speech.background).not.toBe(narration.background);

  const before = await plate(page, '#avg-bg');
  const figureBefore = await plate(page, '#avg-figure');
  await page.locator('#avg-hide').click();
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
  expect(await plate(page, '#avg-bg')).toEqual(before);
  expect(await plate(page, '#avg-figure')).toEqual(figureBefore);
  await page.locator('#avg-reveal').click();
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'visible');
  expect(await plate(page, '#avg-bg')).toEqual(before);

  for (const viewport of [{ width: 1280, height: 800 }, { width: 900, height: 1100 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    const fitted = await voiceStyle();
    expect(fitted.borderImage, `${viewport.width}x${viewport.height}`).toBe('none');
    expect(fitted.background, `${viewport.width}x${viewport.height}`).toBe('rgb(58, 36, 20)');
    expect(fitted.boxInside, `${viewport.width}x${viewport.height}`).toBe(true);
    expect(fitted.speakerInside, `${viewport.width}x${viewport.height}`).toBe(true);
    expect(fitted.speakerAtLeft, `${viewport.width}x${viewport.height}`).toBe(true);
    expect(fitted.speakerIsTab, `${viewport.width}x${viewport.height}`).toBe(true);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 40 && await page.locator('#avg-name').isHidden(); i++) await advance.click();
  await expect(page.locator('#avg-name-input')).toBeVisible();
  await expect(panel).toHaveClass(/is-speech/);
  await expect(panel).toHaveClass(/is-player/);
  const nameBox = await page.locator('#avg-name-input').boundingBox();
  expect(nameBox!.height).toBeGreaterThanOrEqual(44);
  expect(await page.locator('#avg-name-input').evaluate(element => getComputedStyle(element).color)).toBe('rgb(36, 22, 12)');
  expect(await page.locator('#avg-name-roll').evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThanOrEqual(44);

  for (let i = 0; i < 80 && await page.locator('#avg-choices button').count() === 0; i++) await advance.click();
  const choice = page.locator('#avg-choices button').first();
  await expect(choice).toBeVisible();
  await expect(panel).toHaveClass(/is-narration/);
  expect((await voiceStyle()).borderImage).toContain('torn-parchment.webp');
  const choiceBox = await choice.boundingBox();
  expect(choiceBox!.height).toBeGreaterThanOrEqual(44);
  const choiceInside = await choice.evaluate(element => {
    const box = element.getBoundingClientRect();
    const stage = document.querySelector('#avg-stage')!.getBoundingClientRect();
    return box.left >= stage.left - 1 && box.right <= stage.right + 1 && box.bottom <= stage.bottom + 1;
  });
  expect(choiceInside).toBe(true);
});

test('the 16:9 playfield keeps chrome in side columns so the board can use the height', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'] })));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(page.locator('#title-screen')).toBeHidden();
  await expect(page.locator('#overlay')).toBeHidden();
  const shell = await box(page, '#app');
  const board = await box(page, '.board-shell');
  const home = await box(page, '#home');
  const gear = await box(page, '#level-settings');
  const lives = await box(page, '#lives');
  const purity = await box(page, '.purity');
  const footer = await box(page, '.board-footer');
  expect(board.height).toBeGreaterThan(shell.height * 0.58);
  expect(board.y - shell.y).toBeLessThan(shell.height * 0.14);
  expect(home.x + home.width).toBeLessThanOrEqual(board.x + 2);
  expect(lives.x + lives.width).toBeLessThanOrEqual(board.x + 2);
  expect(gear.x).toBeGreaterThanOrEqual(board.x + board.width - 2);
  expect(purity.x).toBeGreaterThanOrEqual(board.x + board.width - 2);
  expect(home.y).toBeGreaterThanOrEqual(shell.y - 1);
  expect(home.y).toBeLessThan(board.y + board.height);
  expect(gear.y).toBeLessThan(board.y + board.height);
  expect(footer.y).toBeGreaterThanOrEqual(board.y + board.height - 1);
  expect(footer.y + footer.height).toBeLessThanOrEqual(shell.y + shell.height + 1);
  await page.locator('#board').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#lesson')).toBeVisible();
  const lesson = await box(page, '#lesson');
  expect(lesson.x).toBeGreaterThanOrEqual(board.x + board.width - 2);
  const skip = await box(page, '#lesson-skip');
  expect(skip.x).toBeGreaterThanOrEqual(board.x + board.width - 2);
  expect(skip.x + skip.width).toBeLessThanOrEqual(shell.x + shell.width + 1);
});

test('the standee follows the name plate and stays off the line and the toolbar', async ({ page }) => {
  function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
    return a.width > 0 && b.width > 0 && a.x < b.x + b.width - 1 && a.x + a.width > b.x + 1 && a.y < b.y + b.height - 1 && a.y + a.height > b.y + 1;
  }

  async function place(page: Page) {
    const stage = await box(page, '#avg-stage');
    const slot = await box(page, '.avg-figure-slot');
    const text = await box(page, '#avg-text');
    const buttons = await page.locator('.avg-controls button').evaluateAll(elements => elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }));
    return {
      mid: slot.x + slot.width / 2,
      left: stage.x,
      width: stage.width,
      coversText: overlaps(slot, text),
      coversButton: buttons.some(button => overlaps(slot, button)),
    };
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await openAvg(page);
  const advance = page.locator('#avg-advance');
  for (let i = 0; i < 8 && await page.locator('#avg-speaker').isHidden(); i++) await advance.click();
  await expect(page.locator('#avg-speaker')).toHaveText('卢坎');
  await expect(page.locator('.avg-panel')).toHaveClass(/is-npc/);
  const npc = await place(page);
  expect(npc.mid).toBeLessThan(npc.left + npc.width * 0.42);
  expect(npc.coversText).toBe(false);
  expect(npc.coversButton).toBe(false);

  for (let i = 0; i < 24 && !(await page.locator('.avg-panel').evaluate(element => element.classList.contains('is-player'))); i++) await advance.click();
  await expect(page.locator('#avg-speaker')).toHaveText('我');
  const player = await place(page);
  expect(player.mid).toBeGreaterThan(player.left + player.width * 0.58);
  expect(player.coversText).toBe(false);
  expect(player.coversButton).toBe(false);

  await page.setViewportSize({ width: 390, height: 844 });
  const phone = await place(page);
  expect(phone.mid).toBeGreaterThan(phone.left + phone.width * 0.5);
});

test('a landscape phone keeps the full-bleed stage instead of the desktop 16:9 bars', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openAvg(page);
  const shell = await box(page, '#app');
  const bg = await box(page, '#avg-bg');
  near(shell.width, 844);
  near(shell.height, 390);
  expect(Math.abs(shell.ratio - RATIO)).toBeGreaterThan(0.2);
  expect(bg.objectFit).toBe('cover');
  near(bg.width, shell.width);
  near(bg.height, shell.height);
  await page.locator('#avg-hide').click();
  const hiddenBg = await box(page, '#avg-bg');
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
  near(hiddenBg.width, 844);
  near(hiddenBg.height, 390);
});
