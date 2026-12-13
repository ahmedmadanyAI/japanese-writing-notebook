// @ts-check
/** Pieces shared by several screens. */
import { audioKey, exampleAudioKey, soundsLike, tipFor, isKanji } from '../core/content.js';
import { T } from '../strings.js';
import { h, jp } from './dom.js';
import { ICON } from './icons.js';
import { createRecorder, autoCheck, micSupport } from './mic.js';

/** Button with an icon. @param {string} icon @param {string} label @param {Object<string, any>} [attrs] @returns {HTMLButtonElement} */
export function btn(icon, label, attrs) {
  const a = Object.assign({ class: 'btn', type: 'button' }, attrs || {});
  return /** @type {HTMLButtonElement} */ (h('button', a, icon ? h('span', { class: 'ico', html: ICON[icon] }) : null, label ? h('span', null, label) : null));
}

/** @param {number} n @param {number} [of] */
export function stars(n, of) {
  const wrap = h('span', { class: 'stars', 'aria-label': n + ' of ' + (of || 3) + ' stars' });
  for (let i = 0; i < (of || 3); i++) wrap.appendChild(h('span', { class: i < n ? 'star on' : 'star', html: ICON.star }));
  return wrap;
}

/**
 * The character card: big character, reading, sound buttons, tip and example.
 * @param {import('../app.js').App} app @param {import('../core/content.js').Char} it
 * @param {{compact?:boolean}} [o]
 */
export function charCard(app, it, o) {
  const kanji = isKanji(it);
  const listen = btn('speaker', T.buttons.listen, { class: 'btn pri', 'data-testid': 'listen', onclick: () => app.audio.play(audioKey(it)) });
  const head = kanji
    ? [h('div', { class: 'reading big-label' }, it.meaning), h('div', { class: 'muted small' }, 'On: ', jp(it.on || '—'), it.kun ? [' · Kun: ', jp(it.kun)] : null)]
    : [h('div', { class: 'reading' }, it.romaji), h('div', { class: 'like' }, 'sounds like “' + soundsLike(it.romaji || '') + '”')];
  const tip = tipFor(it);
  const ex = it.example;
  return h('div', { class: 'card char-card' + (o && o.compact ? ' compact' : '') },
    h('div', { class: 'hero' }, h('div', { class: 'big-char' }, jp(it.c)), h('div', null, head, h('div', { class: 'row' }, listen))),
    tip ? h('p', { class: 'tip' }, tip) : null,
    ex ? h('div', { class: 'example' },
      jp(ex.word, 'ex-word'),
      h('div', null, h('div', null, kanji ? jp(ex.reading) : ex.reading), h('div', { class: 'muted small' }, ex.meaning)),
      btn('speaker', '', { 'aria-label': T.buttons.example, onclick: () => app.audio.play(exampleAudioKey(it)) })) : null);
}

/**
 * Result of a writing attempt.
 * @param {{percent:number, pass:boolean, issues?:any[], misses?:number}} r @param {number} passMark
 * @param {HTMLElement[]} [actions]
 */
export function resultBox(r, passMark, actions) {
  const notes = (r.issues || []).map(T.issue);
  if (r.misses) notes.unshift('Wrong attempts: ' + r.misses + '.');
  return h('div', { class: 'result ' + (r.pass ? 'pass' : 'fail'), role: 'status', 'data-testid': 'result' },
    h('div', { class: 'pct' }, r.percent + '%'),
    h('div', null,
      h('div', { class: 'verdict' }, T.verdict(r.percent, r.pass)),
      h('div', { class: 'meter' }, h('i', { style: { width: r.percent + '%' } })),
      h('div', { class: 'muted small' }, T.scoreLine(passMark))),
    notes.length ? h('ul', null, notes.map(n => h('li', null, n))) : null,
    actions && actions.length ? h('div', { class: 'row span' }, actions) : null);
}

/**
 * Pronunciation box: record & compare, plus auto-check where available.
 * @param {import('../app.js').App} app @param {import('../core/content.js').Char} it
 * @returns {{el:HTMLElement, dispose:()=>void}}
 */
export function pronunciation(app, it) {
  const out = h('p', { class: 'muted small', 'aria-live': 'polite' });
  const target = exampleAudioKey(it) || audioKey(it);
  const mine = btn('play', T.buttons.playMine, { disabled: true });
  const recBtn = btn('mic', T.buttons.record, { 'data-testid': 'record' });
  const rec = createRecorder({
    onState(s, message) {
      out.textContent = message;
      recBtn.classList.toggle('recording', s === 'recording');
      recBtn.lastChild.textContent = s === 'recording' ? T.buttons.stop : s === 'recorded' ? T.buttons.recordAgain : T.buttons.record;
      if (s === 'recorded') mine.disabled = false;
    }
  });
  recBtn.addEventListener('click', () => { app.audio.stop(); rec.toggle(); });
  mine.addEventListener('click', () => { app.audio.stop(); rec.playBack(); });
  const native = btn('speaker', T.buttons.native, { onclick: () => app.audio.play(target) });
  const auto = micSupport().recognize && it.example ? btn('check', T.buttons.autoCheck, {
    class: 'btn soft',
    onclick: () => {
      out.textContent = T.mic.listening;
      autoCheck([it.example.word, it.example.reading, target], (ok, message, heard) => {
        out.textContent = '';
        if (ok === null) { out.textContent = message; return; }
        out.appendChild(h('b', { class: ok ? 'ok' : 'bad' }, ok ? T.mic.correct : T.mic.notYet));
        out.appendChild(document.createTextNode(' · ' + T.mic.heard + ' '));
        out.appendChild(jp(heard || ''));
      });
    }
  }) : null;
  const el = h('div', { class: 'card say' }, h('div', { class: 'muted small' }, T.mic.intro), h('div', { class: 'row' }, recBtn, mine, native, auto), out);
  return { el, dispose: () => rec.dispose() };
}
