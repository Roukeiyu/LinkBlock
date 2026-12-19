import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../src/levels';

const active = (page: Page) => page.locator('audio[data-active="true"]');

async function srcOf(page: Page) {
  const track = active(page);
  await expect(track).toHaveCount(1);
  return track.getAttribute('src');
}

test('opening, victory scenes, and the enter crossfade use the AVG stems', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/');
  await page.locator('#menu-settings').click();
  await expect(active(page)).toHaveAttribute('src', /curious-pages-suno-v1\.ogg$/);

  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  await expect(page.locator('#avg-meta')).toContainText('初见');
  await expect(active(page)).toHaveAttribute('src', /avg-night-water-suno-v1\.ogg$/);
  const plate = await page.locator('#avg-bg').getAttribute('src');
  const fit = await page.locator('#avg-bg').evaluate(el => getComputedStyle(el).objectFit);
  const position = await page.locator('#avg-bg').evaluate(el => getComputedStyle(el).objectPosition);
  await page.locator('#avg-hide').click();
  await expect(page.locator('#avg')).toHaveClass(/is-text-hidden/);
  await expect(page.locator('#avg-bg')).toHaveAttribute('src', plate!);
  expect(await page.locator('#avg-bg').evaluate(el => getComputedStyle(el).objectFit)).toBe(fit);
  expect(await page.locator('#avg-bg').evaluate(el => getComputedStyle(el).objectPosition)).toBe(position);
  await expect(active(page)).toHaveAttribute('src', /avg-night-water-suno-v1\.ogg$/);

  await page.locator('#music-volume').evaluate((el: HTMLInputElement) => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect.poll(() => active(page).evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  await page.locator('#music-volume').evaluate((el: HTMLInputElement) => { el.value = '62'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect.poll(() => active(page).evaluate((el: HTMLAudioElement) => !el.paused && el.currentTime > 0)).toBe(true);
  await page.locator('#music-volume').evaluate((el: HTMLInputElement) => {
    el.value = '40';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('linkblock.fenglin.audio')!).musicVolume)).toBe(0.4);
  await expect(active(page)).toHaveAttribute('src', /avg-night-water-suno-v1\.ogg$/);
  await page.locator('#avg-reveal').click();

  await page.locator('#avg-skip').click();
  await expect(page.locator('#avg')).toBeHidden();
  await expect(active(page)).toHaveAttribute('src', /moonlit-grove\.ogg$/);
  await expect.poll(() => page.locator('audio').count()).toBe(2);
  const sample = () => page.evaluate(() => [...document.querySelectorAll('audio')].map(el => ({
    src: el.getAttribute('src') ?? '',
    time: el.currentTime,
    paused: el.paused,
    active: el.dataset.active ?? '',
    outgoing: el.dataset.outgoing ?? '',
  })));
  await expect.poll(async () => (await sample()).every(row => row.time > 0 && !row.paused)).toBe(true);
  const before = await sample();
  await page.waitForTimeout(500);
  const after = await sample();
  expect(before.map(row => row.src).sort()).toEqual(after.map(row => row.src).sort());
  for (const row of before) {
    const next = after.find(item => item.src === row.src);
    expect(next?.time).toBeGreaterThan(row.time);
  }
  expect(before.some(row => row.active === 'true' && /moonlit-grove\.ogg$/.test(row.src))).toBe(true);
  expect(before.some(row => row.outgoing === 'true' && /avg-night-water-suno-v1\.ogg$/.test(row.src))).toBe(true);
  await expect.poll(() => page.locator('audio').count(), { timeout: 8000 }).toBe(1);
  await expect(active(page)).toHaveAttribute('src', /moonlit-grove\.ogg$/);

  await page.locator('#home').click();
  await expect(page.locator('#title-screen')).toBeVisible();
  await expect.poll(async () => srcOf(page)).toMatch(/curious-pages-suno-v1\.ogg$/);

  await page.evaluate(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 14, cleared: [1] })));
  await page.reload();
  await page.locator('#menu-levels').click();
  await page.locator('#level-list [data-level="14"]').click();
  await expect(page.locator('#avg-meta')).toContainText('初见');
  await expect(active(page)).toHaveAttribute('src', /avg-night-water-suno-v1\.ogg$/);
  await page.locator('#avg-skip').click();
  await expect(active(page)).toHaveAttribute('src', /wisteria-boat\.ogg$/);
  expect(LEVELS.find(level => level.id === 14)?.music).toBe('wisteria-boat');
});

test('other openings keep combat music, and every chapter main, extra, and reward share stems', async ({ page }) => {
  test.setTimeout(120000);
  const cleared = [1, 2, 10, 14, 20];
  const rewards = { clear: true, ninety: true, perfect: true };
  await page.addInitScript(({ cleared, rewards }) => {
    localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 20, cleared }));
    localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({
      ...hiddenClears,
      levels: Object.fromEntries(cleared.filter(id => id > 1).map(id => [id, rewards])),
    }));
  }, { cleared, rewards });
  await page.goto('/');
  await page.locator('#menu-levels').click();
  await page.locator('#level-list [data-level="3"]').click();
  await expect(page.locator('#avg-meta')).toContainText('初见');
  await expect(active(page)).toHaveAttribute('src', /storm-lab\.ogg$/);
  expect(await srcOf(page)).not.toMatch(/avg-/);
  await page.locator('#avg-skip').click();
  await expect(page.locator('#avg')).toBeHidden();
  await expect(active(page)).toHaveAttribute('src', /storm-lab\.ogg$/);
  await expect(page.locator('audio')).toHaveCount(1);

  await page.locator('#home').click();
  await page.locator('#menu-story').click();
  for (const [levelId, kind, stem] of [
    [1, 'meetClear', 'avg-unseal-soft-suno-v1'],
    [10, 'meetClear', 'avg-unseal-soft-suno-v1'],
    [20, 'meetClear', 'avg-unseal-soft-suno-v1'],
    [2, 'giftClear', 'avg-afterglow-near-suno-v1'],
    [14, 'hiddenClear', 'avg-trueform-gaze-suno-v1'],
  ] as const) {
    await page.locator(`#story-list button[data-level="${levelId}"][data-kind="${kind}"]`).click();
    await expect(page.locator('#avg')).toBeVisible();
    await expect(active(page)).toHaveAttribute('src', new RegExp(`${stem}\\.ogg$`));
    await page.locator('#avg-skip').click();
    await expect(page.locator('#avg')).toBeHidden();
  }
  await expect.poll(async () => srcOf(page)).toMatch(/curious-pages-suno-v1/);
});

test('AVG stems fall back to mp3 when opus is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const canPlay = HTMLMediaElement.prototype.canPlayType;
    HTMLMediaElement.prototype.canPlayType = function (type: string) {
      return type.includes('ogg') ? '' : canPlay.call(this, type);
    };
  });
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(active(page)).toHaveAttribute('src', /avg-night-water-suno-v1\.mp3$/);
  await page.locator('#avg-skip').click();
  await expect(active(page)).toHaveAttribute('src', /moonlit-grove\.mp3$/);
});
