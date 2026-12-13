import { defineConfig, devices } from '@playwright/test';

// Every E2E test runs on the three browser engines people actually use:
// Chromium (Android phones and tablets, Chrome), WebKit (every iPhone and iPad),
// and Firefox, at phone, tablet and desktop sizes.
const FAKE_MIC = { launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45000,
  expect: { timeout: 8000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4173', trace: 'off', screenshot: 'only-on-failure' },
  webServer: { command: 'node tools/serve.mjs --port 4173', url: 'http://localhost:4173/', reuseExistingServer: !process.env.CI },
  // A fake microphone, so recording can be tested in Chromium.
  projects: [
    { name: 'chrome-desktop', use: { ...devices['Desktop Chrome'], ...FAKE_MIC } },
    { name: 'android-phone', use: { ...devices['Pixel 7'], ...FAKE_MIC } },
    { name: 'android-tablet', use: { ...devices['Galaxy Tab S9'], ...FAKE_MIC } },
    { name: 'ipad', use: { ...devices['iPad (gen 7)'] } },
    { name: 'iphone', use: { ...devices['iPhone 13'] } },
    { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] } }
  ]
});
