// @ts-check
/**
 * Spaced review (Leitner boxes). Each character sits in a box 0-6; a pass moves it
 * up one box and schedules it further away, a fail drops it two boxes and makes it
 * due again now.
 *
 * @typedef {{box:number, due:number, n:number, passes:number, last:number, best:number}} CharState
 */

export const DAY = 864e5;
/** Days until the next review for each box. */
export const GAPS = [0, 1, 2, 4, 8, 16, 32];
/** Box at which a character counts as mastered. */
export const MASTERED = 4;

/** @returns {CharState} */
export const fresh = () => ({ box: 0, due: 0, n: 0, passes: 0, last: 0, best: 0 });

/**
 * @param {CharState|undefined} s
 * @param {{pass:boolean, percent:number}} result
 * @param {number} now ms timestamp
 * @returns {CharState}
 */
export function record(s, result, now) {
  const next = Object.assign(fresh(), s || {});
  next.n += 1;
  next.last = result.percent;
  next.best = Math.max(next.best, result.percent);
  if (result.pass) { next.passes += 1; next.box = Math.min(GAPS.length - 1, next.box + 1); } else { next.box = Math.max(0, next.box - 2); }
  next.due = now + GAPS[next.box] * DAY;
  return next;
}

/** @param {CharState|undefined} s @param {number} now */
export const isDue = (s, now) => !!s && s.n > 0 && s.due <= now;

/**
 * Pick up to n characters for a review session: due ones first (lowest box first),
 * ties broken at random.
 * @param {string[]} chars characters the learner has studied
 * @param {Object<string, CharState>} states
 * @param {number} n
 * @param {number} now
 * @param {() => number} [rng]
 * @param {{includeNotDue?:boolean}} [opts] also fill with not-yet-due, weakest first
 */
export function pickForReview(chars, states, n, now, rng, opts) {
  const r = rng || Math.random;
  const ranked = chars
    .filter(c => states[c] && states[c].n > 0 && ((opts && opts.includeNotDue) || isDue(states[c], now)))
    .map(c => ({ c, k: (isDue(states[c], now) ? 0 : 100) + states[c].box * 10 + states[c].last / 20 + r() }));
  ranked.sort((a, b) => a.k - b.k);
  return ranked.slice(0, n).map(x => x.c);
}
