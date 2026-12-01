import { expect, test } from '@playwright/test';
import { LEVELS } from '../src/levels';

const TACHIE_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

for (const width of [1280, 390]) {
  test(`phase-two approved artwork and masks use game assets at ${width}px`, async ({ page }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(() => localStorage.setItem('linkblock.review.monster-form', 'true'));
    await page.goto('/review/rewards.html');
    for (let level = 11; level <= 20; level++) {
      await page.locator('#level-filter').selectOption(String(level));
      const cards = page.locator('#levels section:visible figure');
      for (const [index, kind] of ['restored', 'ninety', 'perfect'].entries()) {
        await expect(cards.nth(index).locator('img')).toHaveAttribute('src', reviewed(`review/previews/${level}-${kind}-monster.webp`));
      }
      await cards.first().locator(':scope > button').click();
      for (const [index, kind] of ['restored', 'ninety', 'perfect'].entries()) {
        if (index) await page.locator('#next').click();
        await expect(page.locator('#full')).toHaveAttribute('src', reviewed(`monster/${level}/${kind}.webp`));
        await expect(page.locator('#download')).toHaveAttribute('href', new URL(reviewed(`monster/${level}/${kind}.webp`), page.url()).href);
      }
      await page.locator('#close').click();
      await cards.first().locator('.mask-button').click();
      await expect(page.locator('#mask-base')).toHaveAttribute('src', reviewed(`monster/${level}/restored.webp`));
      await expect(page.locator('#mask-raw')).toHaveAttribute('src', reviewed(`monster/${level}/mask.png`));
      await page.locator('#mask-close').click();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const width of [1280, 390]) {
  test(`reward image types filter alongside levels and viewer at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/review/rewards.html');
    const types = page.locator('#image-type-filter');
    const visibleCards = page.locator('#levels section:visible figure:visible');
    await expect(visibleCards).toHaveCount(LEVELS.length * 3);
    await types.locator('summary').click();
    await types.getByLabel('满血完成图').uncheck();
    await types.getByLabel('Boss 击溃图').uncheck();
    await expect(visibleCards).toHaveCount(LEVELS.length);
    await expect(visibleCards.first()).toHaveAttribute('data-image-type', 'clear');
    await page.locator('#level-filter').selectOption('11');
    await expect(visibleCards).toHaveCount(1);
    await types.getByLabel('Boss 击溃图').check();
    await expect(visibleCards).toHaveCount(2);
    await types.locator('summary').click();
    await visibleCards.first().locator('button').first().click();
    await expect(page.locator('#position')).toHaveText('1 / 2');
    await page.locator('#next').click();
    await expect(page.locator('#position')).toHaveText('2 / 2');
    await expect(page.locator('#caption')).toContainText('击败 Boss');
    await page.locator('#viewer-form-toggle').click();
    await expect(page.locator('#caption')).toContainText('魔物');
    await page.locator('#close').click();
    await types.locator('summary').click();
    await types.getByLabel('完成图', { exact: true }).uncheck();
    await types.getByLabel('Boss 击溃图').uncheck();
    await expect(page.locator('#filter-empty')).toBeVisible();
    await expect(visibleCards).toHaveCount(0);
    await types.getByLabel('满血完成图').check();
    await expect(page.locator('#filter-empty')).toBeHidden();
    await expect(visibleCards).toHaveCount(1);
    await expect(visibleCards.first()).toHaveAttribute('data-image-type', 'full');
    await page.keyboard.press('Escape');
    await expect(types).not.toHaveAttribute('open', '');
    await page.locator('#level-filter').selectOption('all');
    await expect(visibleCards).toHaveCount(LEVELS.length);
  });
}

for (const width of [1280, 390]) {
  test(`standing portraits filter, persist, and quick-switch at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/review/rewards.html');
    const types = page.locator('#image-type-filter');
    const preset = page.locator('#type-preset');
    const form = page.locator('#form-toggle');
    const visibleCards = page.locator('#levels figure:visible');
    await expect(types.getByLabel('立绘')).not.toBeChecked();
    await expect(types.locator('summary')).toHaveText('图片类型：已选 3 项');
    await expect(preset.getByRole('button', { name: '关卡图' })).toHaveAttribute('aria-pressed', 'true');
    await expect(preset.getByRole('button', { name: '立绘', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#levels figure[data-image-type="tachie"]')).toHaveCount(TACHIE_LEVELS.length);
    await expect(page.locator('#levels figure[data-image-type="tachie"] .mask-button')).toHaveCount(0);
    for (const id of LEVELS.map(level => level.id)) {
      await expect(page.locator(`#levels section[data-level="${id}"] figure[data-image-type="tachie"]`)).toHaveCount(TACHIE_LEVELS.includes(id) ? 1 : 0);
    }
    const presetBox = (await preset.boundingBox())!;
    const formBox = (await form.boundingBox())!;
    expect(presetBox.y + presetBox.height).toBeLessThanOrEqual(formBox.y);
    expect(presetBox.x + presetBox.width).toBeCloseTo(width, 0);
    expect(formBox.x + formBox.width).toBeCloseTo(width, 0);

    const plateBox = width === 1280 ? await page.locator('#levels figure[data-image-type="clear"] img').first().evaluate(img => {
      const box = img.getBoundingClientRect();
      const grid = img.closest('.grid')!;
      return {
        width: box.width,
        height: box.height,
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
      };
    }) : null;
    await preset.getByRole('button', { name: '立绘', exact: true }).click();
    if (plateBox) {
      // Own 3:4 width wins over matching the plate card height, so later headings move.
      const tachieBox = await page.locator('#levels figure[data-image-type="tachie"] img').first().evaluate(img => {
        const box = img.getBoundingClientRect();
        return { width: box.width, height: box.height, aspect: getComputedStyle(img).aspectRatio };
      });
      expect(plateBox.columns).toBe(3);
      expect(plateBox.width / plateBox.height).toBeCloseTo(1.5, 2);
      expect(tachieBox.aspect).toBe('3 / 4');
      expect(tachieBox.width / tachieBox.height).toBeCloseTo(0.75, 2);
      expect(tachieBox.width).toBeLessThanOrEqual(plateBox.width + 1);
      expect(tachieBox.width).toBeLessThanOrEqual(432);
      expect(tachieBox.height).toBeGreaterThan(plateBox.height);
    }
    await expect(form).toHaveAttribute('aria-pressed', 'false');
    await expect(preset.getByRole('button', { name: '立绘', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(preset.getByRole('button', { name: '关卡图' })).toHaveAttribute('aria-pressed', 'false');
    await expect(types.locator('summary')).toHaveText('图片类型：已选 1 项');
    await expect(page.locator('#levels section:visible')).toHaveCount(TACHIE_LEVELS.length);
    await expect(visibleCards).toHaveCount(TACHIE_LEVELS.length);
    await expect(visibleCards.first()).toHaveAttribute('data-image-type', 'tachie');
    const first = visibleCards.first().locator('img');
    await expect(first).toHaveAttribute('src', '../review/previews/1-tachie-human.webp');
    await expect(first).toHaveAttribute('alt', /立绘 · 人形/);
    await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth === 432 && img.naturalHeight === 576)).toBe(true);
    const ratio = await first.evaluate(img => {
      const box = img.getBoundingClientRect();
      return box.width / box.height;
    });
    expect(ratio).toBeCloseTo(0.75, 2);
    await expect(visibleCards.first().locator('.dimensions')).toHaveText('864 × 1152');
    await visibleCards.first().locator(':scope > button').click();
    await expect(page.locator('#position')).toHaveText(`1 / ${TACHIE_LEVELS.length}`);
    await expect(page.locator('#full')).toHaveAttribute('src', '../review/tachie/1-human.webp');
    await expect(page.locator('#caption')).toHaveText(/立绘 · 人形/);
    await expect.poll(() => page.locator('#full').evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([864, 1152]);
    const fullRatio = await page.locator('#full').evaluate(img => {
      const box = img.getBoundingClientRect();
      return box.width / box.height;
    });
    expect(fullRatio).toBeCloseTo(0.75, 2);
    await page.locator('#next').click();
    await expect(page.locator('#full')).toHaveAttribute('src', '../review/tachie/2-human.webp');
    await page.locator('#close').click();

    await form.click();
    await expect(form).toHaveAttribute('aria-pressed', 'true');
    await expect(first).toHaveAttribute('src', '../review/previews/1-tachie-monster.webp');
    await expect(visibleCards.nth(4).locator('img')).toHaveAttribute('src', '../review/previews/5-tachie-monster.webp');
    await page.locator('#level-filter').selectOption('3');
    await expect(visibleCards).toHaveCount(1);
    await expect(visibleCards.locator('img')).toHaveAttribute('src', '../review/previews/3-tachie-monster.webp');
    await expect.poll(() => page.evaluate(() => ({
      types: localStorage.getItem('linkblock.review.image-types'),
      level: localStorage.getItem('linkblock.review.level'),
      form: localStorage.getItem('linkblock.review.monster-form'),
    }))).toEqual({ types: 'tachie', level: '3', form: 'true' });
    await page.reload();
    await expect(form).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#level-filter')).toHaveValue('3');
    await expect(types.locator('input[value="tachie"]')).toBeChecked();
    await expect(types.locator('input[value="clear"]')).not.toBeChecked();
    await expect(visibleCards).toHaveCount(1);
    await expect(visibleCards.locator('img')).toHaveAttribute('src', '../review/previews/3-tachie-monster.webp');
    await expect(visibleCards.locator('.file')).toHaveText('review/tachie/3-monster.webp');

    await preset.getByRole('button', { name: '关卡图' }).click();
    await expect(form).toHaveAttribute('aria-pressed', 'true');
    await expect(types.locator('input[value="tachie"]')).not.toBeChecked();
    await expect(types.locator('input[value="clear"]')).toBeChecked();
    await expect(types.locator('input[value="full"]')).toBeChecked();
    await expect(types.locator('input[value="boss"]')).toBeChecked();
    await expect(types.locator('summary')).toHaveText('图片类型：已选 3 项');
    await expect(visibleCards).toHaveCount(3);
    await expect(page.locator('#levels figure[data-image-type="tachie"]:visible')).toHaveCount(0);
    await types.locator('summary').click();
    await types.getByLabel('满血完成图').uncheck();
    await types.getByLabel('立绘').check();
    await expect(types.locator('summary')).toHaveText('图片类型：已选 3 项');
    await expect(preset.getByRole('button', { name: '关卡图' })).toHaveAttribute('aria-pressed', 'false');
    await expect(preset.getByRole('button', { name: '立绘', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await expect(page.locator('#level-filter')).toHaveValue('3');
    await expect(types.locator('input[value="full"]')).not.toBeChecked();
    await expect(types.locator('input[value="tachie"]')).toBeChecked();
    await expect(types.locator('input[value="clear"]')).toBeChecked();
    await expect(types.locator('input[value="boss"]')).toBeChecked();
    await expect(form).toHaveAttribute('aria-pressed', 'true');
    await types.locator('summary').click();
    await types.getByLabel('满血完成图').check();
    await expect(types.locator('summary')).toHaveText('图片类型：全部');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('review layout fills wide screens and keeps tachie narrower than level plates', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('linkblock.review.image-types'));
  const columnCount = () => page.locator('#levels .grid').first().evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length);
  const placement = () => page.evaluate(() => {
    const main = document.querySelector('main')!.getBoundingClientRect();
    const [first, second] = [...document.querySelectorAll('#levels section')].slice(0, 2).map(section => section.getBoundingClientRect());
    const plate = document.querySelector('#levels figure[data-image-type="clear"], #levels figure')!.getBoundingClientRect();
    return {
      main: main.width,
      maxWidth: getComputedStyle(document.querySelector('main')!).maxWidth,
      contentRight: main.right - 28,
      sideBySide: Math.abs(first.top - second.top) < 2 && second.left > first.right - 1,
      filledTo: Math.max(first.right, second.right),
      plate: plate.width,
      scroll: document.documentElement.scrollWidth,
    };
  });
  for (const [width, rewardColumns, enemyColumns, sideBySide] of [[1280, 3, 6, false], [1920, 3, 6, false], [2560, 3, 6, true], [3840, 3, 6, true]] as const) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/review/rewards.html');
    await expect.poll(columnCount).toBe(rewardColumns);
    const layout = await placement();
    expect(layout.maxWidth).toBe('3840px');
    expect(layout.main).toBeCloseTo(width, 0);
    expect(layout.sideBySide).toBe(sideBySide);
    expect(layout.filledTo).toBeGreaterThan(width - 40);
    expect(layout.scroll).toBeLessThanOrEqual(width);
    const plateRatio = await page.locator('#levels figure[data-image-type="clear"] img').first().evaluate(img => {
      const box = img.getBoundingClientRect();
      return box.width / box.height;
    });
    expect(plateRatio).toBeCloseTo(1.5, 2);
    await page.locator('#type-preset').getByRole('button', { name: '立绘', exact: true }).click();
    const tachie = await page.locator('#levels figure[data-image-type="tachie"]:visible').first().evaluate(figure => {
      const img = figure.querySelector('img')!.getBoundingClientRect();
      return { card: figure.getBoundingClientRect().width, width: img.width, height: img.height };
    });
    expect(tachie.width / tachie.height).toBeCloseTo(0.75, 2);
    expect(tachie.card).toBeLessThanOrEqual(432.5);
    if (layout.plate > 450) expect(tachie.card).toBeLessThan(layout.plate - 16);
    else expect(tachie.card).toBeLessThanOrEqual(layout.plate + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.goto('/review/enemies.html');
    await expect.poll(columnCount).toBe(enemyColumns);
    const enemies = await placement();
    expect(enemies.sideBySide).toBe(sideBySide);
    expect(enemies.filledTo).toBeGreaterThan(width - 40);
    expect(enemies.scroll).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 3840, height: 1000 });
  await page.goto('/review/rewards.html');
  await page.locator('#image-type-filter summary').click();
  await page.locator('#image-type-filter').getByLabel('立绘').check();
  const mixed = await page.locator('#levels section').first().evaluate(section => {
    const plate = section.querySelector('figure[data-image-type="clear"]')!.getBoundingClientRect();
    const tachie = section.querySelector('figure[data-image-type="tachie"]')!.getBoundingClientRect();
    return { plate: plate.width, tachie: tachie.width };
  });
  expect(mixed.tachie).toBeLessThan(mixed.plate - 16);
  expect(mixed.tachie).toBeLessThanOrEqual(432.5);
});

/** Human plates replaced in place for r9. Level 12 kept the previous file. */
function reviewed(file: string) {
  const path = file.replace(/^\.\.\//, '');
  const bust = /^levels\/(?:11|13|14|15|16|17|18|19|20)\/v2\//.test(path)
    || /^review\/previews\/(?:11|13|14|15|16|17|18|19|20)-[^-]+-human\.webp$/.test(path);
  const revision = /^(?:levels\/(?:1[1-9]|20)\/alpha-v1|monster\/(?:1[1-9]|20))\/(?:mask\.png|(?:portrait-)?sealed\.webp)$/.test(path) ? '?v=alpha-detail-2' : /^monster\/(?:1[1-9]|20)\//.test(path) || /^review\/previews\/(?:8|10|1[1-9]|20)-[^-]+-monster\.webp$/.test(path) ? '?v=phase2-final' : path === 'levels/13/perfect-v1/perfect.webp' || path === 'review/previews/13-perfect-human.webp'
    ? '?v=2' : /^review\/previews\/(?:1[1-9]|20)-(?:restored|ninety|perfect)-human\.webp$/.test(path) ? '?v=phase2-v26' : bust ? '?v=r9' : '';
  return `../${path}${revision}`;
}

for (const width of [1280, 390]) {
  test(`completion masks can be reviewed in both forms at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/review/rewards.html');
    const buttons = page.locator('#levels .mask-button');
    const dialog = page.locator('#mask-viewer');
    test.setTimeout(180000);
    await expect(buttons).toHaveCount(LEVELS.length);
    for (const monster of [false, true]) {
      if (monster) await page.locator('#form-toggle').click();
      for (const id of LEVELS.map(level => level.id)) {
        await page.locator('#level-filter').selectOption(String(id));
        const card = page.locator('#levels section:visible figure').first();
        await card.locator('.mask-button').click();
        await expect(dialog).toBeVisible();
        await expect(page.locator('#mask-note')).toContainText('红色区域');
        const mask = monster ? `monster/${id}/mask.png` : LEVELS[id - 1].mask;
        const art = monster ? `monster/${id}/restored.webp` : LEVELS[id - 1].restored;
        await expect(page.locator('#mask-base')).toHaveAttribute('src', reviewed(art));
        await expect(page.locator('#mask-raw')).toHaveAttribute('src', reviewed(mask));
        await expect(page.locator('#mask-download')).toHaveAttribute('href', reviewed(mask));
        await expect(page.locator('#mask-caption')).toContainText(monster ? '魔物形态' : '人形');
        const overlay = await page.locator('#mask-overlay').evaluate((canvas: HTMLCanvasElement) => {
          const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
          let colored = 0, clear = 0, partial = 0;
          for (let i = 3; i < data.length; i += 4) {
            if (data[i]) colored++;
            else clear++;
            if (data[i] > 0 && data[i] < 110) partial++;
          }
          return { colored, clear, partial };
        });
        expect(overlay.colored).toBeGreaterThan(1000);
        expect(overlay.clear).toBeGreaterThan(1000);
        if (id >= 11) expect(overlay.partial).toBeGreaterThan(0);
        await page.locator('#mask-show-raw').click();
        await expect(page.locator('#mask-raw')).toBeVisible();
        await expect(page.locator('#mask-overlay')).toBeHidden();
        await page.locator('#mask-show-overlay').click();
        await expect(page.locator('#mask-overlay')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).not.toBeVisible();
        await expect(card.locator('.mask-button')).toBeFocused();
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const [pageName, perLevel] of [['rewards', 3], ['enemies', 6]] as const) {
  const count = LEVELS.length * perLevel;
  test(`${pageName} review loads every current image and opens the original`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`/review/${pageName}.html`);
    const tachieCount = pageName === 'rewards' ? TACHIE_LEVELS.length : 0;
    const art = page.locator(pageName === 'rewards' ? '#levels figure:not([data-image-type="tachie"])' : '#levels figure');
    await expect(page.locator('#levels section')).toHaveCount(LEVELS.length);
    await expect(page.locator('#levels img')).toHaveCount(count + tachieCount);
    // Trigger lazy assets, including the final chapters below the viewport.
    const broken = await page.locator('#levels img').evaluateAll(async images => {
      await Promise.all(images.map(image => {
        const img = image as HTMLImageElement;
        img.loading = 'eager';
        return img.decode().catch(() => {});
      }));
      return images.filter(image => !(image as HTMLImageElement).naturalWidth).map(image => (image as HTMLImageElement).src);
    });
    expect(broken).toEqual([]);
    if (pageName === 'rewards') {
      const sizes = await art.locator('img').evaluateAll(images => images.map(image => {
        const img = image as HTMLImageElement, box = img.getBoundingClientRect();
        return { source: [img.naturalWidth, img.naturalHeight], ratio: box.width / box.height };
      }));
      for (const size of sizes) {
        expect(size.source).toEqual([768, 512]);
        expect(size.ratio).toBeCloseTo(1.5, 2);
      }
      await expect(art.locator('.dimensions')).toHaveText(Array(count).fill('1536 × 1024'));
    }
    await page.locator('#level-filter').selectOption('10');
    await expect(page.locator('#levels section:visible')).toHaveCount(1);
    const originals = page.locator('#levels section:visible .grid .file');
    const original = '../' + await originals.first().textContent();
    expect(original).toContain(pageName === 'rewards' ? LEVELS[9].restored : LEVELS[9].sprites.tree);
    await page.locator('#levels section:visible figure > button').first().click();
    await expect(page.locator('#viewer')).toBeVisible();
    await expect(page.locator('#download')).toHaveAttribute('href', new URL(original!, page.url()).href);
    const visibleImages = page.locator('#levels section:visible .grid figure:visible img');
    const sourceAt = async (index: number) => '../' + await originals.nth(index).textContent();
    const assertCurrent = async (index: number, total: number, source: string, label: string) => {
      await expect(page.locator('#position')).toHaveText(`${index + 1} / ${total}`);
      await expect(page.locator('#full')).toHaveAttribute('src', source);
      await expect(page.locator('#full')).toHaveAttribute('alt', label);
      await expect(page.locator('#caption')).toHaveText(label);
      await expect(page.locator('#download')).toHaveAttribute('href', new URL(source, page.url()).href);
      await expect(page.locator('#download')).toHaveAttribute('download', `level-10-${source.split('/').pop()}`);
    };
    // A filtered viewer loops within this level, and keeps captions/downloads in sync.
    await page.getByRole('button', { name: '上一张', exact: true }).click();
    await assertCurrent(perLevel - 1, perLevel, await sourceAt(perLevel - 1), (await visibleImages.last().getAttribute('alt'))!);
    await page.keyboard.press('ArrowRight');
    await assertCurrent(0, perLevel, original!, (await visibleImages.first().getAttribute('alt'))!);
    await page.getByRole('button', { name: '下一张', exact: true }).click();
    await assertCurrent(1, perLevel, await sourceAt(1), (await visibleImages.nth(1).getAttribute('alt'))!);
    await page.keyboard.press('Escape');
    await expect(page.locator('#viewer')).not.toBeVisible();
    await expect(page.locator('#levels section:visible figure > button').first()).toBeFocused();
    // With all levels visible, arrows cross chapter boundaries and wrap the catalog.
    await page.locator('#level-filter').selectOption('all');
    await page.locator('#levels figure > button').first().click();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#position')).toHaveText(`${count} / ${count}`);
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed(await page.locator('#levels .grid figure:visible .file').last().textContent() ?? ''));
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#position')).toHaveText(`1 / ${count}`);
    await page.locator('#close').click();
    await art.nth(perLevel - 1).locator(':scope > button').click();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#full')).toHaveAttribute('src', '../' + await art.nth(perLevel).locator('.file').textContent());
    await page.locator('#close').click();
    if (pageName === 'enemies') {
      await page.locator('#animation-toggle').click();
      await expect(page.locator('#animation-toggle')).toHaveAttribute('aria-pressed', 'false');
      await expect(page.locator('[data-frame]')).toHaveCount(4);
      const frames = await page.locator('[data-frame]').evaluateAll(canvases => canvases.map(c => (c as HTMLCanvasElement).toDataURL()));
      expect(new Set(frames).size).toBe(4);
    }
    await page.setViewportSize({ width: 320, height: 568 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(errors).toEqual([]);
  });
}

for (const width of [1280, 390]) {
  test(`review switches all rewards and downloads without losing place at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/review/rewards.html');
    const images = page.locator('#levels figure:not([data-image-type="tachie"]) img');
    const toggle = page.locator('#form-toggle');
    const previewPaths = (form: string) => LEVELS.flatMap(l => ['restored', 'ninety', 'perfect'].map(kind => `review/previews/${l.id}-${kind}-${form}.webp`));
    const humanPaths = previewPaths('human'), monsterPaths = previewPaths('monster');
    const assertImages = async (paths: string[]) => {
      await expect(images).toHaveCount(LEVELS.length * 3);
      await images.evaluateAll(imgs => imgs.forEach(image => {
        const img = image as HTMLImageElement;
        img.loading = 'eager';
      }));
      await expect.poll(() => images.evaluateAll((imgs, expected) => imgs.every((image, index) => {
        const img = image as HTMLImageElement;
        const url = expected[index] as string;
        return img.getAttribute('src') === url &&
          img.currentSrc === new URL(url, document.baseURI).href &&
          img.complete && img.naturalWidth === 768 && img.naturalHeight === 512;
      }), paths.map(reviewed)), { timeout: 30000, message: 'All selected reward previews should load at their preview size' }).toBe(true);
    };
    await assertImages(humanPaths);
    const dock = page.locator('#form-dock');
    const dockToggle = page.locator('#dock-toggle');
    const initial = (await dock.boundingBox())!;
    expect(initial.y).toBeGreaterThan(844 / 2);
    expect(initial.x + initial.width).toBeCloseTo(width, 0);
    await dockToggle.click();
    await expect(dockToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeHidden();
    const collapsed = (await dock.boundingBox())!;
    expect(collapsed.width).toBeLessThan(initial.width);
    expect(collapsed.x + collapsed.width).toBeCloseTo(width, 0);
    await dockToggle.click();
    await expect(dockToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toBeVisible();
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto';window.scrollTo(0, 1500); });
    const scroll = await page.evaluate(() => scrollY);
    const scrolled = (await dock.boundingBox())!;
    expect(scrolled.x).toBe(initial.x);
    expect(scrolled.y).toBe(initial.y);
    expect(scrolled.x + scrolled.width).toBeCloseTo(width, 0);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#form-status')).toContainText('魔物形态');
    await assertImages(monsterPaths);
    expect(await page.evaluate(() => scrollY)).toBeCloseTo(scroll, 0);
    await page.locator('#level-filter').selectOption('4');
    await expect(page.locator('#levels section:visible')).toHaveCount(1);
    await page.locator('#levels section:visible figure > button').nth(1).click();
    await expect(page.locator('#position')).toHaveText('2 / 3');
    await expect(page.locator('#full')).toHaveAttribute('src', '../monster/4/ninety.webp');
    await expect(page.locator('#download')).toHaveAttribute('download', 'level-4-ninety.webp');
    await page.locator('#viewer-form-toggle').click();
    await expect(page.locator('#full')).toHaveAttribute('src', `../${LEVELS[3].rewardNinety}`);
    await expect(page.locator('#caption')).toContainText('人形');
    await expect(page.locator('#position')).toHaveText('2 / 3');
    await assertImages(humanPaths);
    await page.locator('#viewer-form-toggle').click();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#full')).toHaveAttribute('src', '../monster/4/perfect.webp');
    await expect(page.locator('#download')).toHaveAttribute('href', new URL('../monster/4/perfect.webp', page.url()).href);
    await page.keyboard.press('Escape');
    await expect(page.locator('#level-filter')).toHaveValue('4');
    await page.reload();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await assertImages(monsterPaths);
    await toggle.click();
    await assertImages(humanPaths);
    await page.locator('#level-filter').selectOption('13');
    await page.locator('#levels section:visible figure > button').nth(2).click();
    await expect(page.locator('#full')).toHaveAttribute('src', reviewed(LEVELS[12].rewardPerfect));
    await expect(page.locator('#download')).toHaveAttribute('href', new URL(reviewed(LEVELS[12].rewardPerfect), page.url()).href);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('nearby previews preload and wait for decoding without stale switches', async ({ page }) => {
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  let requested = false;
  const originalRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/monster/') || request.url().includes('/levels/1/v10/restored.webp')) originalRequests.push(request.url());
  });
  await page.route('**/review/previews/1-restored-monster.webp', async route => {
    requested = true;
    await blocked;
    await route.continue();
  });
  try {
    await page.goto('/review/rewards.html', { waitUntil: 'domcontentloaded' });
    const card = page.locator('#levels figure').first(), img = card.locator('img');
    await card.scrollIntoViewIfNeeded();
    await expect(img).toHaveAttribute('src', '../review/previews/1-restored-human.webp');
    await expect.poll(() => requested).toBe(true);
    expect(originalRequests).toEqual([]);
    const toggle = page.locator('#form-toggle');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(img).toHaveAttribute('src', '../review/previews/1-restored-human.webp');
    await expect(card.locator('figcaption')).toContainText('人形');
    await toggle.click();
    release();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(img).toHaveAttribute('src', '../review/previews/1-restored-human.webp');
    await toggle.click();
    await expect(img).toHaveAttribute('src', '../review/previews/1-restored-monster.webp');
    await expect(card.locator('figcaption')).toContainText('魔物形态');
    await card.locator(':scope > button').click();
    await expect(page.locator('#full')).toHaveAttribute('src', '../monster/1/restored.webp');
    await expect(page.locator('#download')).toHaveAttribute('href', new URL('../monster/1/restored.webp', page.url()).href);
  } finally { release(); }
});

test('loads visible previews first, then retains all forms for later comparisons', async ({ page }) => {
  // Intercepting a request disables the browser HTTP cache. Count the page's
  // preloader objects instead of network events, which can include revalidation
  // or refetches when Chromium evicts an image under memory pressure.
  await page.addInitScript(() => {
    const original = window.Image;
    (window as any).__previewImagesCreated = 0;
    window.Image = new Proxy(original, {
      construct(target, args, newTarget) {
        (window as any).__previewImagesCreated++;
        return Reflect.construct(target, args, newTarget);
      },
    });
  });
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  let visibleRequested = false;
  const requested: string[] = [], completed = new Set<string>();
  page.on('request', request => {
    if (request.url().includes('/review/previews/')) requested.push(new URL(request.url()).pathname);
  });
  page.on('requestfinished', request => {
    if (request.url().includes('/review/previews/')) completed.add(new URL(request.url()).pathname);
  });
  await page.route('**/review/previews/1-restored-monster.webp', async route => {
    visibleRequested = true;
    await blocked;
    await route.continue();
  });
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/review/rewards.html', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => visibleRequested).toBe(true);
    expect(requested.some(path => path.endsWith('/10-perfect-monster.webp'))).toBe(false);
    release();
    const previewCount = LEVELS.length * 6 + TACHIE_LEVELS.length * 2;
    await expect.poll(() => completed.size, { timeout: 30000 }).toBe(previewCount);
    const before = await page.evaluate(() => (window as any).__previewImagesCreated);
    expect(before).toBe(previewCount);
    await page.locator('#levels section').last().scrollIntoViewIfNeeded();
    await page.locator('#form-toggle').click();
    const last = page.locator('#levels section').last().locator('figure:visible img').last();
    await expect(last)
      .toHaveAttribute('src', reviewed(`review/previews/${LEVELS.length}-perfect-monster.webp`));
    await page.locator('#form-toggle').click();
    await page.locator('#form-toggle').click();
    await expect(last)
      .toHaveAttribute('src', reviewed(`review/previews/${LEVELS.length}-perfect-monster.webp`));
    await expect.poll(() => last.evaluate((img: HTMLImageElement) =>
      img.complete && img.naturalWidth === 768 && img.naturalHeight === 512)).toBe(true);
    expect(await page.evaluate(() => (window as any).__previewImagesCreated)).toBe(before);
  } finally { release(); }
});

test.describe('touch review navigation', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('horizontal swipes change images while vertical gestures do not', async ({ page }) => {
    await page.goto('/review/rewards.html');
    await page.locator('#level-filter').selectOption('7');
    await page.locator('#levels section:visible figure > button').first().click();
    await page.locator('#full').evaluate((img: HTMLImageElement) => img.decode());
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (dx: number, dy: number) => {
      const box = (await page.locator('#full').boundingBox())!;
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let step = 1; step <= 5; step++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * step / 5, y: y + dy * step / 5 }] });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await swipe(-100, 0);
    await expect(page.locator('#position')).toHaveText('2 / 3');
    await expect(page.locator('#full')).toHaveAttribute('src', `../${LEVELS[6].rewardNinety}`);
    await swipe(100, 0);
    await expect(page.locator('#position')).toHaveText('1 / 3');
    await swipe(0, -65);
    await expect(page.locator('#position')).toHaveText('1 / 3');
    await page.getByRole('button', { name: '上一张', exact: true }).click();
    await expect(page.locator('#position')).toHaveText('3 / 3');
    expect(await page.locator('#viewer').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await cdp.detach();
  });
});

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test(`gallery cards and enlarged rewards keep the same canvas at ${viewport.width}px`, async ({ page }) => {
    const reviewRequests: string[] = [];
    page.on('request', request => { if (request.url().includes('/monster/')) reviewRequests.push(request.url()); });
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      const ids = Array.from({ length: 20 }, (_, i) => i + 1);
      const earned = { clear: true, ninety: true, perfect: true };
      localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 20, cleared: ids }));
      localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({ ...earned,
        levels: Object.fromEntries(ids.slice(1).map(id => [id, earned])) }));
    });
    await page.goto('/');
    await page.locator('#menu-gallery').click();
    const images = page.locator('.gallery-item > img');
    await expect(images).toHaveCount(60);
    const sizes = [];
    for (const handle of await images.elementHandles()) {
      sizes.push(await handle.evaluate(async image => {
        const img = image as HTMLImageElement; img.loading = 'eager'; await img.decode();
        const box = img.getBoundingClientRect();
        return { src: img.getAttribute('src'), natural: [img.naturalWidth, img.naturalHeight], ratio: box.width / box.height };
      }));
    }
    const paths = LEVELS.flatMap(level => [level.restored, level.rewardNinety, level.rewardPerfect]);
    for (let i = 0; i < sizes.length; i++) {
      expect(sizes[i].src).toContain(paths[i]);
      expect(sizes[i].natural).toEqual([1536, 1024]);
      expect(sizes[i].ratio).toBeCloseTo(1.5, 2);
    }
    for (const index of [0, 1, 2, 26, 29]) {
      await page.locator('.gallery-item').nth(index).click();
      await expect(page.locator('#viewer')).toBeVisible();
      const bounds = await page.locator('#viewer-img').evaluate(async (img: HTMLImageElement) => {
        await img.decode(); const box = img.getBoundingClientRect();
        return { width: box.width, height: box.height };
      });
      expect(bounds.width / bounds.height).toBeCloseTo(1.5, 2);
      expect(bounds.width).toBeLessThanOrEqual(viewport.width);
      expect(bounds.height).toBeLessThanOrEqual(viewport.height - 96);
      await page.locator('#viewer-close').click();
    }
    expect(reviewRequests).toEqual([]);
  });
}

test('player uses four frames, freezes on pause, and respects reduced motion', async ({ page }) => {
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nwindow.battle = () => game;` });
  });
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    const samples: number[] = [];
    Object.assign(window, { spiritSamples: samples });
    CanvasRenderingContext2D.prototype.drawImage = function (...args: Parameters<typeof draw>) {
      if (args[0] instanceof HTMLImageElement && args[0].src.endsWith('/sprites/player-spirit.webp')) {
        samples.push(args[1]);
      }
      return Reflect.apply(draw, this, args);
    };
  });
  await page.goto('/');
  await page.clock.install();
  await page.locator('#menu-start').click();
  await page.keyboard.press('Space');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await page.evaluate(() => {
    const game = window.battle();
    game.enemies = []; game.boss = undefined; game.hazards = []; game.protection = 0;
  });
  const samples = () => page.evaluate(() => [...new Set((window as unknown as { spiritSamples: number[] }).spiritSamples)]);
  const reset = () => page.evaluate(() => { (window as unknown as { spiritSamples: number[] }).spiritSamples.length = 0; });
  await page.clock.runFor(850);
  expect((await samples()).length).toBe(4);
  await page.keyboard.press('KeyP');
  await expect(page.locator('#overlay')).toBeVisible();
  expect(await page.locator('.overlay-card').evaluate(e => getComputedStyle(e).borderImageSource)).toContain('torn-parchment.webp');
  expect(await page.locator('.overlay-card').evaluate(e => getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  await reset(); await page.clock.runFor(850);
  expect((await samples()).length).toBe(1);
  await page.locator('#primary').click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(40); await reset(); await page.clock.runFor(850);
  expect(await samples()).toEqual([0]);
});
