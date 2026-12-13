// Builds dist/japanese-writing-notebook.html: the whole app in one file (code, styles,
// fonts, stroke data and sounds), for sharing or for hosts that serve a single page.
// It needs no server and no internet. Run:  npm run build:single
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f, enc) => readFileSync(join(ROOT, f), enc);
const b64 = f => read(f).toString('base64');
// Make text safe inside an inline <script>.
const safe = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

const js = (await build({
  entryPoints: [join(ROOT, 'src/main.js')], bundle: true, format: 'iife', target: 'es2019', // the source is already held to ES2019 by ESLint
  minify: true, write: false, legalComments: 'none'
})).outputFiles[0].text;

const css = read('styles/app.css', 'utf8').replace(/url\(\.\.\/fonts\/([\w-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${b64('fonts/' + f)})`);

const data = {
  content: JSON.parse(read('data/content.json', 'utf8')),
  strokes: JSON.parse(read('data/strokes.json', 'utf8')),
  audio: JSON.parse(read('data/audio.json', 'utf8'))
};

let html = read('index.html', 'utf8')
  .replace(/<link rel="manifest"[^>]*>\n/, '')
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/png" href="data:image/png;base64,${b64('icons/favicon-64.png')}">`)
  .replace(/<link rel="apple-touch-icon"[^>]*>\n/, '')
  .replace(/<link rel="stylesheet" href="styles\/app.css">/, () => `<style>\n${css}\n</style>`)
  .replace(/<script nomodule>[\s\S]*?<\/script>\n/, '')
  .replace(/<script type="module" src="src\/main.js"><\/script>/, () =>
    `<script>window.__KAKI_DATA__=${safe(JSON.stringify(data))};</script>\n<script>${safe(js)}</script>`);
if (/src="src\/|href="styles\//.test(html)) throw new Error('single-file build still links an app file');

mkdirSync(join(ROOT, 'dist'), { recursive: true });
const out = join(ROOT, 'dist', 'japanese-writing-notebook.html');
writeFileSync(out, html);
console.log(out + ': ' + (html.length / 1048576).toFixed(2) + ' MB');
