import { test, expect } from '@playwright/test';
import { open, playSession, saved } from './helpers.js';
import { withDueReview, hiraganaDone } from './fixtures.js';

test('due characters are reviewed and move to a later date', async ({ page }) => {
  await open(page, 'home', { state: withDueReview() });
  await expect(page.getByTestId('due-badge')).toHaveText('2');
  await expect(page.getByTestId('due-card')).toContainText('2');
  await page.getByTestId('due-card').click();
  await expect(page).toHaveURL(/#review$/);
  await playSession(page);
  await expect(page.getByTestId('summary')).toBeVisible();
  const s = await saved(page);
  expect(s.chars['あ'].box).toBe(2);
  expect(s.chars['い'].box).toBe(3);
  expect(s.chars['あ'].due).toBeGreaterThan(Date.now());
  expect(s.chars['う'].n).toBe(3); // not due: untouched

  await page.getByTestId('home').click();
  await expect(page.getByTestId('due-badge')).toBeHidden();
  await page.locator('[data-nav=review]').click();
  await expect(page.getByTestId('message')).toContainText('Nothing to review');
  await page.getByTestId('weakest').click();
  await expect(page).toHaveURL(/#review-weakest$/);
  await expect(page.getByTestId('phase')).toHaveText('Recall');
});

test('review with nothing studied explains what to do', async ({ page }) => {
  await open(page, 'review');
  await expect(page.getByTestId('message')).toContainText('Start a lesson first');
});

test('checkpoint test opens after the stage and unlocks the next stage when passed', async ({ page }) => {
  await open(page, 'home', { state: hiraganaDone() });
  await expect(page.locator('[data-lesson=k1]')).toHaveAttribute('data-status', 'open');
  await page.getByTestId('checkpoint').first().click();
  await expect(page).toHaveURL(/#checkpoint-hiragana$/);
  await expect(page.getByTestId('counter')).toHaveText('1 / 15');
  await playSession(page);
  await expect(page.getByTestId('summary')).toHaveAttribute('data-pass', 'true');
  const s = await saved(page);
  expect(s.checkpoints.hiragana.passedAt).toBeGreaterThan(0);
  expect(Object.keys(s.chars).length).toBe(15);
});
