import { expect, test, type Page } from '@playwright/test';
import type { Game } from '../src/engine';
import type { RunModifiers } from '../src/stats';

declare global {
  interface Window { battle: () => Game }
}

const SAVE_KEYS = [
  'linkblock.fenglin.levels',
  'linkblock.fenglin.tutorial',
  'linkblock.fenglin.codex',
  'linkblock.fenglin.stats',
  'linkblock.fenglin.avg',
] as const;

const LESSONS: { level: number; text: string }[] = [
  { level: 1, text: '向上' },
  { level: 3, text: '75%' },
  { level: 6, text: '护盾' },
  { level: 8, text: '移速' },
  { level: 10, text: '止步' },
  { level: 12, text: '冷却' },
  { level: 15, text: '炸弹' },
];

function saveDump(page: Page) {
  return page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), [...SAVE_KEYS]);
}

function drops(page: Page) {
  return page.evaluate(() => {
    const options = (window.battle() as unknown as { options: { powerUps?: boolean; powerUpKinds?: string[]; powerUpQueue?: string[] } }).options;
    return {
      powerUps: Boolean(options.powerUps),
      kinds: options.powerUpKinds ? [...options.powerUpKinds] : null,
      queue: options.powerUpQueue ? [...options.powerUpQueue] : null,
    };
  });
}

function modifiers(page: Page): Promise<RunModifiers> {
  return page.evaluate(() => window.battle().modifiers);
}

async function openShelf(page: Page) {
  if (await page.locator('#menu-settings-panel').isHidden()) await page.locator('#menu-settings').click();
  if (await page.locator('#menu-tutorial-list').isHidden()) await page.locator('#menu-tutorials').click();
  await expect(page.locator('#menu-tutorials')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#menu-tutorial-list')).toBeVisible();
}

async function enterLesson(page: Page, level: number) {
  await openShelf(page);
  await page.locator(`#menu-tutorial-list button[data-lesson="${level}"]`).click();
  await expect(page.locator('#title-screen')).toBeHidden();
  await expect(page.locator('#avg')).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-lesson-test', String(level));
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('#lesson')).toBeHidden();
}

async function startPlaying(page: Page) {
  await page.locator('#board').focus();
  await expect(async () => {
    if ((await page.locator('#state-label').textContent()) !== '探索中') await page.keyboard.press('Space');
    await expect(page.locator('#state-label')).toHaveText('探索中');
  }).toPass();
  await expect(page.locator('#lesson')).toBeVisible();
}

async function finishLesson(page: Page) {
  await expect(page.locator('#lesson')).toBeVisible();
  for (let step = 0; step < 6 && await page.locator('#lesson-next').isVisible(); step++) {
    await page.locator('#lesson-next').click();
  }
  await page.locator('#lesson-skip').click();
  await expect(page.locator('#title-screen')).toBeVisible();
  await expect(page.locator('#menu-settings-panel')).toBeVisible();
  await expect(page.locator('#menu-tutorial-list')).toBeVisible();
  await expect(page.locator('body')).not.toHaveAttribute('data-lesson-test');
}

async function openRunStats(page: Page) {
  await page.locator('#level-settings').click();
  await expect(page.locator('#state-label')).toHaveText('已暂停');
  await page.locator('#open-system').click();
  await page.locator('#open-stats').click();
  await expect(page.locator('#stats-dialog')).toBeVisible();
}

async function closeRunStats(page: Page) {
  await page.locator('#stats-close').click();
  await expect(page.locator('#stats-dialog')).toBeHidden();
  await page.locator('#primary').click();
  await expect(page.locator('#state-label')).toHaveText('探索中');
  await expect(page.locator('#lesson')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.route('**/src/main.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nwindow.battle = () => game;` });
  });
  await page.addInitScript(() => {
    localStorage.setItem('linkblock.fenglin.levels', JSON.stringify({ version: 3, unlocked: 2, cleared: [1] }));
    localStorage.setItem('linkblock.fenglin.tutorial', JSON.stringify({ seen: [1, 3, 6, 8, 10, 12, 15] }));
    localStorage.setItem('linkblock.fenglin.codex', JSON.stringify({ clear: true, ninety: true, perfect: true, levels: {} }));
    localStorage.setItem('linkblock.fenglin.stats', JSON.stringify({ duration: 0, cooldown: 0, speed: 1, range: 0, slay: 1 }));
    localStorage.setItem('linkblock.fenglin.avg', JSON.stringify({ seen: ['1:opening'], name: '沈照微' }));
  });
});

