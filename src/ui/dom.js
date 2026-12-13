// @ts-check
/**
 * Small DOM helpers. Text always goes in through textContent, never innerHTML, so
 * content can never inject markup. Only the constant SVG icons use innerHTML.
 */

/**
 * Create an element.  h('button', {class: 'pri', onclick: fn}, 'Next')
 * @param {string} tag
 * @param {Object<string, any>|null} [attrs]
 * @param {...any} children strings, nodes, arrays, or null/false (skipped)
 * @returns {HTMLElement}
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    Object.keys(attrs).forEach(k => {
      const v = attrs[k];
      if (v == null || v === false) return;
      if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v; // trusted constants only (icons)
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    });
  }
  append(el, children);
  return el;
}

/** @param {Node} el @param {any[]} children */
function append(el, children) {
  children.forEach(c => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  });
}

/** Japanese text in the textbook font. @param {string} text @param {string} [cls] */
export const jp = (text, cls) => h('span', { class: 'jp' + (cls ? ' ' + cls : ''), lang: 'ja' }, text);

/** Remove all children. @param {Element} el */
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

/** @param {string} sel @param {ParentNode} [root] @returns {any} */
export const $ = (sel, root) => (root || document).querySelector(sel);

let toastTimer = 0;
/** Short message at the bottom of the screen. @param {string} text @param {number} [ms] */
export function toast(text, ms) {
  let t = document.getElementById('toast');
  if (!t) { t = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(t); }
  t.textContent = text;
  t.className = 'show';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { t.className = ''; }, ms || 3200);
}

/**
 * In-page dialog (the browser's confirm() is blocked in some frames).
 * @param {{title:string, body?:string, ok?:string, cancel?:string, danger?:boolean}} o
 * @returns {Promise<boolean>}
 */
export function confirmDialog(o) {
  return new Promise(resolve => {
    const prev = document.activeElement;
    const close = v => { back.remove(); document.removeEventListener('keydown', key); if (prev && /** @type {any} */(prev).focus) /** @type {any} */(prev).focus(); resolve(v); };
    const key = e => { if (e.key === 'Escape') close(false); };
    const ok = h('button', { class: o.danger ? 'btn danger' : 'btn pri', onclick: () => close(true) }, o.ok || 'OK');
    const back = h('div', { class: 'dialog-back', onclick: e => { if (e.target === back) close(false); } },
      h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dlg-t' },
        h('h2', { id: 'dlg-t' }, o.title),
        o.body ? h('p', null, o.body) : null,
        h('div', { class: 'row end' }, h('button', { class: 'btn', onclick: () => close(false) }, o.cancel || 'Cancel'), ok)));
    document.body.appendChild(back);
    document.addEventListener('keydown', key);
    ok.focus();
  });
}

/** requestAnimationFrame tween; returns a cancel function. @param {number} ms @param {(t:number)=>void} step @param {()=>void} [done] */
export function tween(ms, step, done) {
  let start = 0, id = 0, stopped = false;
  const frame = ts => {
    if (stopped) return;
    if (!start) start = ts;
    const t = Math.min(1, (ts - start) / ms);
    step(t);
    if (t < 1) id = requestAnimationFrame(frame); else if (done) done();
  };
  id = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(id); };
}

export const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
