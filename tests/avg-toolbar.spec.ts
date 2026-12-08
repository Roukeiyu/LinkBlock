import { expect, test, type Page } from '@playwright/test';

const LABELS = [
  ['#avg-back', '上一句'],
  ['#avg-log', '记录'],
  ['#avg-auto', '自动'],
  ['#avg-hide', '隐藏'],
  ['#avg-skip', '跳过本段'],
  ['#avg-leave', '返回'],
] as const;

async function openStory(page: Page) {
  await page.goto('/');
  await page.locator('#menu-start').click();
  await expect(page.locator('#avg')).toBeVisible();
  await expect(page.locator('#avg-meta')).toContainText('初见');
}

async function controlBoxes(page: Page) {
  return page.locator('.avg-controls').evaluate(row => {
    const buttons = [...row.querySelectorAll<HTMLButtonElement>('button')].filter(button => !button.hidden && getComputedStyle(button).display !== 'none');
    return {
      row: row.getBoundingClientRect().toJSON(),
      buttons: buttons.map(button => {
        const rect = button.getBoundingClientRect();
        const label = button.querySelector<HTMLElement>('.avg-label')!;
        const labelStyle = getComputedStyle(label);
        const shown = (node: Element) => {
          for (let current: Element | null = node; current; current = current.parentElement) {
            if (current instanceof HTMLElement && current.hidden) return false;
            if (getComputedStyle(current).display === 'none') return false;
          }
          return true;
        };
        const visibleSvg = [...button.querySelectorAll('svg')].filter(shown);
        return {
          id: button.id,
          name: button.getAttribute('aria-label'),
          title: button.title,
          x: rect.x,
          y: rect.y,
          right: rect.right,
          width: rect.width,
          height: rect.height,
          labelClip: labelStyle.clipPath,
          labelPosition: labelStyle.position,
          labelWidth: label.getBoundingClientRect().width,
          svgCount: visibleSvg.length,
        };
      }),
    };
  });
}

test('phone story controls are one icon row and the desktop stage keeps labels', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openStory(page);
  await expect(page.locator('#avg-skip-all')).toBeHidden();
  for (const [selector, label] of LABELS) {
    const button = page.locator(selector);
    await expect(button).toHaveAccessibleName(label);
    await expect(button).toContainText(label);
    await expect(button.locator('.avg-label')).toBeVisible();
  }
  const desktopIcon = await page.locator('#avg-back svg').evaluate(svg => getComputedStyle(svg).display);
  expect(desktopIcon).toBe('none');
  await expect(page.locator('#avg-meta')).toContainText('第一关');

  for (const viewport of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await page.locator('#avg-skip-all').evaluate(button => { (button as HTMLButtonElement).hidden = true; });
    const open = await controlBoxes(page);
    expect(open.buttons.map(button => button.id)).toEqual(['avg-back', 'avg-log', 'avg-auto', 'avg-hide', 'avg-skip', 'avg-leave']);
    const tops = open.buttons.map(button => button.y);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
    for (const button of open.buttons) {
      expect(button.width, button.id).toBeGreaterThanOrEqual(44);
      expect(button.height, button.id).toBeGreaterThanOrEqual(44);
      expect(button.width, button.id).toBeLessThanOrEqual(46);
      expect(button.x).toBeGreaterThanOrEqual(-1);
      expect(button.right).toBeLessThanOrEqual(viewport.width + 1);
      expect(button.svgCount).toBe(1);
      expect(button.labelPosition).toBe('absolute');
      expect(button.labelClip).toContain('inset');
      expect(button.labelWidth).toBeLessThan(2);
      expect(button.name).toBe(LABELS.find(([id]) => id === `#${button.id}`)?.[1]);
      expect(button.title).toBe(button.name);
    }
    const meta = await page.locator('#avg-meta').boundingBox();
    expect(meta).toBeTruthy();
    const metaRight = meta!.x + meta!.width;
    const metaBottom = meta!.y + meta!.height;
    for (const button of open.buttons) {
      const overlaps = meta!.x < button.right - 1 && metaRight > button.x + 1 && meta!.y < button.y + button.height - 1 && metaBottom > button.y + 1;
      expect(overlaps, `${viewport.width}x${viewport.height} ${button.id} covers the chapter line`).toBe(false);
    }
    expect(metaRight).toBeLessThanOrEqual(viewport.width + 1);
    const metaFit = await page.locator('#avg-meta').evaluate(element => element.scrollWidth <= element.clientWidth + 1);
    expect(metaFit).toBe(true);

    await page.locator('#avg-skip-all').evaluate(button => { (button as HTMLButtonElement).hidden = false; });
    const all = await controlBoxes(page);
    expect(all.buttons).toHaveLength(7);
    expect(all.buttons.map(button => button.id)).toContain('avg-skip-all');
    const allTops = all.buttons.map(button => button.y);
    expect(Math.max(...allTops) - Math.min(...allTops)).toBeLessThan(1);
    expect(Math.min(...all.buttons.map(button => button.x))).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...all.buttons.map(button => button.right))).toBeLessThanOrEqual(viewport.width + 1);
    const skipAll = all.buttons.find(button => button.id === 'avg-skip-all')!;
    expect(skipAll.name).toBe('全部跳过');
    expect(skipAll.svgCount).toBe(1);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  const before = await page.locator('#avg-bg').boundingBox();
  await page.locator('#avg-auto').click();
  await expect(page.locator('#avg-auto')).toHaveAccessibleName('自动中');
  await expect(page.locator('#avg-auto')).toHaveAttribute('aria-pressed', 'true');
  const auto = await page.locator('#avg-auto').evaluate(button => ({
    text: button.textContent,
    svgs: button.querySelectorAll('svg').length,
    playHidden: (button.querySelector('.avg-ico-play') as HTMLElement).hidden,
    pauseHidden: (button.querySelector('.avg-ico-pause') as HTMLElement).hidden,
    pauseShown: getComputedStyle(button.querySelector('.avg-ico-pause svg')!).display,
  }));
  expect(auto.text).toContain('自动中');
  expect(auto.svgs).toBe(2);
  expect(auto.playHidden).toBe(true);
  expect(auto.pauseHidden).toBe(false);
  expect(auto.pauseShown).not.toBe('none');
  await page.locator('#avg-auto').click();
  await expect(page.locator('#avg-auto')).toHaveAccessibleName('自动');
  await expect(page.locator('#avg-auto')).toHaveAttribute('aria-pressed', 'false');

  await page.locator('#avg-hide').click();
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('#avg-reveal')).toBeVisible();
  await expect(page.locator('#avg-reveal')).toHaveAccessibleName('显示');
  const reveal = await page.locator('#avg-reveal').evaluate(button => ({
    width: button.getBoundingClientRect().width,
    height: button.getBoundingClientRect().height,
    svg: getComputedStyle(button.querySelector('svg')!).display,
  }));
  expect(reveal.width).toBeGreaterThanOrEqual(44);
  expect(reveal.height).toBeGreaterThanOrEqual(44);
  expect(reveal.svg).not.toBe('none');
  const hiddenBg = await page.locator('#avg-bg').boundingBox();
  expect(hiddenBg!.width).toBeCloseTo(before!.width, 0);
  expect(hiddenBg!.height).toBeCloseTo(before!.height, 0);
  await page.locator('#avg-reveal').click();
  await expect(page.locator('.avg-dock')).toHaveCSS('visibility', 'visible');
  await expect(page.locator('#avg-reveal')).toBeHidden();
});
