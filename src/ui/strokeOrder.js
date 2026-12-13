// @ts-check
/** Animated stroke-order model: strokes draw one after another, numbered. */
import { tween, reducedMotion } from './dom.js';

const NS = 'http://www.w3.org/2000/svg';
/** @param {string} tag @param {Object<string, any>} a @param {Element} p */
const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); Object.keys(a).forEach(k => e.setAttribute(k, String(a[k]))); p.appendChild(e); return e; };

/**
 * Render the model into a new <svg> and play it. Returns {svg, replay, stop}.
 * @param {string[]} paths @param {number[][][]} ref resampled strokes (for number positions)
 */
export function strokeOrder(paths, ref) {
  const svg = /** @type {SVGSVGElement} */(document.createElementNS(NS, 'svg'));
  svg.setAttribute('viewBox', '0 0 109 109');
  svg.setAttribute('class', 'model');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Stroke order, ' + paths.length + ' stroke' + (paths.length === 1 ? '' : 's'));
  el('path', { d: 'M54.5 2v105M2 54.5h105', class: 'guide' }, svg);
  paths.forEach(d => el('path', { d, class: 'model-under' }, svg));
  const live = paths.map(d => /** @type {SVGPathElement} */(el('path', { d, class: 'model-ink' }, svg)));
  const nums = ref.map((r, i) => { const t = el('text', { x: r[0][0] - 5, y: r[0][1] - 3, class: 'model-num' }, svg); t.textContent = String(i + 1); return t; });
  let cancel = () => {}, timer = 0;

  function showAll() { live.forEach(p => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; p.style.opacity = '1'; }); nums.forEach(n => { n.style.opacity = '1'; }); }
  function replay() {
    stop();
    if (reducedMotion()) { showAll(); return; }
    const lens = live.map(p => { try { return p.getTotalLength(); } catch (e) { return 60; } });
    live.forEach((p, i) => { p.style.strokeDasharray = lens[i] + ' ' + lens[i]; p.style.strokeDashoffset = String(lens[i]); p.style.opacity = '0'; });
    nums.forEach(n => { n.style.opacity = '0'; });
    let i = 0;
    const next = () => {
      if (i >= live.length) return;
      const p = live[i], L = lens[i], n = nums[i];
      p.style.opacity = '1'; n.style.opacity = '1';
      cancel = tween(Math.max(380, L * 13 + 200), t => { p.style.strokeDashoffset = String(L * (1 - t)); }, () => { i++; timer = window.setTimeout(next, 170); });
    };
    timer = window.setTimeout(next, 250);
  }
  function stop() { cancel(); clearTimeout(timer); }
  return { svg, replay, stop, showAll };
}
