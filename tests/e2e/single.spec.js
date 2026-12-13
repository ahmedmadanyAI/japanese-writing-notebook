import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { watchErrors, writeCorrectly } from './helpers.js';

const file = join(import.meta.dirname, '..', '..', 'dist', 'japanese-writing-notebook.html');

test.describe('single-file version (opened from disk)', () => {
  test.skip(!existsSync(file), 'run `npm run build:single` first');

  test('works offline from a file, with sound and grading', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(pathToFileURL(file).href + '#practice-3042');
    await page.waitForSelector('html[data-ready]');
    await expect.poll(() => page.evaluate(() => window.__kaki.audio.ready)).toBe(true);
    await page.locator('[data-mode=free]').click();
    await writeCorrectly(page);
    await page.getByTestId('check').click();
    await expect(page.getByTestId('result')).toHaveClass(/pass/);
    expect(errors).toEqual([]);
  });
});
