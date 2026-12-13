import { test, expect } from '@playwright/test';
import { open, saved } from './helpers.js';
import { withDueReview } from './fixtures.js';

test('settings are saved and survive a reload', async ({ page }) => {
  await open(page, 'settings');
  await page.locator('label[for=set-penOnly]').click();
  await page.locator('#set-pass').evaluate(el => { el.value = '85'; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); });
  await expect(page.locator('.pass-out')).toHaveText('85%');
  await page.reload();
  await page.waitForSelector('html[data-ready]');
  await expect(page.locator('#set-penOnly')).toBeChecked();
  await expect(page.locator('#set-pass')).toHaveValue('85');
  const s = await saved(page);
  expect(s.settings.passMark).toBe(85);
  expect(s.settings.penOnly).toBe(true);
});

test('unlock all opens every lesson', async ({ page }) => {
  await open(page, 'settings');
  await page.locator('label[for=set-unlockAll]').click();
  await page.locator('[data-nav=home]').click();
  await expect(page.locator('[data-lesson=j10]')).toHaveAttribute('data-status', 'open');
});

test('backup, reset and restore', async ({ page }) => {
  await open(page, 'settings', { state: withDueReview() });
  const download = page.waitForEvent('download').catch(() => null);
  await page.getByTestId('export').click();
  await download;
  const text = await page.locator('textarea.backup').inputValue();
  expect(JSON.parse(text).state.chars['あ'].n).toBe(1);

  await page.getByTestId('reset').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset' }).click();
  await expect(page).toHaveURL(/#home$/);
  expect((await saved(page)).lessons).toEqual({});

  await page.locator('[data-nav=settings]').click();
  await page.locator('textarea.backup').fill(text);
  await page.getByTestId('import-text').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restore' }).click();
  await expect(page.locator('#toast')).toContainText('restored');
  expect((await saved(page)).lessons.h1.stars).toBe(2);

  await page.locator('textarea.backup').fill('{"nonsense": true}');
  await page.getByTestId('import-text').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restore' }).click();
  await expect(page.locator('#toast')).toContainText('not a valid backup');
});

test('progress from the old version of the app is kept', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('__v1')) return;
    sessionStorage.setItem('__v1', '1');
    localStorage.clear();
    localStorage.setItem('kaki-prog', JSON.stringify({ 'か': { b: 3, due: 0, n: 4, last: 88, best: 92 } }));
    localStorage.setItem('kaki-set', JSON.stringify({ pass: 80, pen: true }));
  });
  await page.goto('/?nosw#settings');
  await page.waitForSelector('html[data-ready]');
  await expect(page.locator('#set-pass')).toHaveValue('80');
  await expect(page.locator('#set-penOnly')).toBeChecked();
  await expect(page.getByTestId('due-badge')).toHaveText('1');
});

test('the device check reports sound and saving', async ({ page }) => {
  await open(page, 'settings');
  const check = page.getByTestId('device-check');
  await expect(check).toContainText('Saving progress');
  await expect.poll(async () => { await page.getByRole('button', { name: 'Check again' }).click(); return check.textContent(); }).toContain('loaded, ready offline');
});
