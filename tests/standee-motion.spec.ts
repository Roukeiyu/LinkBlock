import { expect, test, type Page } from '@playwright/test';

async function openStory(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  await expect.poll(() => page.locator('#avg-bg').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
}

test('standees breathe from the feet, speak only while a line is revealing, and do not fetch missing diffs', async ({ page }) => {
  const diffRequests: string[] = [];
  page.on('request', request => {
    if (/-(?:talk|blink)\.webp/.test(request.url())) diffRequests.push(request.url());
  });
  await openStory(page);
  const advance = page.locator('#avg-advance');

  let narrationQuiet = false;
  for (let i = 0; i < 6 && !narrationQuiet; i++) {
    const shot = await page.evaluate(() => {
      const figure = document.querySelector('#avg-figure') as HTMLImageElement;
      const speaker = document.querySelector('#avg-speaker') as HTMLElement;
      const motion = document.querySelector('.avg-figure-motion') as HTMLElement;
      return {
        hidden: figure.hidden,
        speaker: speaker.hidden ? '' : speaker.textContent ?? '',
        speaking: motion.classList.contains('is-speaking'),
      };
    });
    if (!shot.hidden && shot.speaker === '') {
      expect(shot.speaking).toBe(false);
      narrationQuiet = true;
      break;
    }
    await advance.click();
  }
  expect(narrationQuiet).toBe(true);

  let line = '';
  for (let i = 0; i < 16 && line.length < 12; i++) {
    await advance.click();
    const shot = await page.evaluate(() => {
      const text = document.querySelector('#avg-text')!;
      const speaker = document.querySelector('#avg-speaker') as HTMLElement;
      const motion = document.querySelector('.avg-figure-motion') as HTMLElement;
      const figure = document.querySelector('#avg-figure') as HTMLImageElement;
      return {
        speaker: speaker.hidden ? '' : speaker.textContent ?? '',
        full: text.textContent ?? '',
        pending: text.querySelector('.avg-untyped')?.textContent ?? '',
        speaking: motion.classList.contains('is-speaking'),
        src: figure.currentSrc || figure.src,
        filter: getComputedStyle(figure).filter,
      };
    });
    if (shot.speaker === '卢坎' && shot.full.length >= 12) {
      line = shot.full;
      expect(shot.speaking).toBe(true);
      expect(shot.pending.length).toBeGreaterThan(0);
      expect(shot.full.startsWith(shot.full.slice(0, shot.full.length - shot.pending.length))).toBe(true);
      expect(shot.src).toContain('1-human.webp');
      expect(shot.src).not.toContain('-talk');
      expect(shot.src).not.toContain('-blink');
      expect(shot.filter).not.toContain('brightness');
      break;
    }
  }
  expect(line.length).toBeGreaterThanOrEqual(12);

  const boxAtStart = await page.locator('#avg-text').boundingBox();
  await expect(page.locator('.avg-figure-motion')).not.toHaveClass(/is-speaking/, { timeout: 8000 });
  await expect(page.locator('#avg-text .avg-untyped')).toHaveCount(0);
  await expect(page.locator('#avg-text')).toHaveText(line);
  const boxAtEnd = await page.locator('#avg-text').boundingBox();
  expect(boxAtEnd!.height).toBeCloseTo(boxAtStart!.height, 0);
  expect(await page.locator('.avg-figure-motion').getAttribute('data-frame')).toBe('base');

  const motion = page.locator('.avg-figure-motion');
  const origin = await motion.evaluate(element => {
    const style = getComputedStyle(element);
    const [x, y] = style.transformOrigin.split(' ').map(value => Number.parseFloat(value));
    const rect = element.getBoundingClientRect();
    return { x, y, width: rect.width, height: rect.height, name: style.animationName };
  });
  expect(origin.name).toBe('avg-breathe');
  expect(Math.abs(origin.x - origin.width / 2)).toBeLessThan(2);
  expect(Math.abs(origin.y - origin.height)).toBeLessThan(2);
  const poses = new Set<string>();
  for (let i = 0; i < 6; i++) {
    poses.add(await motion.evaluate(element => getComputedStyle(element).transform));
    await page.waitForTimeout(160);
  }
  expect(poses.size).toBeGreaterThan(1);

  const slot = await page.locator('#avg-figure-slot').boundingBox();
  const stage = await page.locator('#avg-stage').boundingBox();
  expect(slot!.x + slot!.width / 2).toBeLessThan(stage!.x + stage!.width * 0.5);

  let mirrored = false;
  for (let i = 0; i < 12 && !mirrored; i++) {
    await advance.click();
    mirrored = await page.evaluate(() => {
      const speaker = document.querySelector('#avg-speaker') as HTMLElement;
      const figure = document.querySelector('#avg-figure') as HTMLImageElement;
      const motion = document.querySelector('.avg-figure-motion') as HTMLElement;
      const name = speaker.hidden ? '' : speaker.textContent ?? '';
      return name === '我' && (figure.currentSrc || figure.src).includes('protagonist.webp') && motion.classList.contains('is-mirror');
    });
  }
  expect(mirrored).toBe(true);
  await expect(motion).toHaveCSS('animation-name', 'avg-breathe-mirror');
  expect(diffRequests).toEqual([]);

  const review = await page.goto('/review/rewards.html');
  expect(review?.ok()).toBe(true);
  await expect(page.locator('h1')).toBeVisible();
  expect(diffRequests).toEqual([]);
});

test('reduced motion keeps the standee still and shows the line at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openStory(page);
  const advance = page.locator('#avg-advance');
  let checked = false;
  for (let i = 0; i < 12 && !checked; i++) {
    await advance.click();
    checked = await page.evaluate(() => {
      const speaker = document.querySelector('#avg-speaker') as HTMLElement;
      const text = document.querySelector('#avg-text')!;
      const motion = document.querySelector('.avg-figure-motion') as HTMLElement;
      const style = getComputedStyle(motion);
      const name = speaker.hidden ? '' : speaker.textContent ?? '';
      if (name !== '卢坎' || (text.textContent ?? '').length < 8) return false;
      if (motion.classList.contains('is-speaking')) return false;
      if (text.querySelector('.avg-untyped')) return false;
      if (style.animationName !== 'none') return false;
      const transform = style.transform;
      return transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)';
    });
  }
  expect(checked).toBe(true);
});
