import { test, expect } from '@playwright/test';
import { open, watchErrors } from './helpers.js';

const ROUTES = ['home', 'lesson-h1', 'review', 'practice', 'practice-30ab', 'chart-hiragana', 'chart-katakana', 'chart-kanji', 'progress', 'settings', 'help'];

test('every screen opens without errors and without sideways scrolling', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'home');
  for (const r of ROUTES) {
    await page.evaluate(h => { location.hash = h; }, r);
    await expect(page.locator('#view > *').first()).toBeVisible();
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'horizontal overflow on #' + r).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

test('the learning path starts with only the first lesson open', async ({ page }) => {
  await open(page, 'home');
  await expect(page.locator('[data-lesson=h1]')).toHaveAttribute('data-status', 'open');
  await expect(page.locator('[data-lesson=h2]')).toHaveAttribute('data-status', 'locked');
  await expect(page.locator('[data-lesson=k1]')).toHaveAttribute('data-status', 'locked');
  await page.getByTestId('continue-btn').click();
  await expect(page).toHaveURL(/#lesson-h1$/);
  await expect(page.getByTestId('phase')).toHaveText('Learn');
});

test('a locked lesson cannot be opened from its link', async ({ page }) => {
  await open(page, 'lesson-j5');
  await expect(page.getByTestId('message')).toContainText('locked');
});

test('navigation reaches every section', async ({ page }) => {
  await open(page, 'home');
  for (const [nav, re] of [['review', /#review$/], ['practice', /#practice$/], ['chart', /#chart-hiragana$/], ['progress', /#progress$/], ['settings', /#settings$/], ['home', /#home$/]]) {
    await page.locator(`[data-nav=${nav}]`).click();
    await expect(page).toHaveURL(re);
    await expect(page.locator(`[data-nav=${nav}]`)).toHaveAttribute('aria-current', 'page');
  }
});

test('unknown routes fall back to the learning path', async ({ page }) => {
  await open(page, 'no-such-page');
  await expect(page.getByTestId('continue')).toBeVisible();
});
