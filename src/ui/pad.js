// @ts-check
/**
 * The writing square.
 *
 * Modes
 *   trace  the model is shown faintly; each stroke is checked as it is drawn
 *   guide  no model; each stroke is still checked as it is drawn
 *   free   no model and no checking until check() is called (from memory)
 *
 * Input: Pointer Events (pen, finger, mouse), with a Touch/Mouse fallback for old
 * browsers. While a pen is in use, finger touches are ignored, so a palm resting on
 * the tablet does not draw (and "Pen only" in Settings ignores fingers always).
 */
import { BOX, gradeStroke, gradeCharacter, strokeModePercent } from '../core/grader.js';
import { T } from '../strings.js';
import { h, tween, reducedMotion } from './dom.js';

/** @typedef {import('../core/grader.js').Stroke} Stroke */
/** @typedef {import('../core/grader.js').Pt} Pt */
const NS = 'http://www.w3.org/2000/svg';
const INK_W = 4.6;
let lastPenAt = -1e9;

/** @param {string} tag @param {Object<string, any>} attrs @param {Element} [parent] */
function svgEl(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  Object.keys(attrs).forEach(k => e.setAttribute(k, String(attrs[k])));
  if (parent) parent.appendChild(e);
  return e;
}
/** @param {number[][]} pts */
const pathOf = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + (pts.length === 1 ? 'l0.1 0' : '');

/** Draw the red teacher's circle ("hanamaru") for a pass. @param {Element} g */
export function hanamaru(g) {
  const pts = [];
  for (let t = 0; t <= Math.PI * 6.4; t += 0.08) {
    const r = 1.5 + t * 0.75 + (t > Math.PI * 4 ? 1.2 * Math.sin(t * 7) : 0);
    pts.push([93 + r * Math.cos(t), 15 + r * Math.sin(t)]);
  }
  const p = svgEl('path', { d: pathOf(pts), fill: 'none', stroke: 'var(--red)', 'stroke-width': 1.6, 'stroke-linecap': 'round', class: 'hanamaru' }, g);
  if (reducedMotion()) return;
  const L = /** @type {SVGPathElement} */(p).getTotalLength();
  p.setAttribute('stroke-dasharray', String(L));
  tween(900, t => p.setAttribute('stroke-dashoffset', String(L * (1 - t))));
}

/**
 * @typedef {{percent:number, pass:boolean, issues?:import('../core/grader.js').Issue[], misses?:number}} PadResult
 * @param {HTMLElement} host
 * @param {{settings:() => import('../core/storage.js').Settings, onResult:(r:PadResult|null)=>void, onStroke?:()=>void}} opts
 */
