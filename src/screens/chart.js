// @ts-check
/** Character chart: every character by lesson row, coloured by how well it is known. */
import { masteredCount } from '../core/progress.js';
import { MASTERED } from '../core/srs.js';
import { audioKey, isKanji } from '../core/content.js';
import { h, jp, clear } from '../ui/dom.js';
import { btn } from '../ui/widgets.js';
import { charHash } from './practice.js';

const SCRIPTS = ['hiragana', 'katakana', 'kanji'];

/** @param {import('../app.js').App} app @param {HTMLElement} view @param {{script?:string}} p */
export function chartScreen(app, view, p) {
  const ix = app.ix, st = app.state;
  const script = p.script && ix.scripts[p.script] ? p.script : 'hiragana';
  const stages = ix.content.stages.filter(s => s.script === script);
  const all = ix.charsOf(script).map(c => c.c);
  const tabs = h('div', { class: 'tabs', role: 'tablist' }, SCRIPTS.map(s =>
    h('a', { href: '#chart-' + s, role: 'tab', 'aria-selected': String(s === script), class: 'tab' + (s === script ? ' on' : '') }, ix.scripts[s].title)));
  const legend = h('div', { class: 'legend muted small' },
    h('span', { class: 'key box-new' }), 'not started ',
    h('span', { class: 'key box1' }), 'learning ',
    h('span', { class: 'key box4' }), 'mastered');
  const rows = stages.map(stage => stage.lessons.map(l => h('div', { class: 'chart-row' },
    h('div', { class: 'row-label muted small' }, l.title),
    h('div', { class: 'cells' + (isKanji(ix.chars[l.chars[0]]) ? ' kanji' : '') }, l.chars.map(c => {
      const it = ix.chars[c], cs = st.chars[c];
      const cls = 'cell ' + (cs && cs.n ? 'box' + Math.min(cs.box, 6) + (cs.box >= MASTERED ? ' mastered' : '') : 'box-new');
      return h('div', { class: cls },
        h('a', { href: '#' + charHash(c), class: 'cell-link', 'aria-label': 'Practise ' + c }, jp(c), h('small', null, it.romaji || it.meaning)),
        h('button', { type: 'button', class: 'cell-say', 'aria-label': 'Listen to ' + c, onclick: () => app.audio.play(audioKey(it)) }, '♪'));
    })))));
  clear(view).appendChild(h('section', { class: 'chart' },
    h('div', { class: 'card' }, tabs,
      h('p', null, h('b', null, masteredCount(st, all) + ' of ' + all.length), ' mastered. Tap a character to practise it, or ♪ to hear it.'), legend),
    h('div', { class: 'card' }, rows),
    h('div', { class: 'row center-row' }, btn('pen', 'Free practice', { class: 'btn', onclick: () => app.go(charHash(all[0])) }))));
  return () => {};
}
