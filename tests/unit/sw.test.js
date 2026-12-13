// The service worker must list every app file and carry a hash of them, so that
// installed copies work offline and pick up every update.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { appFiles, render, ROOT } from '../../tools/build-sw.mjs';

describe('service worker', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  it('is up to date with the app files (run `npm run build:sw`)', () => {
    expect(sw).toBe(render(sw, appFiles()));
  });
  it('precaches the page, the code, the data, the fonts and the icons', () => {
    for (const f of ['./', 'index.html', 'src/main.js', 'styles/app.css', 'data/content.json', 'data/strokes.json', 'data/audio.json', 'fonts/klee-one-400.woff2', 'icons/icon-192.png', 'manifest.webmanifest']) {
      expect(sw).toContain(`'${f}'`);
    }
  });
  it('precaches every module that the app imports', () => {
    const files = appFiles();
    for (const f of files.filter(x => x.endsWith('.js'))) {
      for (const m of readFileSync(join(ROOT, f), 'utf8').matchAll(/from '(\.[^']+)'/g)) {
        const target = join(f, '..', m[1]).split('\\').join('/');
        expect(files, f + ' imports ' + target).toContain(target);
      }
    }
  });
});
