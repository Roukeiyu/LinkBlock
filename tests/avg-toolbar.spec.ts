import { expect, test, type Locator, type Page } from '@playwright/test';

const NAMES = [
  ['#avg-back', '上一句'],
  ['#avg-log', '记录'],
  ['#avg-auto', '自动'],
  ['#avg-hide', '隐藏'],
  ['#avg-skip', '跳过本段'],
  ['#avg-skip-all', '全部跳过'],
  ['#avg-leave', '返回'],
] as const;

async function openStory(page: Page) {
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  await expect(page.locator('#avg-meta')).toContainText('初见');
}

async function metrics(button: Locator) {
  return button.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const label = element.querySelector('.avg-label');
    const labelStyle = label ? getComputedStyle(label) : null;
    const icons = [...element.querySelectorAll('.avg-ico')].map(icon => getComputedStyle(icon).display);
    return {
      x: rect.x,
      y: rect.y,
      right: rect.right,
      width: rect.width,
      height: rect.height,
      labelPosition: labelStyle?.position ?? '',
      labelDisplay: labelStyle?.display ?? '',
      icons,
    };
  });
}

test('phone story controls are one row of icon buttons with the original names', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openStory(page);
  const visible = NAMES.filter(([id]) => id !== '#avg-skip-all');
  const boxes = [];
  for (const [id, name] of visible) {
    const button = page.locator(id);
    await expect(button).toHaveAccessibleName(name);
    await expect(button).toHaveAttribute('title', name);
    const box = await metrics(button);
    boxes.push(box);
    expect(box.width, id).toBeGreaterThanOrEqual(43);
    expect(box.width, id).toBeLessThanOrEqual(45);
    expect(box.height, id).toBeGreaterThanOrEqual(43);
    expect(box.height, id).toBeLessThanOrEqual(45);
    expect(box.labelPosition, id).toBe('absolute');
    expect(box.icons.some(display => display !== 'none'), id).toBe(true);
    expect(box.x, id).toBeGreaterThanOrEqual(-1);
    expect(box.right, id).toBeLessThanOrEqual(391);
  }
  const tops = boxes.map(box => box.y);
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
  for (let i = 1; i < boxes.length; i++) expect(boxes[i].x).toBeGreaterThan(boxes[i - 1].x + 40);
  await expect(page.locator('#avg-meta')).toBeVisible();
  await expect(page.locator('#avg-skip-all')).toBeHidden();

  await page.locator('#avg-skip-all').evaluate(element => { element.hidden = false; });
  const seven = [];
  for (const [id] of NAMES) seven.push(await metrics(page.locator(id)));
  expect(Math.max(...seven.map(box => box.y)) - Math.min(...seven.map(box => box.y))).toBeLessThanOrEqual(1);
  expect(seven[0].x).toBeGreaterThanOrEqual(-1);
  expect(seven[seven.length - 1].right).toBeLessThanOrEqual(391);
  for (const box of seven) {
    expect(box.width).toBeGreaterThanOrEqual(43);
    expect(box.width).toBeLessThanOrEqual(45);
    expect(box.height).toBeGreaterThanOrEqual(43);
  }

  await page.setViewportSize({ width: 320, height: 568 });
  const narrow = [];
  for (const [id] of NAMES) narrow.push(await metrics(page.locator(id)));
  expect(Math.max(...narrow.map(box => box.y)) - Math.min(...narrow.map(box => box.y))).toBeLessThanOrEqual(1);
  expect(narrow[0].x).toBeGreaterThanOrEqual(-1);
  expect(narrow[narrow.length - 1].right).toBeLessThanOrEqual(321);
  for (const box of narrow) {
    expect(box.width).toBeGreaterThanOrEqual(43);
    expect(box.height).toBeGreaterThanOrEqual(43);
    expect(box.height).toBeLessThanOrEqual(45);
  }
});

test('a short landscape phone uses the same icon row', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await openStory(page);
  const back = await metrics(page.locator('#avg-back'));
  const leave = await metrics(page.locator('#avg-leave'));
  expect(back.labelPosition).toBe('absolute');
  expect(Math.abs(back.y - leave.y)).toBeLessThanOrEqual(1);
  expect(back.width).toBeGreaterThanOrEqual(43);
  expect(leave.right).toBeLessThanOrEqual(569);
  await expect(page.locator('#avg-back')).toHaveAccessibleName('上一句');
  await expect(page.locator('#avg-leave')).toHaveAccessibleName('返回');
});

test('desktop story controls keep readable labels', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openStory(page);
  for (const [id, name] of NAMES) {
    if (id === '#avg-skip-all') continue;
    const button = page.locator(id);
    await expect(button).toHaveAccessibleName(name);
    await expect(button.locator('.avg-label')).toBeVisible();
    await expect(button.locator('.avg-label')).toHaveText(name);
    const box = await metrics(button);
    expect(box.icons.every(display => display === 'none'), id).toBe(true);
    expect(box.width, id).toBeGreaterThan(44);
  }
  const back = await metrics(page.locator('#avg-back'));
  const leave = await metrics(page.locator('#avg-leave'));
  expect(back.width).not.toBeCloseTo(leave.width, 0);
});

test('auto and hide keep their icons when the state changes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openStory(page);
  const bg = () => page.locator('#avg-bg').evaluate(element => {
    const rect = element.getBoundingClientRect();
    return { width: rect.width, height: rect.height, x: rect.x, y: rect.y };
  });
  const before = await bg();
  const auto = page.locator('#avg-auto');
  await auto.click();
  await expect(auto).toHaveAttribute('aria-pressed', 'true');
  await expect(auto).toHaveAccessibleName('自动中');
  await expect(auto).toHaveAttribute('title', '自动中');
  await expect(auto.locator('.avg-label')).toHaveText('自动中');
  await expect(auto.locator('svg')).toHaveCount(2);
  const autoIcons = await metrics(auto);
  expect(autoIcons.icons).toEqual(['none', 'grid']);
  await expect(page.locator('#avg-hide')).toHaveAccessibleName('隐藏');
  await page.locator('#avg-hide').click();
  const reveal = page.locator('#avg-reveal');
  await expect(reveal).toBeVisible();
  await expect(reveal).toHaveAccessibleName('显示');
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
  const hidden = await bg();
  expect(hidden).toEqual(before);
  const revealBox = await metrics(reveal);
  expect(revealBox.width).toBeGreaterThanOrEqual(43);
  expect(revealBox.height).toBeGreaterThanOrEqual(43);
  expect(revealBox.icons).toEqual(['grid']);
  await reveal.click();
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'visible');
  await expect(page.locator('#avg-hide')).toHaveAccessibleName('隐藏');
  await expect(auto.locator('svg')).toHaveCount(2);
  const after = await bg();
  expect(after).toEqual(before);
});
