// @ts-check
/** Free practice: pick any character, watch it, write it in three modes, practise saying it. */
import { audioKey } from '../core/content.js';
import { T } from '../strings.js';
import { h, jp, clear } from '../ui/dom.js';
import { createPad } from '../ui/pad.js';
import { strokeOrder } from '../ui/strokeOrder.js';
import { btn, charCard, resultBox, pronunciation } from '../ui/widgets.js';

const SCRIPTS = ['hiragana', 'katakana', 'kanji'];
/** @param {string} c */
export const charHash = c => 'practice-' + c.charCodeAt(0).toString(16);

/** @param {import('../app.js').App} app @param {HTMLElement} view @param {{c?:string}} p */
export function practiceScreen(app, view, p) {
  const ix = app.ix;
  const c = p.c && ix.chars[p.c] ? p.c : 'あ';
  const it = ix.chars[c];
  /** @type {Array<() => void>} */
  const cleanups = [];
  let mode = /** @type {'trace'|'guide'|'free'} */('trace');

  // Picker
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const grid = h('div', { class: 'picker', 'data-testid': 'picker' });
  /** @param {string} script */
  function showScript(script) {
    clear(tabs); clear(grid);
    SCRIPTS.forEach(s => tabs.appendChild(h('button', { type: 'button', role: 'tab', 'aria-selected': String(s === script), class: 'tab' + (s === script ? ' on' : ''), onclick: () => showScript(s) }, ix.scripts[s].title)));
    ix.charsOf(script).forEach(o => {
      const cs = app.state.chars[o.c];
      grid.appendChild(h('a', { href: '#' + charHash(o.c), class: 'pick' + (o.c === c ? ' on' : '') + (cs ? ' box' + Math.min(cs.box, 6) : ''), 'aria-label': o.c, 'aria-current': o.c === c ? 'true' : null }, jp(o.c)));
    });
  }
  showScript(it.script);

  // Model
  const model = strokeOrder(app.paths(c), app.ref(c));
  cleanups.push(model.stop);

  // Pad
  const out = h('div', { 'aria-live': 'polite' });
  const host = h('div', { class: 'pad-host', 'data-testid': 'pad' });
  const pad = createPad(host, {
    settings: () => app.settings,
    onResult: r => {
      clear(out);
      if (!r) return;
      if (mode === 'free') app.recordRecall(c, r); else app.countAttempt();
      out.appendChild(resultBox(r, app.settings.passMark, [btn('replay', T.buttons.tryAgain, { class: 'btn pri', onclick: () => pad.reset() })]));
    }
  });
  cleanups.push(() => pad.destroy());
  const modeBtns = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Writing mode' });
  const checkBtn = btn('check', T.buttons.check, { class: 'btn pri hidden', 'data-testid': 'check', onclick: () => pad.check() });
  const modeHelp = h('p', { class: 'muted small' });
  /** @param {'trace'|'guide'|'free'} m */
  function setMode(m) {
    mode = m;
    clear(modeBtns);
    ['trace', 'guide', 'free'].forEach(k => modeBtns.appendChild(h('button', { type: 'button', role: 'radio', 'aria-checked': String(k === m), class: k === m ? 'on' : '', 'data-mode': k, onclick: () => setMode(/** @type {any} */(k)) }, T.modes[k])));
    checkBtn.classList.toggle('hidden', m !== 'free');
    modeHelp.textContent = m === 'trace' ? T.phaseHelp.learn : m === 'guide' ? T.phaseHelp.write : T.phaseHelp.recall;
    pad.load(c, app.paths(c), app.ref(c), m);
  }
  setMode('trace');

  const say = pronunciation(app, it);
  cleanups.push(say.dispose);

  clear(view).appendChild(h('section', { class: 'practice' },
    h('details', { class: 'card picker-card', open: !p.c || null }, h('summary', null, h('b', null, 'Choose a character'), h('span', { class: 'muted small' }, ' · tap to change')), tabs, grid),
    h('div', { class: 'grid2' },
      h('div', { class: 'col' }, charCard(app, it),
        h('div', { class: 'card anim' }, model.svg, btn('replay', T.buttons.replay, { class: 'btn soft', onclick: () => model.replay() })),
        say.el),
      h('div', { class: 'col' }, modeBtns, modeHelp, host,
        h('div', { class: 'tools' },
          btn('undo', T.buttons.undo, { 'data-testid': 'undo', onclick: () => pad.undo() }),
          btn('clear', T.buttons.clear, { 'data-testid': 'clear', onclick: () => pad.reset() }),
          btn('hint', T.buttons.hint, { 'data-testid': 'hint', onclick: () => pad.hint() }),
          checkBtn),
        out))));
  model.replay();
  if (p.c && app.settings.autoPlay) app.audio.play(audioKey(it));
  return () => cleanups.forEach(f => f());
}
