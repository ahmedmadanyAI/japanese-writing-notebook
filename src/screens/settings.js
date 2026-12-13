// @ts-check
/** Settings, backup, device check, help and credits. */
import { T } from '../strings.js';
import { h, clear, toast, confirmDialog } from '../ui/dom.js';
import { micSupport } from '../ui/mic.js';
import { btn } from '../ui/widgets.js';

export const VERSION = '2.0.0';

/** @param {import('../app.js').App} app @param {HTMLElement} view */
export function settingsScreen(app, view) {
  const s = app.settings;
  const save = () => app.save();

  /** @param {keyof import('../core/storage.js').Settings} key @param {string} label @param {string} help */
  const toggle = (key, label, help) => {
    const input = /** @type {HTMLInputElement} */(h('input', { type: 'checkbox', id: 'set-' + key, 'data-setting': key }));
    input.checked = !!s[key];
    input.addEventListener('change', () => { /** @type {any} */(s)[key] = input.checked; save(); });
    return h('label', { class: 'setting', for: 'set-' + key }, h('span', null, h('b', null, label), h('small', { class: 'muted' }, help)), input, h('span', { class: 'switch', 'aria-hidden': 'true' }));
  };

  const passOut = h('output', { for: 'set-pass', class: 'pass-out' }, s.passMark + '%');
  const pass = /** @type {HTMLInputElement} */(h('input', { type: 'range', id: 'set-pass', min: 40, max: 100, step: 5, value: s.passMark, 'data-setting': 'passMark' }));
  pass.addEventListener('input', () => { s.passMark = +pass.value; passOut.textContent = pass.value + '%'; });
  pass.addEventListener('change', save);

  // Backup
  const area = /** @type {HTMLTextAreaElement} */(h('textarea', { rows: 4, class: 'backup', 'aria-label': 'Backup text', placeholder: 'Paste a backup here to restore it' }));
  const download = () => {
    const text = app.store.exportJSON();
    area.value = text;
    try {
      const a = /** @type {HTMLAnchorElement} */(h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: 'japanese-notebook-backup-' + new Date().toISOString().slice(0, 10) + '.json' }));
      document.body.appendChild(a); a.click(); a.remove();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch (e) { /* the text box still has the backup */ }
    toast('Backup created. It is also in the box below — you can copy it.');
  };
  const copy = () => {
    area.value = area.value || app.store.exportJSON();
    area.select();
    const done = () => toast('Copied.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(area.value).then(done, () => { try { document.execCommand('copy'); done(); } catch (e) { /* select is enough */ } });
    else { try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ } }
  };
  const file = /** @type {HTMLInputElement} */(h('input', { type: 'file', accept: 'application/json,.json,text/plain', class: 'hidden', 'data-testid': 'import-file' }));
  const restore = async text => {
    if (!text.trim()) { toast('Paste a backup or choose a backup file first.'); return; }
    const ok = await confirmDialog({ title: 'Restore this backup?', body: 'It replaces the progress saved on this device.', ok: 'Restore', danger: true });
    if (!ok) return;
    if (app.store.importJSON(text)) { toast('Backup restored.'); app.go('settings'); } else toast('That is not a valid backup from this app.', 5000);
  };
  file.addEventListener('change', () => {
    const f = file.files && file.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => restore(String(r.result || ''));
    r.readAsText(f);
    file.value = '';
  });

  const reset = async () => {
    const ok = await confirmDialog({ title: 'Reset all progress?', body: 'Lessons, stars and review history on this device will be deleted. Settings are kept. This cannot be undone — make a backup first.', ok: 'Reset', danger: true });
    if (!ok) return;
    app.store.resetProgress();
    toast('Progress reset.');
    app.go('home');
  };

  clear(view).appendChild(h('section', { class: 'settings' },
    h('div', { class: 'card' }, h('h2', null, 'Writing'),
      h('label', { class: 'setting', for: 'set-pass' }, h('span', null, h('b', null, 'Pass mark'), h('small', { class: 'muted' }, 'The match score needed to pass. 70% suits beginners; raise it as writing improves.')), passOut),
      pass,
      toggle('penOnly', 'Pen only', 'Ignore finger touches completely (stops the palm drawing). Leave off if writing with a finger.'),
      toggle('strokeNumbers', 'Stroke numbers', 'Show the number and a red start dot for the next stroke while tracing.')),
    h('div', { class: 'card' }, h('h2', null, 'Sound'),
      toggle('autoPlay', 'Play sounds automatically', 'Say each character when a step opens.'),
      toggle('slowAudio', 'Slow sounds', 'Play sounds at 70% speed.'),
      h('div', { class: 'row' }, btn('speaker', 'Test sound', { class: 'btn', 'data-testid': 'test-sound', onclick: () => app.audio.play('あ', 'あめ') }))),
    h('div', { class: 'card' }, h('h2', null, 'Lessons'),
      toggle('unlockAll', 'Unlock all lessons', 'For parents and teachers: open every lesson and checkpoint without finishing the ones before.')),
    h('div', { class: 'card' }, h('h2', null, 'Backup'),
      h('p', { class: 'muted small' }, 'Progress is saved in this browser only. Make a backup to move it to another device or browser.'),
      h('div', { class: 'row' },
        btn('next', 'Download backup', { class: 'btn', 'data-testid': 'export', onclick: download }),
        btn('check', 'Copy backup text', { class: 'btn', onclick: copy }),
        btn('prev', 'Restore from file', { class: 'btn', onclick: () => file.click() }),
        btn('prev', 'Restore from text', { class: 'btn', 'data-testid': 'import-text', onclick: () => restore(area.value) })),
      area, file,
      h('div', { class: 'row' }, btn('clear', 'Reset progress', { class: 'btn danger', 'data-testid': 'reset', onclick: reset }))),
    deviceCheck(app),
    help(),
    credits()));
  return () => {};
}