export function createPad(host, opts) {
  const svg = svgEl('svg', { viewBox: '0 0 ' + BOX + ' ' + BOX, 'aria-hidden': 'true' });
  svgEl('path', { d: 'M54.5 0v109M0 54.5h109', class: 'guide' }, svg);
  const ghost = svgEl('g', {}, svg), ink = svgEl('g', {}, svg), fx = svgEl('g', {}, svg);
  const canvas = /** @type {HTMLCanvasElement} */(h('canvas'));
  const msg = h('div', { class: 'pad-msg', 'aria-live': 'polite' });
  const pad = h('div', { class: 'pad', role: 'img', 'aria-label': T.pad.label }, svg, canvas, msg);
  host.appendChild(pad);
  const ctx = /** @type {CanvasRenderingContext2D} */(canvas.getContext('2d'));

  const P = {
    c: '', mode: 'trace', /** @type {string[]} */ paths: [], /** @type {Stroke[]} */ ref: [],
    /** @type {Stroke[]} */ strokes: [], k: 0, misses: 0, missesHere: 0, /** @type {number[]} */ scores: [], done: false
  };
  /** @type {{id:number, pts:Stroke, rect:DOMRect, color:string}|null} */
  let cur = null;
  let msgTimer = 0;

  function fit() {
    const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width) return;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  /** @type {any} */
  const RO = /** @type {any} */(window).ResizeObserver;
  const ro = RO ? new RO(fit) : null;
  if (ro) ro.observe(canvas); else window.addEventListener('resize', fit);
  fit();

  /** @param {string} text @param {number} [ms] */
  function say(text, ms) {
    msg.textContent = text; msg.className = 'pad-msg on';
    clearTimeout(msgTimer); msgTimer = window.setTimeout(() => { msg.className = 'pad-msg'; }, ms || 1800);
  }
  /** @param {string} d @param {Element} g @param {string} [color] @param {number} [w] */
  const stroke = (d, g, color, w) => svgEl('path', { d, fill: 'none', stroke: color || 'var(--ink)', 'stroke-width': w || INK_W, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);

  function drawGhost() {
    while (ghost.firstChild) ghost.removeChild(ghost.firstChild);
    if (P.mode !== 'trace') return;
    P.paths.forEach((d, i) => { if (i >= P.k) stroke(d, ghost, 'var(--ghost)'); });
    if (P.done || P.k >= P.ref.length) return;
    const s = P.ref[P.k][0];
    svgEl('circle', { cx: s[0], cy: s[1], r: 2.6, fill: 'var(--red)', class: 'start-dot' }, ghost);
    if (opts.settings().strokeNumbers) {
      const t = svgEl('text', { x: s[0] - 5, y: s[1] - 4, 'font-size': 7, 'font-weight': 800, fill: 'var(--red)', 'text-anchor': 'middle' }, ghost);
      t.textContent = String(P.k + 1);
    }
  }
  /** @param {number} k */
  function showHint(k) {
    const p = /** @type {SVGPathElement} */(stroke(P.paths[k], fx, 'var(--red)'));
    p.setAttribute('class', 'hint');
    if (reducedMotion()) { window.setTimeout(() => p.remove(), 1500); return; }
    const L = p.getTotalLength();
    p.setAttribute('stroke-dasharray', String(L));
    tween(1500, t => {
      p.setAttribute('stroke-dashoffset', String(L * Math.max(0, 1 - t / 0.7)));
      p.setAttribute('opacity', String(t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3));
    }, () => p.remove());
  }
  function setStatus() { host.setAttribute('data-status', P.done ? 'done' : 'writing'); host.setAttribute('data-strokes', String(P.mode === 'free' ? P.strokes.length : P.k)); }

  function finishStrokeMode() {
    P.done = true; drawGhost(); setStatus();
    const percent = strokeModePercent(P.scores, P.misses, P.ref.length);
    const pass = percent >= opts.settings().passMark;
    if (pass) hanamaru(fx);
    opts.onResult({ percent, pass, misses: P.misses });
  }

  /** @param {Stroke} pts */
  function endStroke(pts) {
    if (P.mode === 'free') { P.strokes.push(pts); stroke(pathOf(pts), ink); setStatus(); if (opts.onStroke) opts.onStroke(); return; }
    const g = gradeStroke(pts, P.ref, P.k);
    if (g.accepted) {
      P.scores.push(g.score); stroke(P.paths[P.k], ink); P.k++; P.missesHere = 0;
      drawGhost(); setStatus();
      if (opts.onStroke) opts.onStroke();
      if (P.k >= P.ref.length) finishStrokeMode();
      return;
    }
    P.misses++; P.missesHere++;
    const bad = stroke(pathOf(pts), fx, 'var(--red)', 3.6);
    bad.setAttribute('class', 'bad');
    window.setTimeout(() => bad.remove(), 900);
    say(g.reversed ? T.pad.reversed : g.laterStroke >= 0 ? T.pad.early(g.laterStroke + 1, P.k + 1) : T.pad.off);
    if (P.missesHere >= 2 || P.mode === 'trace') showHint(P.k);
  }

  // ---- input ----
  /** @param {{clientX:number, clientY:number}} e @param {DOMRect} r */
  const point = (e, r) => /** @type {Pt} */([(e.clientX - r.left) / r.width * BOX, (e.clientY - r.top) / r.height * BOX]);
  /** @param {string} type */
  function ignored(type) {
    if (type === 'pen') { lastPenAt = Date.now(); return false; }
    if (type !== 'touch') return false;
    return opts.settings().penOnly || Date.now() - lastPenAt < 1500;
  }
  /** @param {number} id @param {{clientX:number, clientY:number}} e */
  function begin(id, e) {
    if (cur) return false;
    if (P.done) { say(T.pad.finished); return false; }
    if (!canvas.width) fit();
    const rect = canvas.getBoundingClientRect();
    cur = { id, pts: [point(e, rect)], rect, color: getComputedStyle(pad).color };
    return true;
  }
  /** @param {number} id @param {{clientX:number, clientY:number, pressure?:number, pointerType?:string}[]} evs */
  function move(id, evs) {
    if (!cur || cur.id !== id) return;
    const w = cur.rect.width / BOX;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = cur.color;
    evs.forEach(e => {
      const p = point(e, cur.rect), q = cur.pts[cur.pts.length - 1];
      if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) < 0.15) return;
      ctx.lineWidth = w * (e.pointerType === 'pen' && e.pressure ? 3.2 + e.pressure * 2.6 : INK_W);
      ctx.beginPath(); ctx.moveTo(q[0] * w, q[1] * w); ctx.lineTo(p[0] * w, p[1] * w); ctx.stroke();
      cur.pts.push(p);
    });
  }
  /** @param {number} id */
  function end(id) {
    if (!cur || cur.id !== id) return;
    const pts = cur.pts; cur = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    endStroke(pts);
  }

  /** @type {Array<[EventTarget, string, any, any]>} */
  const listeners = [];
  const on = (t, type, fn, o) => { t.addEventListener(type, fn, o); listeners.push([t, type, fn, o]); };
  if (/** @type {any} */(window).PointerEvent) {
    on(canvas, 'pointerdown', e => {
      if (ignored(e.pointerType) || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (!begin(e.pointerId, e)) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* not supported */ }
    });
    on(canvas, 'pointermove', e => {
      if (!cur || cur.id !== e.pointerId) return;
      e.preventDefault();
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      move(e.pointerId, list && list.length ? list : [e]);
    });
    on(canvas, 'pointerup', e => end(e.pointerId));
    on(canvas, 'pointercancel', e => end(e.pointerId));
    // Stop iOS from scrolling or zooming while writing.
    on(canvas, 'touchstart', e => e.preventDefault(), { passive: false });
    on(canvas, 'touchmove', e => e.preventDefault(), { passive: false });
  } else {
    on(canvas, 'touchstart', e => { const t = e.changedTouches[0]; if (begin(t.identifier, t)) e.preventDefault(); }, { passive: false });
    on(canvas, 'touchmove', e => { e.preventDefault(); [].forEach.call(e.changedTouches, t => move(t.identifier, [t])); }, { passive: false });
    on(canvas, 'touchend', e => [].forEach.call(e.changedTouches, t => end(t.identifier)));
    on(canvas, 'touchcancel', e => [].forEach.call(e.changedTouches, t => end(t.identifier)));
    on(canvas, 'mousedown', e => { if (begin(-1, e)) e.preventDefault(); });
    on(window, 'mousemove', e => move(-1, [e]));
    on(window, 'mouseup', () => end(-1));
  }

  const api = {
    element: pad,
    get done() { return P.done; },
    get strokeCount() { return P.mode === 'free' ? P.strokes.length : P.k; },
    /**
     * @param {string} c @param {string[]} paths @param {Stroke[]} ref @param {'trace'|'guide'|'free'} mode
     */
    load(c, paths, ref, mode) { P.c = c; P.paths = paths; P.ref = ref; P.mode = mode; host.setAttribute('data-mode', mode); host.setAttribute('data-char', c); api.reset(); },
    reset() {
      P.strokes = []; P.k = 0; P.misses = 0; P.missesHere = 0; P.scores = []; P.done = false; cur = null;
      [ink, fx].forEach(g => { while (g.firstChild) g.removeChild(g.firstChild); });
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawGhost(); setStatus();
      opts.onResult(null);
    },
    undo() {
      if (P.done) { api.reset(); return; }
      if (P.mode === 'free') { if (P.strokes.length) { P.strokes.pop(); if (ink.lastChild) ink.removeChild(ink.lastChild); } }
      else if (P.k > 0) { P.k--; P.scores.pop(); if (ink.lastChild) ink.removeChild(ink.lastChild); drawGhost(); }
      setStatus();
    },
    hint() {
      if (P.done) return;
      if (P.mode === 'free') P.ref.forEach((_, k) => window.setTimeout(() => showHint(k), k * 450));
      else showHint(P.k);
    },
    /** Grade a from-memory attempt. Returns false if nothing is written yet. */
    check() {
      if (P.done) return true;
      if (!P.strokes.length) { say(T.pad.writeFirst); return false; }
      const g = gradeCharacter(P.strokes, P.ref);
      const pass = g.percent >= opts.settings().passMark;
      P.done = true; setStatus();
      while (ink.firstChild) ink.removeChild(ink.firstChild);
      P.paths.forEach(d => stroke(d, ink, 'var(--ghost)'));
      g.drawn.forEach((s, i) => {
        const m = g.strokes[i];
        stroke(pathOf(s), ink, !m || m.reversed || m.score < 0.45 ? 'var(--red)' : m.score < 0.7 ? 'var(--warn)' : 'var(--ok)', 3.8);
      });
      if (pass) hanamaru(fx);
      opts.onResult({ percent: g.percent, pass, issues: g.issues });
      return true;
    },
    destroy() {
      listeners.forEach(l => l[0].removeEventListener(l[1], l[2], l[3]));
      if (ro) ro.disconnect(); else window.removeEventListener('resize', fit);
      clearTimeout(msgTimer);
      pad.remove();
    }
  };
  return api;
}

/** @typedef {ReturnType<typeof createPad>} Pad */
