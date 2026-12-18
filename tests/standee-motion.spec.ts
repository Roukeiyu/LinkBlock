import { expect, test, type Page } from '@playwright/test';

function opaqueWidth(data: number[], y0: number, y1: number, w: number) {
  let left = w;
  let right = -1;
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < w; x++) {
      if ((data[(y * w + x) * 4 + 3] ?? 0) <= 40) continue;
      if (x < left) left = x;
      if (x > right) right = x;
    }
  }
  return right < left ? 0 : right - left;
}

/** Compare a low inhale with a high one. The chest moves; the feet stay put; the head moves less. */
async function sampleBreath(page: Page) {
  const shots: { inhale: number; data: number[]; w: number; h: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const shot = await page.evaluate(() => {
      const canvas = document.querySelector('.avg-figure-canvas') as HTMLCanvasElement | null;
      const motion = document.querySelector('.avg-figure-motion') as HTMLElement;
      if (!canvas || canvas.width < 2) return null;
      const w = 120;
      const h = 160;
      const copy = document.createElement('canvas');
      copy.width = w;
      copy.height = h;
      const context = copy.getContext('2d', { willReadFrequently: true });
      if (!context) return null;
      context.drawImage(canvas, 0, 0, w, h);
      return { inhale: Number(motion.dataset.inhale ?? '0'), data: Array.from(context.getImageData(0, 0, w, h).data), w, h };
    });
    if (shot) shots.push(shot);
    await page.waitForTimeout(180);
  }
  expect(shots.length).toBeGreaterThan(8);
  const low = shots.reduce((best, shot) => shot.inhale < best.inhale ? shot : best);
  const high = shots.reduce((best, shot) => shot.inhale > best.inhale ? shot : best);
  expect(high.inhale - low.inhale).toBeGreaterThan(0.28);
  const width = (shot: { data: number[]; h: number; w: number }, y0: number, y1: number) => opaqueWidth(shot.data, y0, y1, shot.w);
  const bottom = { low: width(low, low.h - 14, low.h - 2), high: width(high, high.h - 14, high.h - 2) };
  const chest = { low: width(low, Math.round(low.h * 0.36), Math.round(low.h * 0.5)), high: width(high, Math.round(high.h * 0.36), Math.round(high.h * 0.5)) };
  const head = { low: width(low, Math.round(low.h * 0.08), Math.round(low.h * 0.18)), high: width(high, Math.round(high.h * 0.08), Math.round(high.h * 0.18)) };
  return {
    bottom: high.inhale >= low.inhale ? bottom.high - bottom.low : bottom.low - bottom.high,
    chest: chest.high - chest.low,
    head: Math.abs(head.high - head.low),
  };
}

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
    if (/-(?:talk(?:-[a-z0-9]+)?|blink)\.webp/.test(request.url())) diffRequests.push(request.url());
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
  const idleFrame = await page.locator('.avg-figure-motion').getAttribute('data-frame');
  expect(idleFrame === 'base' || idleFrame === 'blink').toBe(true);

  const motion = page.locator('.avg-figure-motion');
  await expect(motion).toHaveAttribute('data-renderer', 'webgl');
  const posed = await motion.evaluate(element => {
    const style = getComputedStyle(element);
    return { name: style.animationName, transform: style.transform };
  });
  expect(posed.name).toBe('none');
  expect(posed.transform === 'none' || posed.transform === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true);
  expect(await motion.getAttribute('data-ears')).toBeNull();

  const slot = await page.locator('#avg-figure-slot').boundingBox();
  const stage = await page.locator('#avg-stage').boundingBox();
  expect(slot!.x + slot!.width / 2).toBeLessThan(stage!.x + stage!.width * 0.5);
  await page.locator('#avg-stage').screenshot({ path: '/opt/cursor/artifacts/lukan-breath.png' });
  const breath = await sampleBreath(page);
  expect(Math.abs(breath.bottom)).toBeLessThanOrEqual(1);
  expect(breath.chest).toBeGreaterThan(0);
  expect(breath.head).toBeLessThanOrEqual(Math.max(1, breath.chest));

  let player = false;
  for (let i = 0; i < 12 && !player; i++) {
    await advance.click();
    player = await page.evaluate(() => {
      const speaker = document.querySelector('#avg-speaker') as HTMLElement;
      const figure = document.querySelector('#avg-figure') as HTMLImageElement;
      const panel = document.querySelector('.avg-panel') as HTMLElement;
      const name = speaker.hidden ? '' : speaker.textContent ?? '';
      return name === '我' && panel.classList.contains('is-player') && (figure.currentSrc || figure.src).includes('protagonist.webp');
    });
  }
  expect(player).toBe(true);
  const playerBox = await page.locator('#avg-figure-slot').boundingBox();
  const playerStage = await page.locator('#avg-stage').boundingBox();
  expect(playerBox!.x + playerBox!.width / 2).toBeGreaterThan(playerStage!.x + playerStage!.width * 0.5);
  await page.locator('#avg-stage').screenshot({ path: '/opt/cursor/artifacts/player-standee-right.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  const phone = await page.evaluate(() => {
    const slot = document.querySelector('#avg-figure-slot') as HTMLElement;
    const rect = slot.getBoundingClientRect();
    const stage = document.querySelector('#avg-stage')!.getBoundingClientRect();
    const controls = document.querySelector('.avg-controls')!.getBoundingClientRect();
    const style = getComputedStyle(slot);
    const tx = style.transform.startsWith('matrix(') ? Number(style.transform.split(',')[4]) : 0;
    return {
      right: style.right,
      left: style.left,
      tx,
      seenLeft: Math.max(rect.left, stage.left),
      seenRight: Math.min(rect.right, stage.right),
      stageLeft: stage.left,
      stageRight: stage.right,
      controlsTop: controls.top,
      stageBottom: stage.bottom,
    };
  });
  expect(phone.right).toBe('0px');
  expect(Number.parseFloat(phone.left)).toBeLessThan(0);
  expect(phone.tx).toBeGreaterThan(0);
  expect(phone.seenRight).toBeGreaterThan(phone.seenLeft);
  expect(phone.stageRight - phone.seenRight).toBeLessThan(28);
  expect(phone.controlsTop).toBeLessThan(phone.stageBottom);
  await page.locator('#avg-stage').screenshot({ path: '/opt/cursor/artifacts/player-standee-right-mobile.png' });
  const requested = [...new Set(diffRequests.map(url => url.split('/').pop()))].sort();
  expect(requested).toEqual([
    '1-human-blink.webp?v=avg-diff-1',
    '1-human-talk-half.webp?v=avg-diff-1',
    '1-human-talk.webp?v=avg-diff-1',
  ]);

  const beforeReview = diffRequests.length;
  const review = await page.goto('/review/rewards.html');
  expect(review?.ok()).toBe(true);
  await expect(page.locator('h1')).toBeVisible();
  expect(diffRequests).toHaveLength(beforeReview);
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
      if (motion.dataset.frame && motion.dataset.frame !== 'base') return false;
      const talk = document.querySelector('#avg-figure-talk') as HTMLImageElement;
      if (talk.classList.contains('is-on')) return false;
      const transform = style.transform;
      return transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)';
    });
  }
  expect(checked).toBe(true);
});