/** @param {import('../app.js').App} app */
function deviceCheck(app) {
  const list = h('ul', { class: 'checks', 'data-testid': 'device-check' });
  const item = (ok, label, note) => list.appendChild(h('li', { class: ok ? 'ok' : ok === null ? 'warn' : 'bad' }, h('b', null, (ok ? '✓ ' : ok === null ? '• ' : '✗ ') + label), note ? h('small', { class: 'muted' }, ' — ' + note) : null));
  const mic = micSupport();
  const run = () => {
    clear(list);
    item(!!(/** @type {any} */(window).PointerEvent), 'Pen and touch input', /** @type {any} */(window).PointerEvent ? 'pressure-sensitive pens supported' : 'basic touch input');
    item(app.audio.ready, 'Japanese sounds', app.audio.ready ? 'loaded, ready offline' : app.audio.failed ? 'could not load — check the connection' : 'still loading');
    item(app.store.canSave, 'Saving progress', app.store.canSave ? 'saved in this browser' : 'blocked (private mode?) — progress is lost on close');
    item(mic.record ? (mic.secure ? true : false) : false, 'Record your voice', mic.record ? (mic.secure ? (mic.inFrame ? 'may be blocked inside a preview frame' : 'available') : 'needs an https:// link') : 'not supported by this browser');
    item(mic.recognize ? true : null, 'Automatic pronunciation check', mic.recognize ? 'available (needs internet)' : 'not in this browser — Record & compare still works');
    const sw = 'serviceWorker' in navigator;
    item(sw ? (navigator.serviceWorker.controller ? true : null) : null, 'Works offline', sw ? (navigator.serviceWorker.controller ? 'yes — the app is saved on this device' : 'ready after the next visit') : 'not available here');
  };
  run();
  return h('div', { class: 'card' }, h('h2', null, 'Device check'), list, h('div', { class: 'row' }, btn('replay', 'Check again', { class: 'btn', onclick: run })));
}

function help() {
  return h('div', { class: 'card', id: 'help' }, h('h2', null, 'How it works'),
    h('ol', { class: 'help' },
      h('li', null, h('b', null, 'Follow the path. '), 'Each stage (Hiragana, Katakana, Kanji) has short lessons of 5–8 characters. A lesson opens when the one before it is finished.'),
      h('li', null, h('b', null, 'Every lesson has four steps: '), 'Learn (watch the stroke order and trace it), Write (no model; each stroke is checked as you write), Recall (hear it and write from memory) and Recognize (pick the right answer).'),
      h('li', null, h('b', null, 'Match score. '), 'Your writing is compared with the real strokes: shape, position, order and direction. Pass the lesson with the pass mark (set above) to earn 1–3 stars.'),
      h('li', null, h('b', null, 'Checkpoint test. '), 'After the last lesson of a stage, a test of characters from the whole stage.'),
      h('li', null, h('b', null, 'Review every day. '), 'Characters come back on a schedule — tomorrow, in 2 days, 4, 8… — so they move into long-term memory. Characters you miss come back sooner.'),
      h('li', null, h('b', null, 'Pronunciation. '), 'In Practice, record yourself and compare with the native sound.')),
    h('h3', null, 'Install on a tablet or phone'),
    h('p', { class: 'muted small' }, 'iPad / iPhone: open in Safari → Share → Add to Home Screen. Android: Chrome menu ⋮ → Install app (or Add to Home screen). After the first visit it works without internet.'),
    h('h3', null, 'Tips for writing'),
    h('p', { class: 'muted small' }, 'Write big and use the whole square. If a resting palm draws lines, turn on "Pen only". Use Hint to see the next stroke.'));
}

function credits() {
  return h('div', { class: 'card' }, h('h2', null, 'About'),
    h('p', { class: 'muted small' }, T.appName + ' ' + VERSION + '. Free and open source (MIT).'),
    h('p', { class: 'muted small' }, 'Stroke data: KanjiVG by Ulrich Apel (CC BY-SA 3.0). Voice: Open JTalk with the NIT HTS voice (Modified BSD licence). Fonts: Klee One (Fontworks, SIL OFL) and Nunito (SIL OFL).'));
}
