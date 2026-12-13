// @ts-check
/**
 * Handwriting grader. Pure functions, no DOM: unit-tested in Node.
 *
 * Coordinates are KanjiVG's 109 x 109 box. A stroke is an array of [x, y] points.
 * Every stroke is resampled to N evenly spaced points so two strokes can be
 * compared point by point; the mean distance gives shape + position, and the
 * distance against the reversed reference reveals a stroke drawn backwards.
 */

/** @typedef {[number, number]} Pt */
/** @typedef {Pt[]} Stroke */
/** @typedef {{score:number, dist:number, reversed:boolean}} StrokeMatch */

export const N = 24;
export const BOX = 109;

/** Score tuning: a mean distance of FULL units or less scores 1, FULL+SPAN or more scores 0. */
const FULL = 5;
const SPAN = 22;
/** A stroke counts as accepted in stroke-by-stroke modes at this score. */
export const ACCEPT = 0.45;
/** A stroke that matches another stroke this well is reported as an order mistake. */
const ORDER_MATCH = 0.6;

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Turn an SVG path string (M, L, H, V, C, S, Q, T, Z; absolute or relative) into a polyline.
 * @param {string} d
 * @returns {Stroke}
 */
export function samplePath(d) {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtZz]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  /** @type {Stroke} */
  const out = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, qx = 0, qy = 0;
  const num = () => parseFloat(tokens[i++]);
  const isNum = () => i < tokens.length && !/[A-Za-z]/.test(tokens[i]);
  const cubic = (x1, y1, x2, y2, x3, y3) => {
    for (let t = 1; t <= 16; t++) {
      const s = t / 16, u = 1 - s;
      out.push([u * u * u * x + 3 * u * u * s * x1 + 3 * u * s * s * x2 + s * s * s * x3,
        u * u * u * y + 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s * y3]);
    }
    cx = x2; cy = y2; x = x3; y = y3;
  };
  while (i < tokens.length) {
    if (!isNum()) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M': x = ox + num(); y = oy + num(); sx = x; sy = y; out.push([x, y]); cmd = rel ? 'l' : 'L'; cx = x; cy = y; break;
      case 'L': x = ox + num(); y = oy + num(); out.push([x, y]); cx = x; cy = y; break;
      case 'H': x = ox + num(); out.push([x, y]); cx = x; cy = y; break;
      case 'V': y = oy + num(); out.push([x, y]); cx = x; cy = y; break;
      case 'C': { const a = ox + num(), b = oy + num(), c = ox + num(), e = oy + num(), f = ox + num(), g = oy + num(); cubic(a, b, c, e, f, g); break; }
      case 'S': { const a = 2 * x - cx, b = 2 * y - cy, c = ox + num(), e = oy + num(), f = ox + num(), g = oy + num(); cubic(a, b, c, e, f, g); break; }
      case 'Q': { qx = ox + num(); qy = oy + num(); const f = ox + num(), g = oy + num(); cubic(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), f + 2 / 3 * (qx - f), g + 2 / 3 * (qy - g), f, g); break; }
      case 'T': { qx = 2 * x - qx; qy = 2 * y - qy; const f = ox + num(), g = oy + num(); cubic(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), f + 2 / 3 * (qx - f), g + 2 / 3 * (qy - g), f, g); break; }
      case 'Z': x = sx; y = sy; out.push([x, y]); break;
      default: i++; // unknown token: skip rather than loop forever
    }
  }
  return out;
}

/** @param {Stroke} pts */
export function length(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
  return L;
}

/**
 * Resample a polyline to n points evenly spaced along its length.
 * @param {Stroke} pts
 * @param {number} [n]
 * @returns {Stroke}
 */
export function resample(pts, n) {
  n = n || N;
  if (!pts.length) return [];
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  const L = cum[cum.length - 1];
  if (pts.length < 2 || L < 0.5) return Array.from({ length: n }, () => /** @type {Pt} */([pts[0][0], pts[0][1]]));
  /** @type {Stroke} */
  const out = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = L * i / (n - 1);
    while (j < cum.length - 2 && cum[j + 1] < t) j++;
    const seg = cum[j + 1] - cum[j] || 1, f = Math.min(1, Math.max(0, (t - cum[j]) / seg));
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f]);
  }
  return out;
}

/**
 * Light smoothing of pen input (moving average), so hand jitter does not make a
 * stroke look longer than it is and shift the resampled points along it.
 * @param {Stroke} pts
 * @returns {Stroke}
 */
