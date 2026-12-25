import { expect, test, type Page } from '@playwright/test';

const SCENES = [
  {
    kind: 'meetClear',
    plate: /review\/backgrounds\/1-bg-clear\.webp/,
    before: '好像还来得及改口。',
    at: '不行。',
  },
  {
    kind: 'giftClear',
    plate: /review\/backgrounds\/1-bg-clear\.webp/,
    before: '两件事挤在一块儿，我说不顺。',
    at: '他笑了一下，这次笑得很短',
  },
  {
    kind: 'hiddenClear',
    plate: /review\/backgrounds\/1-bg-boss\.webp/,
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

test('chapter 1 monster-form AVG keeps scene backgrounds and standees', async ({ page }) => {
  test.setTimeout(120_000);
  const failed: string[] = [];
  const formalRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/cg/1/')) formalRequests.push(request.url());
  });
  page.on('pageerror', error => failed.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') failed.push(message.text());
  });

  for (const scene of SCENES) {
    await openJournalScene(page, scene.kind, 'monster');
    await expect(page.locator('#avg')).not.toHaveClass(/is-formal-cg/);
    await expect(page.locator('#avg-bg')).toHaveAttribute('src', scene.plate);
    await expect.poll(() => page.locator('#avg-bg').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(2048);
    await expect(page.locator('#avg-figure-slot')).not.toHaveClass(/is-off/);
    await expect(page.locator('#avg-advance')).toBeVisible();
    await expect(page.locator('.avg-panel')).toBeVisible();
    await advanceUntil(page, scene.before);
    await expect(page.locator('#avg-bg')).toHaveAttribute('src', scene.plate);
    await advanceUntil(page, scene.at);
    await expect(page.locator('#avg-bg')).toHaveAttribute('src', scene.plate);
    await expect(page.locator('#avg')).not.toHaveClass(/is-formal-cg/);
    await expect(page.locator('#avg-figure-slot')).not.toHaveClass(/is-off/);
  }

  expect(formalRequests).toEqual([]);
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

for (const chapter of [
  { id: 2, plate: /review\/backgrounds\/2-bg-clear\.webp/ },
  { id: 3, plate: /review\/backgrounds\/3-bg-clear\.webp/ },
  { id: 4, plate: /review\/backgrounds\/4-bg-clear\.webp/ },
  { id: 5, plate: /review\/backgrounds\/5-bg-clear\.webp/ },
  { id: 6, plate: /review\/backgrounds\/6-bg-clear\.webp/ },
  { id: 7, plate: /review\/backgrounds\/7-bg-clear\.webp/ },
  { id: 8, plate: /review\/backgrounds\/8-bg-clear\.webp/ },
  { id: 9, plate: /review\/backgrounds\/9-bg-clear\.webp/ },
  { id: 10, plate: /review\/backgrounds\/10-bg-clear\.webp/ },
  { id: 11, plate: /review\/backgrounds\/11-bg-clear\.webp/ },
  { id: 12, plate: /review\/backgrounds\/12-bg-clear\.webp/ },
  { id: 13, plate: /review\/backgrounds\/13-bg-clear\.webp/ },
  { id: 14, plate: /review\/backgrounds\/14-bg-clear\.webp/ },
  { id: 15, plate: /review\/backgrounds\/15-bg-clear\.webp/ },
  { id: 16, plate: /review\/backgrounds\/16-bg-clear\.webp/ },
  { id: 17, plate: /review\/backgrounds\/17-bg-clear\.webp/ },
  { id: 18, plate: /review\/backgrounds\/18-bg-clear\.webp/ },
  { id: 19, plate: /review\/backgrounds\/19-bg-clear\.webp/ },
  { id: 20, plate: /review\/backgrounds\/20-bg-clear\.webp/ },
] as const) {
  test(`chapter ${chapter.id} monster-form AVG keeps scene backgrounds and standees`, async ({ page }) => {
    const formalRequests: string[] = [];
    page.on('request', request => {
      if (/\/cg\/(?:[1-9]|1[0-9]|20)\//.test(request.url())) formalRequests.push(request.url());
    });
    await page.addInitScript(level => {
      const earned = { clear: true, ninety: true, perfect: true };
      localStorage.setItem('linkblock.fenglin.character-form', 'monster');
      localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 20, cleared: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20] }));
      localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({
        clear: true, ninety: true, perfect: true, levels: { [level]: earned },
      }));
      localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: [`${level}:meetClear`] }));
    }, chapter.id);
    await page.goto('/');
    await page.locator('#menu-story').click();
    await page.locator(`#story-list button[data-level="${chapter.id}"][data-kind="meetClear"]`).click();
    await expect(page.locator('#avg')).toBeVisible();
    await expect(page.locator('#avg')).not.toHaveClass(/is-formal-cg/);
    await expect(page.locator('#avg-bg')).toHaveAttribute('src', chapter.plate);
    await expect(page.locator('#avg-figure-slot')).not.toHaveClass(/is-off/);
    expect(formalRequests).toEqual([]);
  });
}

test('chapter 1 monster-form gallery keeps placeholder plates', async ({ page }) => {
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
  await page.locator('.gallery-item[data-level="1"][data-reward="clear"]').click();
  await expect(page.locator('#viewer-img')).toHaveAttribute('src', /monster\/1\/restored\.webp/);
  expect(formalRequests).toEqual([]);
});

test('review-page Chapter 1–20 monster-form CG files remain available', async ({ page }) => {
  for (const chapter of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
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
