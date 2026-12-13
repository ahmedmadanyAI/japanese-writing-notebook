// @ts-check
/**
 * Start-up: load data, restore progress, set up sound, then route between screens.
 *
 * Routes (the part after #):
 *   home · lesson-<id> · checkpoint-<stageId> · review · review-weakest
 *   practice · practice-<hex code point> · chart-<script> · progress · settings
 */
import { createApp } from './app.js';
import { loadData, loadAudioClips } from './data.js';
import { createStore } from './core/storage.js';
import { dueChars } from './core/progress.js';
import { T } from './strings.js';
import { h, clear, toast } from './ui/dom.js';
import { ICON } from './ui/icons.js';
import { createAudio } from './ui/audio.js';
import { homeScreen } from './screens/home.js';
import { sessionScreen } from './screens/session.js';
import { practiceScreen } from './screens/practice.js';
import { chartScreen } from './screens/chart.js';
import { progressScreen } from './screens/progress.js';
import { settingsScreen } from './screens/settings.js';

const NAV = [
  { id: 'home', icon: 'home', label: T.nav.home },
  { id: 'review', icon: 'review', label: T.nav.review },
  { id: 'practice', icon: 'pen', label: T.nav.practice },
  { id: 'chart', icon: 'grid', label: T.nav.chart, href: 'chart-hiragana' },
  { id: 'progress', icon: 'chart', label: T.nav.progress },
  { id: 'settings', icon: 'gear', label: T.nav.settings }
];

/** Parse a hash into a screen name and argument. @param {string} hash */
export function parseRoute(hash) {
  const r = (hash || '').replace(/^#\/?/, '');
  const m = /^(lesson|checkpoint|practice|chart|review)-(.+)$/.exec(r);
  if (m) return { name: m[1], arg: m[2] };
  if (['home', 'review', 'practice', 'chart', 'progress', 'settings', 'help'].indexOf(r) >= 0) return { name: r, arg: '' };
  return { name: 'home', arg: '' };
}

function safeStorage() {
  try { const s = window.localStorage; const k = '__kaki_test'; s.setItem(k, '1'); s.removeItem(k); return s; } catch (e) {
    try { return window.localStorage; } catch (x) { return null; }
  }
}

async function start() {
  const root = /** @type {HTMLElement} */(document.getElementById('app'));
  let data;
  try { data = await loadData(); } catch (e) { fatal(root, e); return; }

  const store = createStore(safeStorage());
  const audio = createAudio({
    loadClips: loadAudioClips,
    isSlow: () => store.state.settings.slowAudio,
    onBlocked: () => toast(T.audioBlocked)
  });
  const app = createApp({ content: data.content, strokes: data.strokes, store, audio });
  /** @type {any} */(window).__kaki = app; // handy for debugging and tests

  // Sound may only start from a tap on phones: unlock on the first one.
  const unlock = () => { audio.unlock(); window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true); window.removeEventListener('touchend', unlock, true); };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('touchend', unlock, true);
  window.addEventListener('keydown', unlock, true);
  audio.load().then(() => { if (audio.failed) toast(T.audioFailed, 6000); });

  // Shell
  const navLinks = NAV.map(n => h('a', { href: '#' + (n.href || n.id), class: 'nav-link', 'data-nav': n.id },
    h('span', { class: 'ico', html: ICON[n.icon] }), h('span', { class: 'nav-label' }, n.label), n.id === 'review' ? h('span', { class: 'badge-count hidden', 'data-testid': 'due-badge' }) : null));
  const header = h('header', { class: 'top' },
    h('a', { class: 'brand', href: '#home' }, h('span', { class: 'logo jp', lang: 'ja' }, '書'), h('span', { class: 'brand-name' }, T.appName)),
    h('nav', { class: 'nav', 'aria-label': 'Main' }, navLinks));
  const view = h('main', { id: 'view', tabindex: '-1' });
  clear(root).appendChild(header);
  root.appendChild(view);
  root.removeAttribute('aria-busy');

  let cleanup = () => {};
  function route() {
    try { cleanup(); } catch (e) { /* ignore */ }
    cleanup = () => {};
    audio.stop();
    document.body.classList.remove('focus');
    const r = parseRoute(location.hash);
    const active = r.name === 'lesson' || r.name === 'checkpoint' ? 'home' : r.name === 'help' ? 'settings' : r.name;
    navLinks.forEach(a => { const on = a.getAttribute('data-nav') === active; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const due = dueChars(app.state, Date.now()).length;
    const badge = navLinks[1].querySelector('.badge-count');
    badge.textContent = String(due); badge.classList.toggle('hidden', !due);
    document.body.setAttribute('data-route', r.name);
    try {
      if (r.name === 'lesson') cleanup = sessionScreen(app, view, { kind: 'lesson', id: r.arg });
      else if (r.name === 'checkpoint') cleanup = sessionScreen(app, view, { kind: 'checkpoint', id: r.arg });
      else if (r.name === 'review') cleanup = sessionScreen(app, view, { kind: 'review', weakest: r.arg === 'weakest' });
      else if (r.name === 'practice') cleanup = practiceScreen(app, view, { c: r.arg ? String.fromCodePoint(parseInt(r.arg, 16) || 0x3042) : '' });
      else if (r.name === 'chart') cleanup = chartScreen(app, view, { script: r.arg });
      else if (r.name === 'progress') cleanup = progressScreen(app, view);
      else if (r.name === 'settings' || r.name === 'help') {
        cleanup = settingsScreen(app, view);
        if (r.name === 'help') { const el = document.getElementById('help'); if (el) el.scrollIntoView(); }
      } else cleanup = homeScreen(app, view);
    } catch (e) {
      console.error(e);
      clear(view).appendChild(h('div', { class: 'card message' }, h('h2', null, 'Something went wrong'), h('p', null, String(e && e.message || e)),
        h('a', { class: 'btn pri', href: '#home' }, T.buttons.home)));
    }
    if (r.name !== 'help') window.scrollTo(0, 0);
    view.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', route);
  route();
  document.documentElement.setAttribute('data-ready', 'true');

  // Keep progress on the device when storage gets tight.
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* ignore */ }
  registerWorker();
}

function registerWorker() {
  let framed = true;
  try { framed = window.self !== window.top; } catch (e) { /* cross-origin frame */ }
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:' && location.hostname !== 'localhost' || framed || /** @type {any} */(window).__KAKI_DATA__) return;
  if (/[?&]nosw\b/.test(location.search)) return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      if (!w) return;
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) toast('A new version is ready — it will be used next time you open the app.', 6000);
      });
    });
  }).catch(() => {});
}

/** @param {HTMLElement} root @param {any} e */
function fatal(root, e) {
  console.error(e);
  clear(root).appendChild(h('div', { class: 'card message' },
    h('h2', null, 'The app could not load its data'),
    h('p', null, 'Check the internet connection and try again. ' + (location.protocol === 'file:' ? 'This copy was opened as a file: use the single-file version or the website link instead.' : '')),
    h('p', { class: 'muted small' }, String(e && e.message || e)),
    h('button', { class: 'btn pri', type: 'button', onclick: () => location.reload() }, 'Reload')));
  /** @type {any} */(window).__kakiFailed = true;
}

start().catch(e => fatal(/** @type {HTMLElement} */(document.getElementById('app')), e));
