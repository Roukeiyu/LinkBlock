import { expect, test, type Page } from '@playwright/test';

async function installWin(page: Page) {
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      window.storyWin = () => {
        game = new Game(20, 20, { enemies: [], boss: null, victory: { territoryPercent: 40 } });
        game.start(); game.move('down', true, 20);
      };
      window.storyLose = () => {
        game.protection = 0; game.lives = 1; game.hit();
      };` });
  });
}

async function skipAvg(page: Page) {
  const story = page.locator('#avg');
  const skipAll = page.locator('#avg-skip-all');
  if (await skipAll.isVisible()) await skipAll.click();
  else await page.locator('#avg-skip').click();
  await expect(story).toBeHidden();
}

test('a new level opens on its chapter, then a clear walks into the next one', async ({ page }) => {
  await installWin(page);
  await page.goto('/');
  await page.clock.install();
  await page.locator('#menu-start').click();
  const story = page.locator('#avg');
  await expect(story).toBeVisible();
  await expect(page.locator('#avg-meta')).toContainText('初见');
  await expect(page.locator('#avg-skip-all')).toBeHidden();
  await page.locator('#avg-skip').click();
  await expect(story).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.evaluate(() => (window as unknown as { storyWin: () => void }).storyWin());
  await page.clock.runFor(4000);
  await expect(story).toBeVisible();
  await expect(page.locator('#avg-meta')).toContainText('解封');
  await expect(page.locator('#avg-bg')).toHaveAttribute('src', /review\/backgrounds\/1-bg-clear\.webp/);
  await expect(page.locator('#avg-figure-slot')).not.toHaveClass(/is-off/);
  await expect(page.locator('#avg-skip-all')).toBeVisible();
  await skipAvg(page);
  await expect(page.locator('#level-title')).toContainText('临别赠物');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#next-level')).toBeHidden();
});

test('choices wait for a click, skip uses the default, and the journal can choose again', async ({ page }) => {
  test.setTimeout(90_000);
  await installWin(page);
  await page.goto('/');
  await page.clock.install();
  await page.locator('#menu-start').click();
  const story = page.locator('#avg');
  await expect(story).toBeVisible();
  const choices = page.locator('#avg-choices button');
  for (let i = 0; i < 200 && !(await choices.first().isVisible()); i++) await page.locator('#avg-advance').click();
  await expect(choices).toHaveCount(2);
  const prompt = await page.locator('#avg-text').textContent();
  await page.locator('#avg-auto').click();
  await page.clock.runFor(5000);
  await expect(page.locator('#avg-text')).toHaveText(prompt!);
  await expect(choices.first()).toBeVisible();
  await choices.nth(1).click();
  await expect(page.locator('#avg-text')).not.toHaveText(prompt!);
  await expect(page.locator('#avg-figure')).toHaveAttribute('data-expression', 'soft');
  await expect(page.locator('#avg-figure')).toHaveAttribute('src', /\/1-human-mood-soft\.webp/);
  await expect.poll(() => page.locator('#avg-figure').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(864);
  await page.locator('#avg-advance').click();
  await expect(page.locator('#avg-text')).not.toHaveText(prompt!);
  await skipAvg(page);
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.evaluate(() => (window as unknown as { storyWin: () => void }).storyWin());
  await page.clock.runFor(4000);
  await skipAvg(page);
  await page.locator('#home').click();
  await page.locator('#menu-story').click();
  await page.locator('#story-list button[data-level="1"][data-kind="meet"]').click();
  await expect(story).toBeVisible();
  for (let i = 0; i < 200 && !(await choices.first().isVisible()); i++) await page.locator('#avg-advance').click();
  await expect(choices.first()).toBeVisible();
  await choices.first().click();
  await expect(page.locator('#avg-text')).not.toHaveText(prompt!);
  await page.locator('#avg-leave').click();
  await expect(page.locator('#title-screen')).toBeVisible();
  await expect(story).toBeHidden();
});

test('monster form shows a monster standee and monster wording, and toggles back on the open line', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.character-form', 'monster'));
  await page.goto('/');
  await page.locator('#menu-start').click();
  const story = page.locator('#avg');
  await expect(story).toBeVisible();
  const text = page.locator('#avg-text');
  for (let i = 0; i < 40 && !(await text.textContent())?.includes('完整的狼首'); i++) await page.locator('#avg-advance').click();
  await expect(text).toContainText('完整的狼首');
  await expect(text).toContainText('黄眼睛');
  await expect(text).not.toContainText('长发又深又乱');
  await expect(page.locator('#avg-figure')).toHaveAttribute('src', /\/1-monster\.webp/);
  await page.locator('#menu-form').evaluate(button => (button as HTMLButtonElement).click());
  await expect(text).toContainText('长发又深又乱');
  await expect(text).not.toContainText('完整的狼首');
  await expect(page.locator('#avg-figure')).toHaveAttribute('src', /\/1-human\.webp/);
  await page.locator('#avg-skip').click();
  await expect(story).toBeHidden();
  await page.locator('#home').click();
  await page.locator('#menu-story').click();
  await page.locator('#story-list button[data-level="1"][data-kind="meet"]').click();
  for (let i = 0; i < 40 && !(await text.textContent())?.includes('长发又深又乱'); i++) await page.locator('#avg-advance').click();
  await expect(text).toContainText('狼耳立着');
  await expect(page.locator('#avg-figure')).toHaveAttribute('src', /\/1-human\.webp/);
});

test('human form keeps a human standee on 魔物相认, including the two-moon line', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('linkblock.fenglin.character-form', 'human');
    localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 5, cleared: [5] }));
    localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({
      clear: false, ninety: false, perfect: false,
      levels: { 5: { clear: true, ninety: true, perfect: true } },
    }));
  });
  await page.goto('/');
  await page.locator('#menu-story').click();
  await page.locator('#story-list button[data-level="5"][data-kind="hiddenClear"]').click();
  const text = page.locator('#avg-text');
  const figure = page.locator('#avg-figure');
  const advance = page.locator('#avg-advance');
  for (let i = 0; i < 80 && !(await text.textContent())?.includes('天上有两轮月亮'); i++) await advance.click();
  await expect(text).toContainText('天上有两轮月亮');
  await expect(page.locator('#avg-meta')).toContainText('亲密');
  await expect(figure).toHaveAttribute('src', /\/5-human/);
  await expect.poll(() => figure.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(864);
  await page.locator('#menu-form').evaluate(button => (button as HTMLButtonElement).click());
  await expect(text).toContainText('天上有两轮月亮');
  await expect(page.locator('#avg')).toHaveClass(/is-formal-cg/);
  await expect.poll(async () => {
    const current = await page.locator('#avg-bg').getAttribute('src') ?? '';
    const incoming = await page.locator('#avg-bg-next').getAttribute('src') ?? '';
    return `${current} ${incoming}`;
  }).toMatch(/cg\/5\/hidden-monster/);
  await expect(page.locator('#avg-figure-slot')).toHaveClass(/is-off/);
});

test('level 17 unsealing narration keeps the white shirt under tense and soft', async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({
    version: 3, unlocked: 20, cleared: Array.from({ length: 20 }, (_, index) => index + 1),
  })));
  await page.goto('/');
  await page.locator('#menu-story').click();
  await page.locator('#story-list button[data-level="17"][data-kind="meetClear"]').click();
  const figure = page.locator('#avg-figure');
  const text = page.locator('#avg-text');
  await expect(text).toContainText('空椅子还空着');
  await expect(figure).toHaveAttribute('data-expression', 'soft');
  await expect(figure).toHaveAttribute('src', /\/17-human-ninety-mood-soft\.webp/);
  await expect.poll(() => figure.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(864);
  await page.locator('#menu-form').evaluate(button => (button as HTMLButtonElement).click());
  await expect(page.locator('#avg')).toHaveClass(/is-formal-cg/);
  await expect.poll(async () => {
    const current = await page.locator('#avg-bg').getAttribute('src') ?? '';
    const incoming = await page.locator('#avg-bg-next').getAttribute('src') ?? '';
    return `${current} ${incoming}`;
  }).toMatch(/cg\/17\/meet-monster/);
  await expect(page.locator('#avg-figure-slot')).toHaveClass(/is-off/);
  await page.locator('#avg-leave').click();
  await page.locator('#menu-story').click();
  await page.locator('#story-list button[data-level="17"][data-kind="meet"]').click();
  const advance = page.locator('#avg-advance');
  const choices = page.locator('#avg-choices button');
  async function nextLine() {
    if (await choices.first().isVisible()) await choices.first().click();
    else await advance.click();
  }
  for (let i = 0; i < 200 && !(await text.textContent())?.includes('看清楚'); i++) await nextLine();
  await expect(text).toContainText('看清楚');
  await expect(figure).toHaveAttribute('src', /\/17-monster-ninety\.webp/);
  for (let i = 0; i < 40 && !(await text.textContent())?.includes('乐谱的空行'); i++) await nextLine();
  await expect(text).toContainText('乐谱的空行');
  await expect(figure).toHaveAttribute('data-expression', 'tense');
  await expect(figure).toHaveAttribute('src', /\/17-monster-ninety-mood-tense\.webp/);
  await expect.poll(() => figure.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(864);
});

test('level 17 sheet-music exchange and the soft reply keep the white shirt', async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({
    version: 3, unlocked: 20, cleared: Array.from({ length: 20 }, (_, index) => index + 1),
  })));
  await page.goto('/');
  await page.locator('#menu-story').click();
  await page.locator('#story-list button[data-level="17"][data-kind="meetClear"]').click();
  const figure = page.locator('#avg-figure');
  const text = page.locator('#avg-text');
  const advance = page.locator('#avg-advance');
  const choices = page.locator('#avg-choices button');
  for (let i = 0; i < 30 && !(await text.textContent())?.includes('他从衬衫的内袋'); i++) await advance.click();
  await expect(text).toContainText('他从衬衫的内袋');
  await expect(figure).toHaveAttribute('src', /\/17-human-ninety\.webp/);
  await expect.poll(() => figure.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(864);
  for (let i = 0; i < 80 && !(await choices.first().isVisible()); i++) await advance.click();
  await expect(text).toContainText('印收成空白以后');
  await expect(figure).toHaveAttribute('src', /\/17-human-ninety\.webp/);
  await choices.nth(1).click();
  await expect(text).toHaveText('想留下，我听见了。走吧，我不拦。挽留是台上的事，我下班了。');
  await expect(figure).toHaveAttribute('data-expression', 'soft');
  await expect(figure).toHaveAttribute('src', /\/17-human-ninety-mood-soft\.webp/);
  await expect.poll(() => figure.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(864);
});

test('failing a level does not replay the opening, and return does not trap the player', async ({ page }) => {
  await installWin(page);
  await page.goto('/');
  await page.clock.install();
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  await page.locator('#avg-leave').click();
  await expect(page.locator('#title-screen')).toBeVisible();
  await expect(page.locator('#avg')).toBeHidden();
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg-meta')).toContainText('初见');
  await page.locator('#avg-skip').click();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.keyboard.press('Space');
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await page.evaluate(() => (window as unknown as { storyLose: () => void }).storyLose());
  await expect(page.locator('#overlay-title')).toHaveText('下一次，再远一点。');
  await page.locator('#primary').click();
  await expect(page.locator('#avg')).toBeHidden();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
});

test('level 20 still ends on the existing campaign settlement', async ({ page }) => {
  await installWin(page);
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({
    version: 3, unlocked: 20, cleared: Array.from({ length: 19 }, (_, index) => index + 1),
  })));
  await page.reload();
  await page.clock.install();
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg-meta')).toContainText('万象封门');
  await expect(page.locator('#avg-meta')).toContainText('初见');
  await page.locator('#avg-skip').click();
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.evaluate(() => (window as unknown as { storyWin: () => void }).storyWin());
  await page.clock.runFor(4000);
  await expect(page.locator('#avg')).toBeVisible();
  await skipAvg(page);
  await expect(page.locator('#next-level')).toBeHidden();
  await expect(page.locator('#level-title')).toContainText('临别赠物');
  await page.evaluate(() => (window as unknown as { storyWin: () => void }).storyWin());
  await page.clock.runFor(4000);
  await skipAvg(page);
  await expect(page.locator('#next-level')).toBeHidden();
  await expect(page.locator('#overlay-title')).toHaveText('20 章都解开了。');
  await expect(page.locator('#primary')).toContainText('从第一章再来');
});
