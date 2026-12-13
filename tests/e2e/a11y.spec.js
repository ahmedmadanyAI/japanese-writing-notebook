import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open } from './helpers.js';

for (const route of ['home', 'lesson-h1', 'practice-3042', 'chart-hiragana', 'progress', 'settings']) {
  test(`no serious accessibility problems on #${route}`, async ({ page }) => {
    await open(page, route);
    await page.waitForTimeout(300);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
      .map(v => v.id + ': ' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | '));
    expect(serious).toEqual([]);
  });
}
