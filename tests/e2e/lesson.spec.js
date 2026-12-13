import { test, expect } from '@playwright/test';
import { open, playSession, saved, writeCorrectly, scribble, watchErrors, strokePoints, drawStrokes } from './helpers.js';

test('a whole lesson: learn, write, recall, recognize, result, and the next lesson opens', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'lesson-h1');
  const phases = new Set();
  const step = page.getByTestId('step');
  // Record the phases seen along the way.
  const seen = setInterval(() => step.getAttribute('data-type').then(t => t && phases.add(t)).catch(() => {}), 50);
  await playSession(page);
  clearInterval(seen);
  const summary = page.getByTestId('summary');
  await expect(summary).toHaveAttribute('data-pass', 'true');
  expect(Number(await summary.getAttribute('data-percent'))).toBeGreaterThanOrEqual(90);
  for (const p of ['learn', 'write', 'recall', 'recognize']) expect(phases.has(p), 'phase ' + p).toBe(true);

  const s = await saved(page);
  expect(s.lessons.h1.stars).toBeGreaterThanOrEqual(2);
  for (const c of 'あいうえお') expect(s.chars[c].n, c).toBe(1);

  await page.getByTestId('next-lesson').click();
  await expect(page).toHaveURL(/#lesson-h2$/);
  await page.getByTestId('leave').click();
  await expect(page).toHaveURL(/#home$/);
  await expect(page.locator('[data-lesson=h1]')).toHaveAttribute('data-status', 'done');
  await expect(page.locator('[data-lesson=h2]')).toHaveAttribute('data-status', 'open');

  // Progress survives a reload.
  await page.reload();
  await page.waitForSelector('html[data-ready]');
  await expect(page.locator('[data-lesson=h1]')).toHaveAttribute('data-status', 'done');
  expect(errors).toEqual([]);
});

test('failing recall brings the character back and can fail the lesson', async ({ page }) => {
  await open(page, 'lesson-h1');
  await playSession(page, { fail: () => true });
  const summary = page.getByTestId('summary');
  await expect(summary).toHaveAttribute('data-pass', 'false');
  const s = await saved(page);
  expect(s.lessons.h1.stars).toBe(0);
  expect(s.lessons.h1.attempts).toBe(1);
  await page.getByTestId('home').click();
  await expect(page.locator('[data-lesson=h2]')).toHaveAttribute('data-status', 'locked');
});

test('the writing square grades a good and a bad attempt from memory', async ({ page }) => {
  await open(page, 'practice-304b'); // か
  await page.locator('[data-mode=free]').click();
  await writeCorrectly(page);
  await page.getByTestId('check').click();
  const result = page.getByTestId('result');
  await expect(result).toHaveClass(/pass/);
  const good = parseInt(await result.locator('.pct').textContent(), 10);
  expect(good).toBeGreaterThanOrEqual(90);

  await page.getByTestId('clear').click();
  await scribble(page);
  await page.getByTestId('check').click();
  await expect(result).toHaveClass(/fail/);
  const bad = parseInt(await result.locator('.pct').textContent(), 10);
  expect(bad).toBeLessThan(50);

  const s = await saved(page);
  expect(s.chars['か'].n).toBe(2);
});

test('stroke-by-stroke mode rejects a wrong stroke and accepts the right one', async ({ page }) => {
  await open(page, 'practice-5341'); // 十
  await page.locator('[data-mode=guide]').click();
  const pad = page.getByTestId('pad');
  // Draw stroke 2 (vertical) first: it must be rejected.
  const strokes = await strokePoints(page);
  await drawStrokes(page, [strokes[1]]);
  await expect(pad).toHaveAttribute('data-strokes', '0');
  await expect(pad.locator('.pad-msg')).toContainText('stroke 2');
  await drawStrokes(page, [strokes[0]]);
  await expect(pad).toHaveAttribute('data-strokes', '1');
  await drawStrokes(page, [strokes[1]]);
  await expect(pad).toHaveAttribute('data-status', 'done');
  await expect(page.getByTestId('result')).toHaveClass(/pass/);
});

test('undo and clear work while writing', async ({ page }) => {
  await open(page, 'practice-5341');
  await page.locator('[data-mode=free]').click();
  const pad = page.getByTestId('pad');
  await writeCorrectly(page);
  await expect(pad).toHaveAttribute('data-strokes', '2');
  await page.getByTestId('undo').click();
  await expect(pad).toHaveAttribute('data-strokes', '1');
  await page.getByTestId('clear').click();
  await expect(pad).toHaveAttribute('data-strokes', '0');
  await page.getByTestId('check').click();
  await expect(pad.locator('.pad-msg')).toContainText('Write the character first');
});

test('a pen resting palm does not draw; pen strokes do', async ({ page }) => {
  await open(page, 'practice-4e00'); // 一
  await page.locator('[data-mode=free]').click();
  const pad = page.getByTestId('pad');
  const box = await pad.locator('canvas').boundingBox();
  await page.evaluate(({ x, y, w, h }) => {
    const c = document.querySelector('[data-testid=pad] canvas');
    const ev = (type, id, pointerType, px, py) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType, clientX: px, clientY: py, bubbles: true, cancelable: true, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, pressure: 0.5 }));
    // Pen writes the horizontal stroke.
    ev('pointerdown', 7, 'pen', x + w * 0.15, y + h * 0.5);
    for (let i = 1; i <= 20; i++) ev('pointermove', 7, 'pen', x + w * (0.15 + i * 0.035), y + h * 0.5);
    ev('pointerup', 7, 'pen', x + w * 0.85, y + h * 0.5);
    // A palm touch right after: ignored.
    ev('pointerdown', 8, 'touch', x + w * 0.5, y + h * 0.8);
    for (let i = 1; i <= 10; i++) ev('pointermove', 8, 'touch', x + w * (0.5 + i * 0.02), y + h * 0.8);
    ev('pointerup', 8, 'touch', x + w * 0.7, y + h * 0.8);
  }, { x: box.x, y: box.y, w: box.width, h: box.height });
  await expect(pad).toHaveAttribute('data-strokes', '1');
  await page.getByTestId('check').click();
  await expect(page.getByTestId('result')).toHaveClass(/pass/);
});

test('leaving a lesson half-way asks first', async ({ page }) => {
  await open(page, 'lesson-h1');
  await writeCorrectly(page);
  await page.getByTestId('next').click();
  await page.getByTestId('leave').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/#lesson-h1$/);
  await page.getByTestId('leave').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL(/#home$/);
});
