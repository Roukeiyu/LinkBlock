import { expect, test, type Page } from '@playwright/test';

const CHAPTERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20] as const;

const SCENES = [
  {
    kind: 'meetClear',
    base: /cg\/1\/meet-monster\.webp/,
    diff: /cg\/1\/meet-monster-diff\.webp/,
    before: '好像还来得及改口。',
    at: '不行。',
  },
  {
    kind: 'giftClear',
    base: /cg\/1\/gift-monster\.webp/,
    diff: /cg\/1\/gift-monster-diff\.webp/,
    before: '两件事挤在一块儿，我说不顺。',
    at: '他笑了一下，这次笑得很短',
  },
  {
    kind: 'hiddenClear',
    base: /cg\/1\/hidden-monster\.webp/,
    diff: /cg\/1\/hidden-monster-diff\.webp/,
    before: '尾巴却轻轻扫过我的小腿。',
    at: '又在最后一寸停住',
  },
] as const;

async function openJournalScene(page: Page, kind: string, form: 'human' | 'monster' = 'monster', level = 1) {
  await page.addInitScript(({ characterForm, chapter }) => {
    const earned = { clear: true, ninety: true, perfect: true };
    localStorage.setItem('linkblock.fenglin.character-form', characterForm);
    localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({
      version: 3, unlocked: 20, cleared: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    }));
    localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({
      clear: true, ninety: true, perfect: true, levels: { [chapter]: earned },
    }));
    localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({
      seen: [`${chapter}:meet`, `${chapter}:meetClear`, `${chapter}:gift`, `${chapter}:giftClear`, `${chapter}:hidden`, `${chapter}:hiddenClear`],
    }));
  }, { characterForm: form, chapter: level });
  await page.goto('/');
  await page.locator('#menu-story').click();
  await page.locator(`#story-list button[data-level="${level}"][data-kind="${kind}"]`).click();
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

async function expectFormalPan(page: Page) {
  await expect(page.locator('#avg')).toHaveClass(/is-formal-cg/);
  const plate = page.locator('.avg-plate');
  await expect.poll(() => plate.evaluate(el => getComputedStyle(el).animationName)).toBe('avg-cg-drift');
  await expect(page.locator('#avg-bg')).toHaveCSS('object-fit', 'cover');
  const box = await page.locator('#avg-stage').evaluate(stage => {
    const rect = stage.getBoundingClientRect();
    return rect.width / rect.height;
  });
  expect(box).toBeGreaterThan(1.5);
}

test('chapter 1 monster-form formal CGs load, hide standees, pan in 16:9, and crossfade to the differential', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 800 });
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
    await expectFormalPan(page);
    await expect(page.locator('#avg-bg')).toHaveAttribute('src', scene.base);
    await expect.poll(() => page.locator('#avg-bg').evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([1600, 1200]);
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
      if (scene.base.test(current) && !/-diff\.webp/.test(current)) break;
      await page.locator('#avg-back').click();
    }
    await expect.poll(async () => {
      const current = await page.locator('#avg-bg').getAttribute('src') ?? '';
      const incoming = await page.locator('#avg-bg-next').getAttribute('src') ?? '';
      return `${current} ${incoming}`;
    }).toMatch(scene.base);
    await expect.poll(() => page.locator('#avg-bg').getAttribute('src')).toMatch(scene.base);
  }

  expect(failed).toEqual([]);
});

test('chapter 1 human form keeps scene backgrounds and standees', async ({ page }) => {
  const failed: string[] = [];
  const formalRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/cg/1/')) formalRequests.push(request.url());
  });
  await openJournalScene(page, 'meetClear', 'human');
  await expect(page.locator('#avg')).not.toHaveClass(/is-formal-cg/);
  await expect(page.locator('#avg-bg')).toHaveAttribute('src', /review\/backgrounds\/1-bg-clear\.webp/);
  await expect(page.locator('#avg-figure-slot')).not.toHaveClass(/is-off/);
  await advanceUntil(page, '不行。');
  await expect(page.locator('#avg-bg')).toHaveAttribute('src', /review\/backgrounds\/1-bg-clear\.webp/);
  await expect(page.locator('#avg')).not.toHaveClass(/is-formal-cg/);
  expect(formalRequests).toEqual([]);
  expect(failed).toEqual([]);
});

