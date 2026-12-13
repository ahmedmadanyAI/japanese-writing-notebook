// @ts-check
/**
 * Plays the built-in Japanese clips (data/audio.json).
 *
 * Phones and tablets only allow sound that starts from a tap. The app keeps one
 * audio element for all clips and "unlocks" it on the first tap anywhere by playing
 * a silent clip; after that, the browser lets the same element play automatically
 * (for example when a quiz question opens).
 */
const SILENT = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAACAAAA/oAR0dHR0dHR0dHR0dHYmJiYmJiYmJiYmJifHx8fHx8fHx8fHx8fJaWlpaWlpaWlpaWlrGxsbGxsbGxsbGxsbHLy8vLy8vLy8vLy8vl5eXl5eXl5eXl5eXl////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQC1AAAAAAAAAP6yysejgAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==';

/**
 * @param {{loadClips: () => Promise<Object<string,string>>, isSlow: () => boolean, onBlocked?: () => void}} o
 */
export function createAudio(o) {
  /** @type {Object<string,string>|null} */
  let clips = null;
  /** @type {Promise<any>|null} */
  let loading = null;
  /** @type {HTMLAudioElement|null} */
  let el = null;
  let unlocked = false, queue = [], gapTimer = 0, failed = false;
  /** @type {Object<string,string>} */
  const urls = {};

  function element() {
    if (!el) {
      el = new Audio();
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.addEventListener('ended', () => { if (queue.length) { const next = queue.shift(); gapTimer = window.setTimeout(() => start(next), 250); } });
    }
    return el;
  }

  function load() {
    if (!loading) loading = o.loadClips().then(c => { clips = c; }, () => { failed = true; loading = null; });
    return loading;
  }

  /** @param {string} key */
  function urlFor(key) {
    if (urls[key]) return urls[key];
    const b64 = clips && clips[key];
    if (!b64) return null;
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    urls[key] = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
    return urls[key];
  }

  /** @param {string} key */
  function start(key) {
    const a = element(), url = urlFor(key);
    if (!url) return;
    a.src = url;
    a.playbackRate = o.isSlow() ? 0.7 : 1;
    try { /** @type {any} */(a).preservesPitch = true; /** @type {any} */(a).webkitPreservesPitch = true; } catch (e) { /* older browsers */ }
    const p = a.play();
    if (p && p.catch) p.catch(err => { if (err && err.name === 'NotAllowedError' && o.onBlocked) o.onBlocked(); });
  }

  const api = {
    get ready() { return !!clips; },
    get failed() { return failed; },
    load,
    /** Call from the first tap: lets later sounds play without a tap. */
    unlock() {
      if (unlocked) return;
      unlocked = true;
      const a = element();
      a.src = SILENT;
      const p = a.play();
      if (p && p.catch) p.catch(() => { unlocked = false; });
    },
    /** @param {string} key */
    has: key => !!(clips && clips[key]),
    /** Play one or more clips in a row. @param {...(string|null|undefined)} keys */
    play(...keys) {
      const list = keys.filter(Boolean);
      if (!list.length) return;
      if (!clips) { load().then(() => api.play.apply(null, list)); return; }
      api.stop();
      queue = list.slice(1);
      start(list[0]);
    },
    stop() {
      queue = [];
      clearTimeout(gapTimer);
      if (el) { try { el.pause(); } catch (e) { /* ignore */ } }
    }
  };
  return api;
}

/** @typedef {ReturnType<typeof createAudio>} AudioPlayer */