test('卢坎 swaps base, talk, and blink without moving the frame', async ({ page }) => {
  const failed: string[] = [];
  page.on('response', response => {
    if (/1-human-(?:talk(?:-[a-z0-9]+)?|blink)\.webp/.test(response.url()) && response.status() >= 400) {
      failed.push(`${response.status()} ${response.url()}`);
    }
  });
  await openStory(page);
  const advance = page.locator('#avg-advance');
  const frame = page.locator('.avg-figure-motion');
  const slot = page.locator('#avg-figure-slot');

  for (let i = 0; i < 10; i++) {
    const ready = await page.evaluate(() => {
      const figure = document.querySelector('#avg-figure') as HTMLImageElement;
      const talk = document.querySelector('#avg-figure-talk') as HTMLImageElement;
      const blink = document.querySelector('#avg-figure-blink') as HTMLImageElement;
      const src = figure.currentSrc || figure.src;
      return !figure.hidden && src.includes('/1-human.webp') && !/1-human-(?:talk|blink)/.test(src)
        && talk.naturalWidth === 864 && blink.naturalWidth === 864;
    });
    if (ready) break;
    await advance.click();
  }
  await expect.poll(() => page.locator('#avg-figure-talk').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(864);
  await expect.poll(() => page.locator('#avg-figure-blink').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(864);

  const measure = () => slot.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
  });

  let sawTalk = false;
  for (let i = 0; i < 14 && !sawTalk; i++) {
    const before = await page.evaluate(() => {
      const speaker = document.querySelector('#avg-speaker') as HTMLElement;
      return speaker.hidden ? '' : speaker.textContent ?? '';
    });
    await advance.click();
    const shot = await page.evaluate(() => {
      const speaker = document.querySelector('#avg-speaker') as HTMLElement;
      const text = document.querySelector('#avg-text')!.textContent ?? '';
      return { name: speaker.hidden ? '' : speaker.textContent ?? '', length: text.length };
    });
    if (shot.name !== '卢坎' || shot.length < 18 || before === '卢坎' && shot.length < 18) continue;
    try {
      await expect.poll(() => frame.getAttribute('data-frame'), { timeout: 2000 }).toBe('talk');
      sawTalk = true;
    } catch {
      sawTalk = false;
    }
  }
  expect(sawTalk).toBe(true);
  const atTalk = await measure();
  await slot.screenshot({ path: '/opt/cursor/artifacts/lukan-talk.png' });

  await expect.poll(() => frame.getAttribute('data-frame'), { timeout: 15000 }).toBe('base');
  const atBase = await measure();
  expect(Math.abs(atBase.x - atTalk.x)).toBeLessThan(1);
  expect(Math.abs(atBase.y - atTalk.y)).toBeLessThan(1);
  expect(Math.abs(atBase.w - atTalk.w)).toBeLessThan(1);
  expect(Math.abs(atBase.h - atTalk.h)).toBeLessThan(1);
  await slot.screenshot({ path: '/opt/cursor/artifacts/lukan-base.png' });
  // A blink period is at most 6.5s, so the next close falls inside this wait.
  await expect.poll(() => frame.getAttribute('data-frame'), { timeout: 8000, intervals: [16] }).toBe('blink');
  const atBlink = await measure();
  expect(Math.abs(atBlink.x - atTalk.x)).toBeLessThan(1);
  expect(Math.abs(atBlink.y - atTalk.y)).toBeLessThan(1);
  expect(Math.abs(atBlink.w - atTalk.w)).toBeLessThan(1);
  expect(Math.abs(atBlink.h - atTalk.h)).toBeLessThan(1);
  await slot.screenshot({ path: '/opt/cursor/artifacts/lukan-blink.png' });

  const layers = await page.evaluate(() => {
    const figure = document.querySelector('#avg-figure') as HTMLImageElement;
    const talk = document.querySelector('#avg-figure-talk') as HTMLImageElement;
    const blinkImg = document.querySelector('#avg-figure-blink') as HTMLImageElement;
    return {
      base: `${figure.naturalWidth}x${figure.naturalHeight}`,
      talk: `${talk.naturalWidth}x${talk.naturalHeight}`,
      blink: `${blinkImg.naturalWidth}x${blinkImg.naturalHeight}`,
      src: figure.currentSrc || figure.src,
    };
  });
  expect(layers).toMatchObject({ base: '864x1152', talk: '864x1152', blink: '864x1152' });
  expect(layers.src).toContain('/1-human.webp');
  expect(layers.src).not.toMatch(/1-human-(?:talk|blink)/);
  expect(failed).toEqual([]);
});