test('the settings shelf replays every lesson without writing the save', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const before = await saveDump(page);
  await openShelf(page);
  await expect(page.locator('#menu-tutorial-list')).toContainText('试看教学，不写入进度。');
  const ids = await page.locator('#menu-tutorial-list button').evaluateAll(buttons => buttons.map(button => button.getAttribute('data-lesson')));
  expect(ids).toEqual(['1', '3', '6', '8', '10', '12', '15']);
  await page.locator('#menu-tutorial-list').scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/opt/cursor/artifacts/tutorial-settings-desktop.png' });
  await page.locator('#menu-settings-panel').screenshot({ path: '/opt/cursor/artifacts/tutorial-settings-panel.png' });

  await enterLesson(page, 3);
  await startPlaying(page);
  await expect(page.locator('#lesson')).toContainText('75%');
  await expect(page.locator('#drill')).toBeHidden();
  await page.evaluate(() => {
    const battle = window.battle();
    battle.phase = 'won';
    battle.winReason = 'territory';
    battle.events.push('won');
  });
  await expect(page.locator('#overlay-title')).toHaveText('这一关试完了。');
  await expect(page.locator('#overlay')).toContainText('不记入进度');
  await expect(page.locator('#next-level')).toBeHidden();
  await expect(page.locator('#avg')).toBeHidden();
  expect(await saveDump(page)).toEqual(before);
  await page.locator('#primary').click();
  await expect(page.locator('#title-screen')).toBeVisible();
  await expect(page.locator('#menu-tutorial-list')).toBeVisible();
  await expect(page.locator('#seal-count')).toHaveText('已解封 1/20');
  expect(await saveDump(page)).toEqual(before);

  await enterLesson(page, 1);
  await startPlaying(page);
  await expect(page.locator('#lesson')).toContainText('向上');
  await expect(page.locator('#lesson')).toHaveClass(/is-drill/);
  await expect(page.locator('#drill')).toBeVisible();
  expect(await drops(page)).toEqual({ powerUps: false, kinds: [], queue: null });
  await page.keyboard.press('KeyR');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await expect(page.locator('body')).toHaveAttribute('data-lesson-test', '1');
  await startPlaying(page);
  await expect(page.locator('#drill')).toBeVisible();
  await finishLesson(page);
  expect(await saveDump(page)).toEqual(before);

  await enterLesson(page, 6);
  expect(await drops(page)).toEqual({
    powerUps: true,
    kinds: ['speed', 'slow', 'shield'],
    queue: ['speed', 'slow', 'shield'],
  });
  await startPlaying(page);
  await expect(page.locator('#lesson')).toContainText('护盾');
  await finishLesson(page);
  expect(await saveDump(page)).toEqual(before);

  await enterLesson(page, 8);
  expect(await drops(page)).toEqual({
    powerUps: true,
    kinds: ['speed', 'slow', 'shield'],
    queue: null,
  });
  expect(await modifiers(page)).toMatchObject({ speed: 1.04, slay: 0 });
  await startPlaying(page);
  await expect(page.locator('#lesson')).toContainText('移速');
  await expect(page.locator('#lesson')).toContainText('拾取范围');
  await openRunStats(page);
  await expect(page.locator('#stats-list .stat-row span')).toHaveText(['移速', '拾取范围']);
  await expect(page.locator('#stats-list .stat-row.is-taught span')).toHaveText(['移速', '拾取范围']);
  await expect(page.locator('#stats-note')).not.toContainText('镇杀');
  await expect(page.locator('#stats-list button:not([disabled])')).toHaveCount(0);
  await closeRunStats(page);
  await finishLesson(page);
  expect(await saveDump(page)).toEqual(before);

  await enterLesson(page, 10);
  expect(await drops(page)).toEqual({
    powerUps: true,
    kinds: ['speed', 'slow', 'shield', 'stop', 'ward'],
    queue: ['stop', 'ward'],
  });
  await startPlaying(page);
  await expect(page.locator('#lesson')).toContainText('止步');
  await finishLesson(page);
  expect(await saveDump(page)).toEqual(before);

  await enterLesson(page, 12);
  await startPlaying(page);
  await expect(page.locator('#lesson')).toContainText('冷却');
  await openRunStats(page);
  await expect(page.locator('#stats-list .stat-row span')).toHaveText(['移速', '拾取范围', '道具持续时间', '冷却缩短']);
  await expect(page.locator('#stats-list .stat-row.is-taught span')).toHaveText(['道具持续时间', '冷却缩短']);
  await closeRunStats(page);
  await finishLesson(page);
  expect(await saveDump(page)).toEqual(before);

  await enterLesson(page, 15);
  expect(await drops(page)).toEqual({ powerUps: true, kinds: null, queue: ['bomb', 'shuffle'] });
  expect((await modifiers(page)).slay).toBe(1);
  await startPlaying(page);
  await expect(page.locator('#lesson')).toContainText('炸弹');
  await expect(page.locator('#lesson')).not.toContainText('镇杀');
  await page.locator('#lesson-next').click();
  await expect(page.locator('#lesson')).toContainText('镇杀');
  await expect(page.locator('#lesson-next')).toBeHidden();
  await openRunStats(page);
  await expect(page.locator('#stats-list .stat-row span')).toHaveText(['移速', '拾取范围', '道具持续时间', '冷却缩短', '镇杀']);
  await expect(page.locator('#stats-list .stat-row.is-taught span')).toHaveText(['镇杀']);
  await expect(page.locator('#stats-note')).toContainText('镇杀');
  await closeRunStats(page);
  await expect(page.locator('#lesson')).toContainText('镇杀');
  await finishLesson(page);
  expect(await saveDump(page)).toEqual(before);
  await expect(page.locator('#seal-count')).toHaveText('已解封 1/20');

  for (const lesson of LESSONS) {
    await enterLesson(page, lesson.level);
    await startPlaying(page);
    await expect(page.locator('#lesson')).toContainText(lesson.text);
    await page.locator('#home').click();
    await expect(page.locator('#title-screen')).toBeVisible();
    await expect(page.locator('#menu-tutorial-list')).toBeVisible();
    await expect(page.locator('body')).not.toHaveAttribute('data-lesson-test');
    expect(await saveDump(page), `home from level ${lesson.level}`).toEqual(before);
  }
});

test('the tutorial list stays tappable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const before = await saveDump(page);
  await openShelf(page);
  const entry = await page.locator('#menu-tutorials').boundingBox();
  expect(entry!.height).toBeGreaterThanOrEqual(44);
  expect(entry!.x).toBeGreaterThanOrEqual(0);
  expect(entry!.x + entry!.width).toBeLessThanOrEqual(390);
  for (const button of await page.locator('#menu-tutorial-list button').all()) {
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  }
  await page.locator('#menu-tutorial-list').scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/opt/cursor/artifacts/tutorial-settings-phone.png' });
  await page.locator('#menu-tutorial-list button[data-lesson="6"]').click();
  await expect(page.locator('body')).toHaveAttribute('data-lesson-test', '6');
  await expect(page.locator('#state-label')).toHaveText('选择起点');
  await page.locator('#home').click();
  await expect(page.locator('#title-screen')).toBeVisible();
  await expect(page.locator('#menu-tutorial-list')).toBeVisible();
  expect(await saveDump(page)).toEqual(before);
});
