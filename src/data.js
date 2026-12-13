// @ts-check
/**
 * Loads the app's data files. The single-file build puts the same data in
 * window.__KAKI_DATA__ instead, so nothing is fetched.
 */
/** @returns {any} */
const inline = () => /** @type {any} */(window).__KAKI_DATA__ || null;

/** @param {string} path */
async function getJSON(path) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(path, { cache: attempt ? 'reload' : 'default' });
      if (!res.ok) throw new Error(path + ': HTTP ' + res.status);
      return await res.json();
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

/** @returns {Promise<{content:import('./core/content.js').Content, strokes:Object<string,string[]>}>} */
export async function loadData() {
  const d = inline();
  if (d) return { content: d.content, strokes: d.strokes };
  const all = await Promise.all([getJSON('data/content.json'), getJSON('data/strokes.json')]);
  return { content: all[0], strokes: all[1] };
}

/** @returns {Promise<Object<string,string>>} */
export function loadAudioClips() {
  const d = inline();
  return d ? Promise.resolve(d.audio) : getJSON('data/audio.json');
}
