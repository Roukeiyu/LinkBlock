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
    const figureBox = await box(page, '#avg-figure-slot');
    near(figureBox.x + figureBox.width / 2, stage.x + stage.width / 2, 8);
    near(figureBox.y, stage.y, 8);
    expect(figureBox.y + figureBox.height, `${viewport.width}x${viewport.height}`).toBeGreaterThan(stage.y + stage.height);
    const readable = await page.evaluate(() => {
      const text = document.querySelector('#avg-text')!.getBoundingClientRect();
      const controls = document.querySelector('.avg-controls button')!.getBoundingClientRect();
      const at = (x: number, y: number) => document.elementFromPoint(x, y);
      const textHit = at(text.left + text.width / 2, text.top + Math.min(24, text.height / 2));
      const buttonHit = at(controls.left + controls.width / 2, controls.top + controls.height / 2);
      return {
        text: textHit === document.querySelector('#avg-text') || textHit === document.querySelector('#avg-advance'),
        button: buttonHit === document.querySelector('.avg-controls button') || buttonHit?.closest('.avg-controls') != null,
      };
    });
    expect(readable.text, `${viewport.width}x${viewport.height}`).toBe(true);
    expect(readable.button, `${viewport.width}x${viewport.height}`).toBe(true);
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
  const figureBox = await box(page, '#avg-figure-slot');
  near(figureBox.x + figureBox.width / 2, stage.x + stage.width / 2, 8);
  await page.locator('#avg-hide').click();
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
  const hiddenBg = await box(page, '#avg-bg');
  expect(hiddenBg.visibility).not.toBe('hidden');
  near(hiddenBg.width, 390);
  near(hiddenBg.height, 844);
});

async function speakBand(page: Page) {
  return page.locator('.avg-speak-row').evaluate(element => {
    const row = element.getBoundingClientRect();
    const name = document.querySelector('#avg-speaker')!.getBoundingClientRect();
    const text = document.querySelector('#avg-text')!.getBoundingClientRect();
    const caps = [...element.querySelectorAll<HTMLElement>('.avg-ornament-cap')];
    const mid = element.querySelector<HTMLElement>('.avg-ornament-mid')!;
    const capBox = caps[0].getBoundingClientRect();
    const rightBox = caps[1].getBoundingClientRect();
    const capStyle = getComputedStyle(caps[0]);
    const midStyle = getComputedStyle(mid);
    return {
      image: capStyle.backgroundImage,
      midImage: midStyle.backgroundImage,
      midSize: midStyle.backgroundSize,
      capRatio: capBox.width / capBox.height,
      row: { left: row.left, right: row.right, bottom: row.bottom },
      name: { left: name.left, right: name.right },
      textTop: text.top,
      capLeft: capBox.left,
      capRight: rightBox.right,
    };
  });
}