export function smooth(pts) {
  if (pts.length < 5) return pts;
  let cur = pts;
  for (let pass = 0; pass < 2; pass++) {
    /** @type {Stroke} */
    const next = [cur[0]];
    for (let i = 1; i < cur.length - 1; i++) next.push([(cur[i - 1][0] + cur[i][0] + cur[i + 1][0]) / 3, (cur[i - 1][1] + cur[i][1] + cur[i + 1][1]) / 3]);
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

/** Resample a user stroke for comparison. @param {Stroke} pts */
export const prepare = pts => resample(smooth(pts));

/**
 * Reference strokes for a character, resampled. Cache the result per character.
 * @param {string[]} paths SVG path strings in stroke order
 * @returns {Stroke[]}
 */
export function reference(paths) {
  return paths.map(d => resample(samplePath(d)));
}

/**
 * Compare one resampled user stroke with one resampled reference stroke.
 * @param {Stroke} u
 * @param {Stroke} r
 * @returns {StrokeMatch}
 */
export function compareStroke(u, r) {
  let d = 0, rv = 0;
  for (let i = 0; i < N; i++) { d += dist(u[i], r[i]); rv += dist(u[i], r[N - 1 - i]); }
  d /= N; rv /= N;
  return { score: Math.max(0, Math.min(1, 1 - (d - FULL) / SPAN)), dist: d, reversed: rv < d * 0.62 && d > 9 };
}

/**
 * Stroke-by-stroke grading (trace and guided modes): is this the expected next stroke?
 * @param {Stroke} userPts raw points of the stroke just drawn
 * @param {Stroke[]} ref reference strokes
 * @param {number} k index of the expected stroke
 * @returns {{accepted:boolean, score:number, reversed:boolean, laterStroke:number}}
 *   laterStroke is the index of a later stroke this one matches (an order mistake), or -1.
 */
export function gradeStroke(userPts, ref, k) {
  const u = prepare(userPts);
  const m = compareStroke(u, ref[k]);
  const accepted = m.score >= ACCEPT && !m.reversed;
  let laterStroke = -1;
  if (!accepted) {
    for (let i = k + 1; i < ref.length; i++) {
      if (compareStroke(u, ref[i]).score >= ORDER_MATCH) { laterStroke = i; break; }
    }
  }
  return { accepted, score: m.score, reversed: m.reversed, laterStroke };
}

/**
 * Score for a finished stroke-by-stroke attempt, 0-100.
 * @param {number[]} scores score of each accepted stroke
 * @param {number} misses rejected attempts
 * @param {number} total number of strokes in the character
 */
export function strokeModePercent(scores, misses, total) {
  if (!total) return 0;
  const base = scores.reduce((a, b) => a + b, 0) / total * 100;
  return Math.max(0, Math.min(100, Math.round(base - 7 * misses)));
}

/** @param {Stroke[]} strokes */
function bbox(strokes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  strokes.forEach(s => s.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }));
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, size: Math.max(x1 - x0, y1 - y0, 1) };
}

/**
 * @typedef {{type:'count', wrote:number, expected:number}
 *   | {type:'reversed', stroke:number}
 *   | {type:'order', stroke:number, looksLike:number}
 *   | {type:'shape', stroke:number}
 *   | {type:'perfect'}} Issue
 * @typedef {{percent:number, strokes:(StrokeMatch|null)[], drawn:Stroke[], issues:Issue[]}} Grade
 */

/**
 * Grade a whole character written freely (from-memory mode).
 * The writing is scored as written and also re-centred and re-scaled onto the
 * reference, and the better of the two counts, so a correct character written a
 * little small or off-centre is not punished.
 * @param {Stroke[]} userStrokes raw strokes in the order written
 * @param {Stroke[]} ref reference strokes
 * @returns {Grade}
 */
export function gradeCharacter(userStrokes, ref) {
  const strokes = userStrokes.filter(s => s.length > 0);
  if (!strokes.length || !ref.length) return { percent: 0, strokes: ref.map(() => null), drawn: strokes, issues: [{ type: 'count', wrote: strokes.length, expected: ref.length }] };
  const rb = bbox(ref), ub = bbox(strokes), k = rb.size / ub.size;
  const fitted = strokes.map(s => s.map(p => /** @type {Pt} */([(p[0] - ub.cx) * k + rb.cx, (p[1] - ub.cy) * k + rb.cy])));
  const score = set => {
    const matches = ref.map((r, i) => set[i] ? compareStroke(prepare(set[i]), r) : null);
    const total = matches.reduce((a, m) => a + (m ? (m.reversed ? m.score * 0.4 : m.score) : 0), 0);
    return { value: total / Math.max(ref.length, set.length), matches, set };
  };
  const a = score(strokes), b = score(fitted), best = b.value > a.value ? b : a;
  /** @type {Issue[]} */
  const issues = [];
  if (strokes.length !== ref.length) issues.push({ type: 'count', wrote: strokes.length, expected: ref.length });
  best.matches.forEach((m, i) => {
    if (!m) return;
    if (m.reversed) { issues.push({ type: 'reversed', stroke: i }); return; }
    if (m.score >= 0.5) return;
    const u = prepare(best.set[i]);
    let j = -1, bs = 0;
    ref.forEach((r, x) => { const s = compareStroke(u, r).score; if (x !== i && s > bs) { bs = s; j = x; } });
    issues.push(bs >= ORDER_MATCH ? { type: 'order', stroke: i, looksLike: j } : { type: 'shape', stroke: i });
  });
  if (!issues.length) issues.push({ type: 'perfect' });
  return { percent: Math.round(best.value * 100), strokes: best.matches, drawn: best.set, issues };
}
