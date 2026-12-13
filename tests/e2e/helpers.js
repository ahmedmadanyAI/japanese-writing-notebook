// Shared helpers for the end-to-end tests.
import { expect } from '@playwright/test';

/** Open a route with a clean slate and wait until the app has started. */
export async function open(page, route = 'home', { keepState = false, state } = {}) {
  if (!keepState) {
    await page.addInitScript(s => {
      if (sessionStorage.getItem('__e2e_init')) return;
      sessionStorage.setItem('__e2e_init', '1');
      localStorage.clear();
      if (s) localStorage.setItem('kaki:v2', JSON.stringify(s));
    }, state || null);
  }
  await page.goto('/?nosw#' + route);
  await page.waitForSelector('html[data-ready]');
}

/** Collect console errors and uncaught exceptions for a page. */
export function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  return errors;
}

/**
 * Points along each stroke of the character in the writing square, in page pixels.
 * `transform` lets a test write badly on purpose (shift, scale, reverse, scribble).
 */
export async function strokePoints(page, padSel = '[data-testid=pad]') {
  await page.locator(padSel).scrollIntoViewIfNeeded();
  return page.evaluate(sel => {
    const host = document.querySelector(sel);
    const c = host.getAttribute('data-char');
    const paths = window.__kaki.paths(c);
    const svg = host.querySelector('svg');
    const r = host.querySelector('canvas').getBoundingClientRect();
    return paths.map(d => {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
      const L = p.getTotalLength(), n = Math.max(6, Math.ceil(L / 3)), pts = [];
      for (let i = 0; i <= n; i++) {
        const q = p.getPointAtLength(L * i / n);
        pts.push([r.left + q.x / 109 * r.width, r.top + q.y / 109 * r.height]);
      }
      p.remove();
      return pts;
    });
  }, padSel);
}

/** Draw strokes with the mouse (works on every engine). */
export async function drawStrokes(page, strokes) {
  for (const pts of strokes) {
    await page.mouse.move(pts[0][0], pts[0][1]);
    await page.mouse.down();
    for (const p of pts.slice(1)) await page.mouse.move(p[0], p[1]);
    await page.mouse.up();
  }
}

/** Write the current character correctly. */
export async function writeCorrectly(page, padSel) {
  await drawStrokes(page, await strokePoints(page, padSel));
}

/** Write nonsense: a zig-zag across the square, once per stroke. */
export async function scribble(page, padSel = '[data-testid=pad]') {
  await page.locator(padSel).scrollIntoViewIfNeeded();
  const box = await page.locator(padSel + ' canvas').boundingBox();
  const n = await page.evaluate(sel => window.__kaki.paths(document.querySelector(sel).getAttribute('data-char')).length, padSel);
  const strokes = [];
  for (let k = 0; k < n; k++) {
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push([box.x + box.width * (0.1 + 0.08 * i), box.y + box.height * (i % 2 ? 0.85 : 0.15)]);
    strokes.push(k % 2 ? pts.reverse() : pts);
  }
  await drawStrokes(page, strokes);
}

/** Play through the current session step by step, writing everything correctly. */
export async function playSession(page, { fail = () => false, max = 80 } = {}) {
  const step = page.getByTestId('step');
  for (let i = 0; i < max; i++) {
    const type = await step.getAttribute('data-type');
    if (type === 'result') return;
    const c = await step.getAttribute('data-char');
    if (type === 'learn' || type === 'write') {
      await writeCorrectly(page);
    } else if (type === 'recall') {
      if (fail(c)) await scribble(page); else await writeCorrectly(page);
      await page.getByTestId('check').click();
    } else {
      await page.locator(`[data-testid=choice][data-value="${c}"]`).click();
    }
    const next = page.getByTestId('next');
    await expect(next).toBeEnabled();
    await next.click();
  }
  throw new Error('session did not finish');
}

/** Saved state as the app stores it. */
export const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('kaki:v2') || 'null'));