async function dockContent(page: Page) {
  return page.locator('.avg-dock').evaluate(element => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      left: rect.left + parseFloat(style.paddingLeft),
      right: rect.right - parseFloat(style.paddingRight),
    };
  });
}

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
  expect(narration.background).toBe('rgba(0, 0, 0, 0)');
  expect(narration.boxInside).toBe(true);
  expect(await advance.evaluate(element => getComputedStyle(element).appearance)).toBe('none');
  await expect(page.locator('#avg-meta')).toBeHidden();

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
  const npcBand = await speakBand(page);
  expect(npcBand.image).toContain('page_frame_band_cap');
  expect(npcBand.midImage).toContain('page_frame_band_tile');
  expect(npcBand.midSize).toMatch(/auto/);
  expect(Math.abs(npcBand.capRatio - 460 / 320)).toBeLessThan(0.04);
  expect(Math.abs(npcBand.capLeft - npcBand.row.left)).toBeLessThan(2);
  expect(Math.abs(npcBand.capRight - npcBand.row.right)).toBeLessThan(2);
  expect(npcBand.name.right).toBeLessThan(npcBand.row.right - 24);
  expect(npcBand.textTop).toBeGreaterThanOrEqual(npcBand.row.bottom - 1);
  expect(await page.locator('#avg-figure').evaluate(element => getComputedStyle(element).filter)).not.toContain('brightness');

  const before = await plate(page, '#avg-bg');
  const figureBefore = await plate(page, '#avg-figure');
  await page.locator('#avg-hide').click();
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
  expect(await plate(page, '#avg-bg')).toEqual(before);
  // The standee keeps breathing, so the box may drift by a few pixels. A hide must not reflow it.
  const figureAfter = await plate(page, '#avg-figure');
  near(figureAfter.x, figureBefore.x, 16);
  near(figureAfter.y, figureBefore.y, 16);
  near(figureAfter.width, figureBefore.width, 16);
  near(figureAfter.height, figureBefore.height, 16);
  expect(figureAfter.fit).toBe(figureBefore.fit);
  expect(figureAfter.position).toBe(figureBefore.position);
  await page.locator('#avg-reveal').click();
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'visible');
  expect(await plate(page, '#avg-bg')).toEqual(before);

  for (const viewport of [{ width: 1280, height: 800 }, { width: 900, height: 1100 }, { width: 844, height: 390 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    const fitted = await voiceStyle();
    expect(fitted.borderImage, `${viewport.width}x${viewport.height}`).toBe('none');
    expect(fitted.background, `${viewport.width}x${viewport.height}`).toBe('rgb(58, 36, 20)');
    expect(fitted.boxInside, `${viewport.width}x${viewport.height}`).toBe(true);
    expect(fitted.speakerInside, `${viewport.width}x${viewport.height}`).toBe(true);
    expect(fitted.speakerAtLeft, `${viewport.width}x${viewport.height}`).toBe(true);
    expect(fitted.speakerIsTab, `${viewport.width}x${viewport.height}`).toBe(true);
    const npcBox = await box(page, '#avg-advance');
    const npcControls = await box(page, '.avg-controls');
    const dock = await dockContent(page);
    near(npcBox.x, dock.left, 6);
    near(npcBox.x + npcBox.width, npcControls.x + npcControls.width, 6);
    near(npcBox.x + npcBox.width, dock.right, 6);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 40 && await page.locator('#avg-name').isHidden(); i++) await advance.click();
  await expect(page.locator('#avg-name-input')).toBeVisible();
  await expect(panel).toHaveClass(/is-speech/);
  await expect(panel).toHaveClass(/is-player/);
  const playerBox = await box(page, '#avg-advance');
  const playerControls = await box(page, '.avg-controls');
  const playerDock = await dockContent(page);
  near(playerBox.x, playerDock.left, 6);
  near(playerBox.x + playerBox.width, playerControls.x + playerControls.width, 6);
  await expect(page.locator('#avg-meta')).toBeHidden();
  await expect(page.locator('.avg-speak-row')).toBeHidden();
  const nameBox = await page.locator('#avg-name-input').boundingBox();
  expect(nameBox!.height).toBeGreaterThanOrEqual(44);
  expect(await page.locator('#avg-name-input').evaluate(element => getComputedStyle(element).color)).toBe('rgb(36, 22, 12)');
  expect(await page.locator('#avg-name-roll').evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThanOrEqual(44);

  await page.locator('#avg-name-input').fill('芬里克');
  let sawPlayer = false;
  for (let i = 0; i < 80 && await page.locator('#avg-choices button').count() === 0; i++) {
    const playerSpeaking = await panel.evaluate(element => element.classList.contains('is-player') && !document.querySelector('#avg-speaker')!.hasAttribute('hidden'));
    if (playerSpeaking) {
      sawPlayer = true;
      break;
    }
    await advance.click();
  }
  expect(sawPlayer).toBe(true);
  await expect(page.locator('#avg-speaker')).toHaveText('芬里克');
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(viewport);
    const playerBand = await speakBand(page);
    expect(playerBand.image, `${viewport.width}x${viewport.height}`).toContain('page_frame_band_cap');
    expect(playerBand.midSize, `${viewport.width}x${viewport.height}`).toMatch(/auto/);
    expect(Math.abs(playerBand.capRatio - 460 / 320), `${viewport.width}x${viewport.height}`).toBeLessThan(0.04);
    expect(Math.abs(playerBand.capLeft - playerBand.row.left), `${viewport.width}x${viewport.height}`).toBeLessThan(2);
    expect(Math.abs(playerBand.capRight - playerBand.row.right), `${viewport.width}x${viewport.height}`).toBeLessThan(2);
    expect(playerBand.name.left, `${viewport.width}x${viewport.height}`).toBeGreaterThan(playerBand.row.left + 24);
    expect(playerBand.textTop, `${viewport.width}x${viewport.height}`).toBeGreaterThanOrEqual(playerBand.row.bottom - 1);
    const figure = await page.locator('#avg-player-slot').evaluate(element => {
      const rect = element.getBoundingClientRect();
      const stage = document.querySelector('#avg-stage')!.getBoundingClientRect();
      const image = document.querySelector('#avg-player') as HTMLImageElement;
      const npc = document.querySelector('#avg-figure-slot') as HTMLElement;
      const npcImage = document.querySelector('#avg-figure') as HTMLImageElement;
      const style = getComputedStyle(element);
      const tx = style.transform.startsWith('matrix(') ? Number(style.transform.split(',')[4]) : 0;
      return {
        mid: rect.x + rect.width / 2,
        npcMid: npc.getBoundingClientRect().x + npc.getBoundingClientRect().width / 2,
        limit: stage.x + stage.width * 0.5,
        narrow: stage.width < 620,
        right: style.right,
        left: style.left,
        tx,
        filter: getComputedStyle(element).filter,
        npcFilter: getComputedStyle(npc).filter,
        src: image.currentSrc || image.src,
        npcSrc: npcImage.currentSrc || npcImage.src,
        npcHidden: npcImage.hidden,
      };
    });
    expect(figure.npcHidden, `${viewport.width}x${viewport.height}`).toBe(false);
    expect(figure.npcSrc, `${viewport.width}x${viewport.height}`).toContain('1-human.webp');
    expect(figure.npcMid, `${viewport.width}x${viewport.height}`).toBeLessThan(figure.limit);
    expect(figure.npcFilter, `${viewport.width}x${viewport.height}`).toContain('brightness');
    if (figure.narrow) {
      expect(figure.right, `${viewport.width}x${viewport.height}`).toBe('0px');
      expect(Number.parseFloat(figure.left), `${viewport.width}x${viewport.height}`).toBeLessThan(0);
      expect(figure.tx, `${viewport.width}x${viewport.height}`).toBeGreaterThan(0);
    } else {
      expect(figure.mid, `${viewport.width}x${viewport.height}`).toBeGreaterThan(figure.limit);
    }
    expect(figure.src, `${viewport.width}x${viewport.height}`).toContain('protagonist.webp');
    expect(figure.filter, `${viewport.width}x${viewport.height}`).not.toContain('brightness');
  }
  for (let i = 0; i < 80 && await page.locator('#avg-choices button').count() === 0; i++) await advance.click();
  const choice = page.locator('#avg-choices button').first();
  await expect(choice).toBeVisible();
  await expect(panel).toHaveClass(/is-narration/);
  await expect(advance).toBeDisabled();
  expect(await advance.evaluate(element => getComputedStyle(element).opacity)).toBe('1');
  expect((await voiceStyle()).borderImage).toContain('torn-parchment.webp');
  expect((await voiceStyle()).background).toBe('rgba(0, 0, 0, 0)');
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
  const state = await box(page, '#state-label');
  const elapsed = await box(page, '#elapsed');
  expect(board.height).toBeGreaterThan(shell.height * 0.58);
  // The carved frame has the same margin on every side, so the picture starts a little lower than the shell.
  expect(board.y - shell.y).toBeLessThan(shell.height * 0.17);
  expect(home.x + home.width).toBeLessThanOrEqual(board.x + 2);
  expect(lives.x + lives.width).toBeLessThanOrEqual(board.x + 2);
  expect(gear.x).toBeGreaterThanOrEqual(board.x + board.width - 2);
  expect(purity.y).toBeGreaterThanOrEqual(board.y + board.height - 2);
  expect(purity.y + purity.height).toBeLessThanOrEqual(footer.y + 2);
  expect(Math.abs((purity.x + purity.width / 2) - (board.x + board.width / 2))).toBeLessThanOrEqual(8);
  expect(purity.width).toBeGreaterThan(board.width * 0.9);
  expect(purity.width).toBeLessThanOrEqual(board.width + 8);
  expect(purity.y + purity.height).toBeLessThanOrEqual(state.y + 2);
  expect(purity.y + purity.height).toBeLessThanOrEqual(elapsed.y + 2);
  expect(await page.locator('.side-right .purity').count()).toBe(0);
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

test('the purity meter sits in the bottom rail on desktop and phones', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'] })));
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.locator('#menu-start').click();
    await expect(page.locator('#title-screen')).toBeHidden();
    await expect(page.locator('#overlay')).toBeHidden();
    const board = await box(page, '.board-shell');
    const purity = await box(page, '.purity');
    const footer = await box(page, '.board-footer');
    const state = await box(page, '#state-label');
    const elapsed = await box(page, '#elapsed');
    const label = `${viewport.width}x${viewport.height}`;
    expect(purity.y, label).toBeGreaterThanOrEqual(board.y + board.height - 2);
    expect(purity.y + purity.height, label).toBeLessThanOrEqual(footer.y + 2);
    expect(Math.abs((purity.x + purity.width / 2) - (board.x + board.width / 2)), label).toBeLessThanOrEqual(8);
    expect(purity.width, label).toBeGreaterThan(board.width * 0.9);
    expect(purity.width, label).toBeLessThanOrEqual(board.width + 8);
    expect(purity.y + purity.height, label).toBeLessThanOrEqual(state.y + 2);
    expect(purity.y + purity.height, label).toBeLessThanOrEqual(elapsed.y + 2);
    expect(await page.locator('.side-right .purity').count(), label).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), label).toBe(true);
  }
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
