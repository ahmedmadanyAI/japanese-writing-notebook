// @ts-check
/**
 * Saved progress and settings, in one versioned record in localStorage.
 *
 * Bump VERSION and add a step to migrate() whenever the shape changes, so that what
 * a learner already saved keeps loading. Version 1 was the single-page app that
 * used the keys kaki-prog, kaki-set and kaki-day.
 *
 * @typedef {import('./srs.js').CharState} CharState
 * @typedef {{passMark:number, penOnly:boolean, slowAudio:boolean, strokeNumbers:boolean, unlockAll:boolean, autoPlay:boolean}} Settings
 * @typedef {{best:number, stars:number, completedAt:number, attempts:number}} LessonState
 * @typedef {{version:number, createdAt:number, settings:Settings, chars:Object<string, CharState>,
 *   lessons:Object<string, LessonState>, checkpoints:Object<string, {best:number, passedAt:number}>,
 *   days:Object<string, number>}} State
 */

export const KEY = 'kaki:v2';
export const VERSION = 2;
const LEGACY = { prog: 'kaki-prog', set: 'kaki-set', day: 'kaki-day' };

/** @returns {Settings} */
export const defaultSettings = () => ({ passMark: 70, penOnly: false, slowAudio: false, strokeNumbers: true, unlockAll: false, autoPlay: true });

/** @returns {State} */
export function defaults(now) {
  return { version: VERSION, createdAt: now || Date.now(), settings: defaultSettings(), chars: {}, lessons: {}, checkpoints: {}, days: {} };
}

/** Local calendar day as YYYY-MM-DD. @param {Date} [d] */
export function dayKey(d) {
  const x = d || new Date();
  const p = n => (n < 10 ? '0' : '') + n;
  return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
}

const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/**
 * Turn anything saved (any version, or junk) into a valid current State.
 * @param {any} raw saved v2 record, or null
 * @param {{prog?:any, set?:any, day?:any}} [legacy] parsed version-1 keys
 * @returns {State}
 */
export function migrate(raw, legacy) {
  const s = defaults(raw && num(raw.createdAt, 0) || undefined);
  if (raw && raw.version === VERSION) {
    Object.assign(s.settings, obj(raw.settings));
    s.lessons = obj(raw.lessons); s.checkpoints = obj(raw.checkpoints); s.days = obj(raw.days);
    Object.keys(obj(raw.chars)).forEach(c => {
      const v = obj(raw.chars[c]);
      s.chars[c] = { box: num(v.box, 0), due: num(v.due, 0), n: num(v.n, 0), passes: num(v.passes, 0), last: num(v.last, 0), best: num(v.best, 0) };
    });
  } else if (legacy && (legacy.prog || legacy.set || legacy.day)) {
    const set = obj(legacy.set);
    if (typeof set.pass === 'number') s.settings.passMark = set.pass;
    if (typeof set.pen === 'boolean') s.settings.penOnly = set.pen;
    if (typeof set.slow === 'boolean') s.settings.slowAudio = set.slow;
    if (typeof set.nums === 'boolean') s.settings.strokeNumbers = set.nums;
    const prog = obj(legacy.prog);
    Object.keys(prog).forEach(c => {
      const v = obj(prog[c]);
      s.chars[c] = { box: num(v.b, 0), due: num(v.due, 0), n: num(v.n, 0), passes: num(v.b, 0), last: num(v.last, 0), best: num(v.best, 0) };
    });
    const day = obj(legacy.day);
    Object.keys(day).forEach(k => {
      const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(k);
      if (m) s.days[dayKey(new Date(+m[1], +m[2] - 1, +m[3]))] = num(day[k], 0);
    });
  }
  const pm = s.settings.passMark;
  if (!(pm >= 40 && pm <= 100)) s.settings.passMark = 70;
  return s;
}

/**
 * @param {Storage|null} storage window.localStorage, or null when it is blocked
 */
export function createStore(storage) {
  const read = k => { try { const v = storage && storage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  let saved = true;
  const state = migrate(read(KEY), { prog: read(LEGACY.prog), set: read(LEGACY.set), day: read(LEGACY.day) });

  const store = {
    state,
    /** False when the browser refuses to save (private mode, storage full). */
    get canSave() { return saved; },
    save() {
      try { if (!storage) throw new Error('no storage'); storage.setItem(KEY, JSON.stringify(state)); saved = true; } catch (e) { saved = false; }
      return saved;
    },
    /** Count one practice attempt for today. */
    countToday(now) { const k = dayKey(now ? new Date(now) : undefined); state.days[k] = (state.days[k] || 0) + 1; },
    resetProgress() { state.chars = {}; state.lessons = {}; state.checkpoints = {}; state.days = {}; store.save(); },
    exportJSON() { return JSON.stringify({ app: 'japanese-writing-notebook', exportedAt: new Date().toISOString(), state }, null, 1); },
    /** @param {string} text @returns {boolean} */
    importJSON(text) {
      let data;
      try { data = JSON.parse(text); } catch (e) { return false; }
      const raw = data && data.state ? data.state : data;
      if (!raw || raw.version !== VERSION) return false;
      const next = migrate(raw);
      Object.keys(next).forEach(k => { state[k] = next[k]; });
      return store.save();
    }
  };
  return store;
}

/** @typedef {ReturnType<typeof createStore>} Store */
