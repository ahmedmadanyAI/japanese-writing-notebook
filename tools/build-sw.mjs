// Writes the precache list and a content hash into sw.js, so every change to the
// app reaches installed copies. Run after changing any file:  npm run build:sw
// (tests/unit/sw.test.js fails if this was forgotten).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['src', 'styles', 'data', 'fonts', 'icons'];
const TOP = ['index.html', 'manifest.webmanifest'];

const walk = d => readdirSync(d).flatMap(f => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

/** Files the offline copy needs, as URLs relative to the site root. */
export function appFiles() {
  return TOP.concat(DIRS.flatMap(d => walk(join(ROOT, d)).map(p => relative(ROOT, p).split('\\').join('/'))))
    .filter(f => !/(^|\/)\.|\.map$/.test(f)).sort();
}

export function version(files) {
  const h = createHash('sha256');
  files.forEach(f => { h.update(f); h.update(readFileSync(join(ROOT, f))); });
  return h.digest('hex').slice(0, 12);
}

export function render(src, files) {
  return src
    .replace(/const VERSION = '[^']*';/, `const VERSION = '${version(files)}';`)
    .replace(/const FILES = \[[\s\S]*?\];/, 'const FILES = [\n' + ['./'].concat(files).map(f => `  '${f}'`).join(',\n') + '\n];');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const path = join(ROOT, 'sw.js');
  const files = appFiles();
  writeFileSync(path, render(readFileSync(path, 'utf8'), files));
  console.log('sw.js: ' + files.length + ' files, version ' + version(files));
}