function earPeak(value: string | null) {
  const [left, right] = (value ?? '0:0').split(':').map(Number);
  return Math.max(Math.abs(left ?? 0), Math.abs(right ?? 0));
}

/**
 * The tall ear is the topmost spike. Its point is only the first rows — lower rows
 * are the wider base, which stays near the pivot. The short ear is the leftmost
 * opaque pixel a little below that spike.
 */
function earTips(data: number[], w: number, h: number) {
  let top = -1;
  for (let y = 0; y < h && top < 0; y++) {
    for (let x = 0; x < w; x++) {
      if ((data[(y * w + x) * 4 + 3] ?? 0) > 40) { top = y; break; }
    }
  }
  if (top < 0) return null;
  const yTip = Math.min(h, top + 8);
  let sx = 0;
  let n = 0;
  for (let y = top; y < yTip; y++) {
    for (let x = 0; x < w; x++) {
      if ((data[(y * w + x) * 4 + 3] ?? 0) <= 40) continue;
      sx += x;
      n++;
    }
  }
  const y0 = Math.min(h - 1, top + Math.round(h * 0.025));
  const y1 = Math.min(h, top + Math.round(h * 0.055));
  let shortLeft = w;
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < w; x++) {
      if ((data[(y * w + x) * 4 + 3] ?? 0) <= 40) continue;
      if (x < shortLeft) shortLeft = x;
      break;
    }
  }
  if (n < 4 || shortLeft === w) return null;
  return { top, tipX: sx / n, shortLeft };
}

