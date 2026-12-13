import { readFileSync } from 'node:fs';
import { indexContent } from '../../src/core/content.js';
const root = new URL('../../', import.meta.url);
export const readJSON = p => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
export const content = () => readJSON('data/content.json');
export const strokes = readJSON('data/strokes.json');
export const audio = readJSON('data/audio.json');
export const ix = () => indexContent(content());
/** Deterministic random numbers so failures can be reproduced. */
export function seeded(seed = 42) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
/** In-memory stand-in for localStorage. */
export function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), dump: () => Object.fromEntries(m) };
}
