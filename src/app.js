// @ts-check
/**
 * The app context shared by all screens: content, saved state, audio, helpers.
 */
import { indexContent } from './core/content.js';
import { reference } from './core/grader.js';
import { record } from './core/srs.js';
import { T } from './strings.js';
import { toast } from './ui/dom.js';

/**
 * @param {{content:import('./core/content.js').Content, strokes:Object<string,string[]>,
 *   store:import('./core/storage.js').Store, audio:import('./ui/audio.js').AudioPlayer}} o
 */
export function createApp(o) {
  const ix = indexContent(o.content);
  /** @type {Object<string, import('./core/grader.js').Stroke[]>} */
  const refs = {};
  let warnedSave = false;
  const app = {
    ix,
    store: o.store,
    audio: o.audio,
    get state() { return o.store.state; },
    get settings() { return o.store.state.settings; },
    /** @param {string} c */
    paths: c => o.strokes[c] || [],
    /** @param {string} c */
    ref: c => refs[c] || (refs[c] = reference(o.strokes[c] || [])),
    save() {
      const ok = o.store.save();
      if (!ok && !warnedSave) { warnedSave = true; toast(T.saveFailed, 6000); }
      return ok;
    },
    /** Count one writing attempt for today's total. */
    countAttempt() { o.store.countToday(); app.save(); },
    /** Record a from-memory result in spaced review. @param {string} c @param {{percent:number, pass:boolean}} r */
    recordRecall(c, r) {
      o.store.state.chars[c] = record(o.store.state.chars[c], r, Date.now());
      o.store.countToday();
      app.save();
    },
    /** @param {string} hash e.g. 'lesson-h1' */
    go(hash) { if (location.hash === '#' + hash) window.dispatchEvent(new Event('hashchange')); else location.hash = hash; }
  };
  return app;
}

/** @typedef {ReturnType<typeof createApp>} App */