test('卢坎 monster form blends mouth and blink diffs and flicks the wolf ears', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.character-form', 'monster'));
  const failed: string[] = [];
  const requested: string[] = [];
  page.on('response', response => {
    if (/1-monster-(?:talk(?:-[a-z0-9]+)?|blink)\.webp/.test(response.url()) && response.status() >= 400) {
      failed.push(`${response.status()} ${response.url()}`);
    }
  });
  page.on('request', request => {
    const name = request.url().split('/').pop() ?? '';
    if (/1-monster-(?:talk(?:-[a-z0-9]+)?|blink)\.webp/.test(name)) requested.push(name.split('?')[0] ?? name);
  });
  await openStory(page);
  const advance = page.locator('#avg-advance');
  const frame = page.locator('.avg-figure-motion');

  for (let i = 0; i < 8; i++) {
    const ready = await page.evaluate(() => {
      const figure = document.querySelector('#avg-figure') as HTMLImageElement;
      const talk = document.querySelector('#avg-figure-talk') as HTMLImageElement;
      const blink = document.querySelector('#avg-figure-blink') as HTMLImageElement;
      const src = figure.currentSrc || figure.src;
      return !figure.hidden && /\/1-monster\.webp/.test(src) && !/1-monster-(?:talk|blink|mood)/.test(src)
        && talk.naturalWidth === 864 && blink.naturalWidth === 864;
    });
    if (ready) break;
    await advance.click();
  }
  await expect.poll(() => page.locator('#avg-figure-talk').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(864);
  await expect.poll(() => page.locator('#avg-figure-blink').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(864);
  await expect(frame).toHaveAttribute('data-ears', 'on');
  await expect(frame).toHaveAttribute('data-renderer', 'webgl');
  expect([...new Set(requested)].sort()).toEqual([
    '1-monster-blink.webp',
    '1-monster-talk-half.webp',
    '1-monster-talk.webp',
  ]);

  let talk = false;
  for (let i = 0; i < 6 && !talk; i++) {
    const before = await page.evaluate(() => {
      const speaker = document.querySelector('#avg-speaker') as HTMLElement;
      const motion = document.querySelector('.avg-figure-motion') as HTMLElement;
      return { name: speaker.hidden ? '' : speaker.textContent ?? '', speaking: motion.classList.contains('is-speaking') };
    });
    if (!(before.name === '卢坎' && before.speaking)) await advance.click();
    const shot = await page.evaluate(() => {
      const speaker = document.querySelector('#avg-speaker') as HTMLElement;
      const motion = document.querySelector('.avg-figure-motion') as HTMLElement;
      const figure = document.querySelector('#avg-figure') as HTMLImageElement;
      return {
        name: speaker.hidden ? '' : speaker.textContent ?? '',
        speaking: motion.classList.contains('is-speaking'),
        ears: motion.dataset.ears ?? '',
        src: figure.currentSrc || figure.src,
      };
    });
    if (shot.name !== '卢坎' || !shot.speaking || shot.ears !== 'on' || !/\/1-monster\.webp/.test(shot.src)) continue;
    try {
      await expect.poll(() => frame.getAttribute('data-frame'), { timeout: 2000 }).toBe('talk');
      talk = true;
    } catch {
      talk = false;
    }
  }
  expect(talk).toBe(true);

  await expect(frame).not.toHaveClass(/is-speaking/, { timeout: 8000 });
  await expect(frame).toHaveAttribute('data-ears', 'on');

  const sample = () => page.evaluate(() => {
    const canvas = document.querySelector('.avg-figure-canvas') as HTMLCanvasElement | null;
    const motion = document.querySelector('.avg-figure-motion') as HTMLElement;
    if (!canvas || canvas.width < 2) return null;
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(canvas, 0, 0);
    return {
      ear: motion.dataset.ear ?? '0:0',
      speaking: motion.classList.contains('is-speaking'),
      data: Array.from(context.getImageData(0, 0, copy.width, copy.height).data),
      w: copy.width,
      h: copy.height,
    };
  });

  await expect.poll(() => frame.getAttribute('data-ear').then(earPeak), { timeout: 9000, intervals: [30] }).toBeGreaterThan(0.7);
  const peak = await sample();
  expect(peak).not.toBeNull();
  expect(peak!.speaking).toBe(false);
  expect(earPeak(peak!.ear)).toBeGreaterThan(0.45);

  await expect.poll(() => frame.getAttribute('data-ear').then(earPeak), { timeout: 800, intervals: [16] }).toBeLessThan(0.05);
  const rest = await sample();
  expect(rest).not.toBeNull();

  const peakEars = earTips(peak!.data, peak!.w, peak!.h);
  const restEars = earTips(rest!.data, rest!.w, rest!.h);
  expect(peakEars, `${peak!.w}x${peak!.h}`).not.toBeNull();
  expect(restEars).not.toBeNull();
  const earMove = Math.max(Math.abs(peakEars!.tipX - restEars!.tipX), Math.abs(peakEars!.shortLeft - restEars!.shortLeft));
  expect(earMove, JSON.stringify({ peak: peakEars, rest: restEars, ear: peak!.ear })).toBeGreaterThan(2);

  await expect.poll(() => frame.getAttribute('data-frame'), { timeout: 8000, intervals: [16] }).toBe('blink');
  const layers = await page.evaluate(() => {
    const figure = document.querySelector('#avg-figure') as HTMLImageElement;
    const talkImg = document.querySelector('#avg-figure-talk') as HTMLImageElement;
    const blinkImg = document.querySelector('#avg-figure-blink') as HTMLImageElement;
    return {
      base: `${figure.naturalWidth}x${figure.naturalHeight}`,
      talk: `${talkImg.naturalWidth}x${talkImg.naturalHeight}`,
      blink: `${blinkImg.naturalWidth}x${blinkImg.naturalHeight}`,
      src: figure.currentSrc || figure.src,
    };
  });
  expect(layers).toMatchObject({ base: '864x1152', talk: '864x1152', blink: '864x1152' });
  expect(layers.src).toContain('/1-monster.webp');
  expect(layers.src).not.toMatch(/1-monster-(?:talk|blink)/);
  expect(failed).toEqual([]);
});

test('reduced motion holds the monster ears and the mouth still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.character-form', 'monster'));
  await openStory(page);
  const advance = page.locator('#avg-advance');
  const frame = page.locator('.avg-figure-motion');
  let ready = false;
  for (let i = 0; i < 8 && !ready; i++) {
    ready = await page.evaluate(() => {
      const figure = document.querySelector('#avg-figure') as HTMLImageElement;
      const speaker = document.querySelector('#avg-speaker') as HTMLElement;
      const src = figure.currentSrc || figure.src;
      const name = speaker.hidden ? '' : speaker.textContent ?? '';
      return !figure.hidden && name === '卢坎' && /\/1-monster\.webp/.test(src);
    });
    if (!ready) await advance.click();
  }
  expect(ready).toBe(true);
  await expect(frame).toHaveAttribute('data-ears', 'on');
  await expect(frame).toHaveAttribute('data-frame', 'base');
  const seen: number[] = [];
  for (let i = 0; i < 8; i++) {
    seen.push(earPeak(await frame.getAttribute('data-ear')));
    await page.waitForTimeout(200);
  }
  expect(Math.max(...seen)).toBe(0);
  expect(await frame.getAttribute('data-frame')).toBe('base');
});
