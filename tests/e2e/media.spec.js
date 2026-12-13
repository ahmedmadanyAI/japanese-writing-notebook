import { test, expect } from '@playwright/test';
import { open } from './helpers.js';

// Record every clip that starts and finishes playing.
const trackAudio = page => page.addInitScript(() => {
  window.__audio = { playing: 0, ended: 0, errors: [] };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.__tracked) {
      this.__tracked = true;
      this.addEventListener('playing', () => { if (this.src.indexOf('blob:') === 0) window.__audio.playing++; });
      this.addEventListener('ended', () => { if (this.src.indexOf('blob:') === 0) window.__audio.ended++; });
      this.addEventListener('error', () => window.__audio.errors.push(String(this.error && this.error.code)));
    }
    return play.apply(this, arguments);
  };
});

test('the Listen button plays the Japanese sound to the end', async ({ page }) => {
  await trackAudio(page);
  await open(page, 'practice-3042');
  await page.getByTestId('listen').first().click();
  await expect.poll(() => page.evaluate(() => window.__audio.ended), { timeout: 10000 }).toBeGreaterThan(0);
  // Code 4 = format not supported. (Headless Firefox here has no sound card, so it can
  // report an audio-output error even though the clip decoded and played to the end.)
  expect(await page.evaluate(() => window.__audio.errors)).not.toContain('4');
});

test('a lesson says each new character when it opens (after the first tap)', async ({ page }) => {
  await trackAudio(page);
  await open(page, 'home');
  await page.getByTestId('continue-btn').click(); // the tap that unlocks sound
  await expect.poll(() => page.evaluate(() => window.__audio.playing), { timeout: 10000 }).toBeGreaterThan(0);
});

test.describe('microphone', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'fake microphone is only available in Chromium');
  // The fake microphone flags are set for the Chromium projects in playwright.config.js.
  test('record yourself and play it back', async ({ page, context }) => {
    await context.grantPermissions(['microphone']);
    await open(page, 'practice-3042');
    const rec = page.getByTestId('record');
    await rec.click();
    await expect(rec).toContainText('Stop');
    await page.waitForTimeout(700);
    await rec.click();
    await expect(rec).toContainText('Record again');
    await expect(page.getByRole('button', { name: 'Play mine' })).toBeEnabled();
  });
});

test.describe('offline', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'service-worker offline mode is checked in Chromium');

  test('after one visit the app works with no connection', async ({ page, context }) => {
    await page.goto('/#home');
    await page.waitForSelector('html[data-ready]');
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r));
      return reg.active.state;
    });
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('html[data-ready]');
    await page.goto('/#lesson-h1');
    await expect(page.getByTestId('phase')).toHaveText('Learn');
    await expect.poll(() => page.evaluate(() => window.__kaki.audio.ready)).toBe(true);
    await context.setOffline(false);
  });
});
