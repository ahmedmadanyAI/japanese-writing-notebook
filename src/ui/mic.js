// @ts-check
/**
 * Pronunciation practice: record yourself and play it back next to the native clip,
 * and (where the browser offers speech recognition) an automatic check.
 */
import { T } from '../strings.js';

const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
/** @returns {any} */
const Recognition = () => /** @type {any} */(window).SpeechRecognition || /** @type {any} */(window).webkitSpeechRecognition || null;

export const micSupport = () => ({
  record: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && /** @type {any} */(window).MediaRecorder),
  recognize: !!Recognition(),
  secure: !!window.isSecureContext,
  inFrame
});

/** Turn an error name into a sentence the learner can act on. @param {string} [name] */
export function micMessage(name) {
  const denied = name === 'NotAllowedError' || name === 'SecurityError' || name === 'not-allowed' || name === 'service-not-allowed';
  if (inFrame && denied) return T.mic.frame;
  if (!window.isSecureContext) return T.mic.insecure;
  if (denied) return T.mic.denied;
  if (name === 'NotFoundError' || name === 'audio-capture') return T.mic.none;
  if (name === 'network') return T.mic.network;
  if (name === 'no-speech') return T.mic.silence;
  if (name === 'unsupported') return T.mic.unsupported;
  return T.mic.failed;
}

/**
 * @param {{onState:(s:'idle'|'recording'|'recorded', message:string)=>void}} o
 */
export function createRecorder(o) {
  /** @type {any} */
  let rec = null;
  /** @type {MediaStream|null} */
  let stream = null;
  let url = '', timer = 0;
  const stopTracks = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  const api = {
    get hasRecording() { return !!url; },
    get recording() { return !!(rec && rec.state === 'recording'); },
    async toggle() {
      if (api.recording) { rec.stop(); return; }
      if (!micSupport().record) { o.onState('idle', micMessage(window.isSecureContext ? 'unsupported' : 'SecurityError')); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { o.onState('idle', micMessage(e && e.name)); return; }
      const chunks = [];
      try { rec = new (/** @type {any} */(window).MediaRecorder)(stream); } catch (e) { stopTracks(); o.onState('idle', micMessage('unsupported')); return; }
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        clearTimeout(timer); stopTracks();
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/mp4' }));
        o.onState('recorded', T.mic.recorded);
      };
      rec.start();
      o.onState('recording', T.mic.recording);
      timer = window.setTimeout(() => { if (api.recording) rec.stop(); }, 5000);
    },
    playBack() { if (!url) return; const a = new Audio(url); const p = a.play(); if (p && p.catch) p.catch(() => {}); },
    dispose() { clearTimeout(timer); if (api.recording) { rec.onstop = null; rec.stop(); } stopTracks(); if (url) URL.revokeObjectURL(url); url = ''; }
  };
  return api;
}

const toHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[\s。、.,!?！？]/g, '');

/** True if any recognised alternative contains one of the targets (kana-insensitive). @param {string[]} alts @param {string[]} targets */
export const matchesSpeech = (alts, targets) => alts.some(a => targets.some(t => !!t && toHira(a).indexOf(toHira(t)) >= 0));

/**
 * Listen once and compare with the expected word.
 * @param {string[]} targets @param {(ok:boolean|null, message:string, heard?:string)=>void} done
 */
export function autoCheck(targets, done) {
  const R = Recognition();
  if (!R) { done(null, T.mic.noAuto); return; }
  let finished = false;
  try {
    const r = new R();
    r.lang = 'ja-JP'; r.maxAlternatives = 5; r.interimResults = false;
    r.onresult = e => { finished = true; const alts = [].slice.call(e.results[0]).map(a => a.transcript); done(matchesSpeech(alts, targets), '', alts[0] || ''); };
    r.onerror = e => { finished = true; done(null, micMessage(e.error)); };
    r.onend = () => { if (!finished) done(null, micMessage('no-speech')); };
    r.start();
  } catch (e) { done(null, micMessage(e && e.name)); }
}