test('chapter 1 monster-form opening scenes keep standees and the clean background', async ({ page }) => {
  const formalRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/cg/1/')) formalRequests.push(request.url());
  });
  await openJournalScene(page, 'meet', 'monster');
  await expect(page.locator('#avg')).not.toHaveClass(/is-formal-cg/);
  await expect(page.locator('#avg-bg')).toHaveAttribute('src', /review\/backgrounds\/1-bg-clear\.webp/);
  for (let i = 0; i < 12 && await page.locator('#avg-figure-slot').evaluate(slot => slot.classList.contains('is-off')); i++) {
    await page.locator('#avg-advance').click();
  }
  await expect(page.locator('#avg-figure-slot')).not.toHaveClass(/is-off/);
  await expect(page.locator('#avg-figure')).toHaveAttribute('src', /\/1-monster\.webp/);
  await expect(page.locator('#avg')).not.toHaveClass(/is-formal-cg/);
  expect(formalRequests).toEqual([]);
});

for (const chapter of CHAPTERS.filter(id => id !== 1)) {
  test(`chapter ${chapter} monster-form AVG plays the formal CG and hides standees`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const failed: string[] = [];
    page.on('response', response => {
      if (response.url().includes(`/cg/${chapter}/`) && response.status() !== 200) failed.push(`${response.status()} ${response.url()}`);
    });
    await openJournalScene(page, 'meetClear', 'monster', chapter);
    await expectFormalPan(page);
    await expect(page.locator('#avg-bg')).toHaveAttribute('src', new RegExp(`cg/${chapter}/meet-monster\\.webp`));
    await expect.poll(() => page.locator('#avg-bg').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1600);
    await expect(page.locator('#avg-figure-slot')).toHaveClass(/is-off/);
    expect(failed).toEqual([]);
  });
}

test('chapter 1 monster-form gallery shows the formal CG plates', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('linkblock.fenglin.character-form', 'monster');
    localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 4, cleared: [1, 2, 3] }));
    localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({ clear: true, ninety: true, perfect: true }));
  });
  await page.goto('/');
  await page.locator('#menu-gallery').click();
  await expect(page.locator('.gallery-item[data-level="1"][data-reward="clear"] img')).toHaveAttribute('src', /cg\/1\/meet-monster\.webp/);
  await expect(page.locator('.gallery-item[data-level="1"][data-reward="ninety"] img')).toHaveAttribute('src', /cg\/1\/gift-monster\.webp/);
  await expect(page.locator('.gallery-item[data-level="1"][data-reward="perfect"] img')).toHaveAttribute('src', /cg\/1\/hidden-monster\.webp/);
  await page.locator('.gallery-item[data-level="1"][data-reward="clear"]').click();
  await expect(page.locator('#viewer-img')).toHaveAttribute('src', /cg\/1\/meet-monster\.webp/);
  await expect.poll(() => page.locator('#viewer-img').evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([1600, 1200]);
});

test('review-page Chapter 1–20 monster-form CG files remain available', async ({ page }) => {
  for (const chapter of CHAPTERS) {
    for (const file of [
      'meet-monster.webp', 'meet-monster-diff.webp',
      'gift-monster.webp', 'gift-monster-diff.webp',
      'hidden-monster.webp', 'hidden-monster-diff.webp',
    ]) {
      const response = await page.request.get(`/cg/${chapter}/${file}`);
      expect(response.status(), `${chapter}/${file}`).toBe(200);
      expect(response.headers()['content-type'] ?? '', `${chapter}/${file}`).toMatch(/image\/webp/);
    }
    for (const file of [
      'meet-human.webp', 'meet-human-diff.webp',
      'gift-human.webp', 'gift-human-diff.webp',
      'hidden-human.webp', 'hidden-human-diff.webp',
    ]) {
      const response = await page.request.get(`/cg/${chapter}/${file}`);
      expect(response.headers()['content-type'] ?? '', `${chapter}/${file}`).not.toMatch(/image\/webp/);
    }
  }
});
