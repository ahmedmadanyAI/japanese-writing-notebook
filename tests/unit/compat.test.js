// Guards against using browser features that break the app on older tablets and phones
// (iOS/iPadOS 13+, Chrome 80+, Firefox 78+). JavaScript syntax is held to ES2019 by ESLint.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', '..');
const read = f => readFileSync(join(root, f), 'utf8');
const css = read('styles/app.css').replace(/\/\*[\s\S]*?\*\//g, '');
const jsFiles = ['src', 'src/core', 'src/ui', 'src/screens'].flatMap(d => readdirSync(join(root, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f));

describe('CSS works on older browsers', () => {
  const rules = css.split('}');
  it('uses no flexbox gap (Safari < 14.1)', () => {
    const bad = rules.filter(r => /display:\s*(inline-)?flex/.test(r) && /(^|[;{\s])gap:/.test(r) && !/display:\s*grid/.test(r));
    expect(bad).toEqual([]);
  });
  for (const [name, re] of [[':has()', /:has\(/], ['aspect-ratio', /aspect-ratio\s*:/], ['inset', /(^|[;{\s])inset\s*:/], ['clamp()', /clamp\(/],
    ['light-dark()', /light-dark\(/], ['container queries', /@container/], ['nesting', /&[.:\s]/], ['dvh/svh units', /\d(d|s|l)vh/]]) {
    it('does not use ' + name, () => expect(css).not.toMatch(re));
  }
  it('every grid gap also has the old grid-gap spelling', () => {
    const bad = rules.filter(r => /display:\s*grid|grid-template/.test(r) && /(^|[;{\s])gap:/.test(r) && !/grid-gap:/.test(r));
    expect(bad).toEqual([]);
  });
});

describe('JavaScript avoids APIs missing on older browsers', () => {
  for (const f of jsFiles) {
    it(f, () => {
      const src = read(f);
      for (const [name, re] of [['structuredClone', /structuredClone\(/], ['Array.prototype.at', /\.at\(-?\d/], ['replaceAll', /\.replaceAll\(/],
        ['Object.hasOwn', /Object\.hasOwn\(/], ['top-level await', /^await /m], ['Promise.any', /Promise\.any\(/], ['Array.prototype.findLast', /\.findLast\(/]]) {
        expect(src, name).not.toMatch(re);
      }
    });
  }
});

describe('the page shell', () => {
  const html = read('index.html');
  it('explains failures on old browsers instead of showing a blank page', () => {
    expect(html).toMatch(/<script nomodule>/);
    expect(html).toMatch(/<noscript>/);
    expect(html).toMatch(/type="module" src="src\/main.js"/);
  });
  it('links the manifest, icons and stylesheet that exist', () => {
    for (const m of html.matchAll(/(?:href|src)="([^"#:]+)"/g)) expect(() => read(m[1]), m[1]).not.toThrow();
    const manifest = JSON.parse(read('manifest.webmanifest'));
    for (const icon of manifest.icons) expect(() => read(icon.src), icon.src).not.toThrow();
  });
});
