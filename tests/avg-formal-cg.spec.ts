import { expect, test, type Page } from '@playwright/test';

const SCENES = [
  {
    kind: 'meetClear',
    base: /cg\/1\/meet-monster\.webp/,
    diff: /cg\/1\/meet-monster-2\.webp/,
    before: '好像还来得及改口。',
    at: '不行。',
  },
  {
    kind: 'giftClear',
    base: /cg\/1\/gift-monster\.webp/,
    diff: /cg\/1\/gift-monster-2\.webp/,
    before: '两件事挤在一块儿，我说不顺。',
    at: '他笑了一下，这次笑得很短',
  },
  {
    kind: 'hiddenClear',
    base: /cg\/1\/hidden-monster\.webp/,
    diff: /cg\/1\/hidden-monster-2\.webp/,
    before: '尾巴却轻轻扫过我的小腿。',
    at: '又在最后一寸停住',
  },
] as const;

async function openJournalScene(page: Page, kind: string, form: 'human' | 'monster' = 'monster') {
  await page.addInitScript(characterForm => {
    localStorage.setItem('linkblock.fenglin.character-form', characterForm);
    localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 4, cleared: [1, 2, 3] }));
    localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({ clear: true, ninety: true, perfect: true }));
    localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:meet', '1:meetClear', '1:gift', '1:giftClear', '1:hidden', '1:hiddenClear'] }));
  }, form);
  await page.goto('/');
  await page.locator('#menu-story').click();
  await page.locator(`#story-list button[data-level="1"][data-kind="${kind}"]`).click();
  await expect(page.locator('#avg')).toBeVisible();
}

async function advanceUntil(page: Page, snippet: string) {
  for (let i = 0; i < 240; i++) {
    if (!await page.locator('#avg').isVisible()) throw new Error(`scene closed before ${snippet}`);
    const text = await page.locator('#avg-text').textContent();
    if (text?.includes(snippet)) return;
    const choice = page.locator('#avg-choices button').first();
    if (await choice.isVisible()) await choice.click();
    else await page.locator('#avg-advance').click();
  }
  throw new Error(`did not reach ${snippet}`);
}

test('chapter 1 monster-form formal CGs load, hide standees, and crossfade to the differential', async ({ page }) => {
  test.setTimeout(120_000);
  const failed: string[] = [];
  page.on('response', response => {
    if (response.url().includes('/cg/1/') && response.status() !== 200) failed.push(`${response.status()} ${response.url()}`);
  });
  page.on('pageerror', error => failed.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') failed.push(message.text());
  });

  for (const scene of SCENES) {
    await openJournalScene(page, scene.kind, 'monster');
    await expect(page.locator('#avg')).toHaveClass(/is-formal-cg/);
    await expect(page.locator('#avg-bg')).toHaveAttribute('src', scene.base);
    await expect.poll(() => page.locator('#avg-bg').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1536);
    await expect(page.locator('#avg-figure-slot')).toHaveClass(/is-off/);
    await expect(page.locator('#avg-player-slot')).toHaveClass(/is-off/);
    await expect(page.locator('#avg-advance')).toBeVisible();
    await expect(page.locator('.avg-panel')).toBeVisible();
    await advanceUntil(page, scene.before);
    await expect(page.locator('#avg-bg')).toHaveAttribute('src', scene.base);
    await advanceUntil(page, scene.at);
    await expect.poll(async () => {
      const current = await page.locator('#avg-bg').getAttribute('src');
      const incoming = await page.locator('#avg-bg-next').getAttribute('src');
      return `${current ?? ''} ${incoming ?? ''}`;
    }).toMatch(scene.diff);
    await expect.poll(() => page.locator('#avg-bg').getAttribute('src'), { timeout: 2000 }).toMatch(scene.diff);
    await expect(page.locator('#avg-figure-slot')).toHaveClass(/is-off/);
    await expect(page.locator('#avg-player-slot')).toHaveClass(/is-off/);
    for (let i = 0; i < 8; i++) {
      const current = await page.locator('#avg-bg').getAttribute('src') ?? '';
      if (scene.base.test(current) && !/-2\.webp/.test(current)) break;
      await page.locator('#avg-back').click();
    }
    await expect.poll(async () => {
      const current = await page.locator('#avg-bg').getAttribute('src') ?? '';
      const incoming = await page.locator('#avg-bg-next').getAttribute('src') ?? '';
      return `${current} ${incoming}`;
    }).toMatch(scene.base);
    await expect.poll(() => page.locator('#avg-bg').getAttribute('src')).toMatch(scene.base);
  }

  for (const file of [
    'meet-monster.webp', 'meet-monster-2.webp',
    'gift-monster.webp', 'gift-monster-2.webp',
    'hidden-monster.webp', 'hidden-monster-2.webp',
  ]) {
    const response = await page.request.get(`/cg/1/${file}`);
    expect(response.status(), file).toBe(200);
    expect(response.headers()['content-type'] ?? '', file).toMatch(/image\/webp/);
  }
  for (const file of [
    'meet-human.webp', 'meet-human-2.webp',
    'gift-human.webp', 'gift-human-2.webp',
    'hidden-human.webp', 'hidden-human-2.webp',
  ]) {
    const response = await page.request.get(`/cg/1/${file}`);
    expect(response.headers()['content-type'] ?? '', file).not.toMatch(/image\/webp/);
  }
  expect(failed).toEqual([]);
});

test('chapter 1 human form keeps placeholder CGs and standees', async ({ page }) => {
  const failed: string[] = [];
  page.on('response', response => {
    if (response.url().includes('/cg/1/') && response.status() !== 200) failed.push(`${response.status()} ${response.url()}`);
  });
  await openJournalScene(page, 'meetClear', 'human');
  await expect(page.locator('#avg')).not.toHaveClass(/is-formal-cg/);
  await expect(page.locator('#avg-bg')).toHaveAttribute('src', /levels\/1\/v10\/restored\.webp/);
  await expect(page.locator('#avg-figure-slot')).not.toHaveClass(/is-off/);
  await advanceUntil(page, '不行。');
  await expect(page.locator('#avg-bg')).toHaveAttribute('src', /levels\/1\/v10\/restored\.webp/);
  await expect(page.locator('#avg')).not.toHaveClass(/is-formal-cg/);
  expect(failed).toEqual([]);
});

test('later chapters keep placeholder CGs and standees', async ({ page }) => {
  await page.addInitScript(() => {
    const earned = { clear: true, ninety: true, perfect: true };
    localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 5, cleared: [1, 2, 3, 4] }));
    localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({
      clear: true, ninety: true, perfect: true, levels: { 2: earned },
    }));
    localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['2:meetClear'] }));
  });
  await page.goto('/');
  await page.locator('#menu-story').click();
  await page.locator('#story-list button[data-level="2"][data-kind="meetClear"]').click();
  await expect(page.locator('#avg')).toBeVisible();
  await expect(page.locator('#avg')).not.toHaveClass(/is-formal-cg/);
  await expect(page.locator('#avg-bg')).toHaveAttribute('src', /levels\/2\/v11\/restored\.webp/);
  await expect(page.locator('#avg-figure-slot')).not.toHaveClass(/is-off/);
});
