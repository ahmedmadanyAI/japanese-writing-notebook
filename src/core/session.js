// @ts-check
/**
 * Lessons, reviews and checkpoint tests as a list of steps, with scoring.
 * Pure logic: the screens render the current step and submit its result.
 *
 * A lesson goes through four phases for its characters:
 *   learn     watch the stroke order and trace it over the model
 *   write     write it again with no model; each stroke is checked as you go
 *   recall    hear it and write it from memory; the whole character is graded
 *   recognize see it and pick its sound (or hear it and pick it)
 * A character failed in recall comes back once more at the end of the recall phase.
 *
 * @typedef {import('./content.js').ContentIndex} ContentIndex
 * @typedef {'learn'|'write'|'recall'|'recognize'} StepType
 * @typedef {{type:StepType, c:string, retry?:boolean, mode?:'see'|'hear', options?:string[]}} Step
 * @typedef {{percent?:number, pass?:boolean, correct?:boolean}} StepResult
 */
import { answerLabel } from './content.js';

/** Weight of each phase in a lesson score. */
export const WEIGHTS = { recall: 0.6, write: 0.25, recognize: 0.15 };

/** @template T @param {T[]} a @param {() => number} rng @returns {T[]} */
export function shuffle(a, rng) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = b[i]; b[i] = b[j]; b[j] = t; }
  return b;
}

/**
 * Four answer choices (the answer plus three from the same script with different answers).
 * @param {string} c @param {ContentIndex} ix @param {() => number} rng
 */
export function optionsFor(c, ix, rng) {
  const it = ix.chars[c];
  const seen = {}; seen[answerLabel(it)] = true;
  const pool = shuffle(ix.charsOf(it.script), rng).filter(o => {
    const l = answerLabel(o);
    if (o.c === c || seen[l]) return false;
    seen[l] = true; return true;
  });
  return shuffle([c].concat(pool.slice(0, 3).map(o => o.c)), rng);
}

/** @param {string[]} chars @param {ContentIndex} ix @param {() => number} rng @returns {Step[]} */
function recognizeSteps(chars, ix, rng) {
  return shuffle(chars, rng).map((c, i) => ({ type: /** @type {StepType} */('recognize'), c, mode: i % 2 ? 'hear' : 'see', options: optionsFor(c, ix, rng) }));
}

/** @param {import('./content.js').Lesson} lesson @param {ContentIndex} ix @param {() => number} [rng] @returns {Step[]} */
export function lessonSteps(lesson, ix, rng) {
  const r = rng || Math.random, cs = lesson.chars;
  /** @type {Step[]} */
  const steps = [];
  cs.forEach(c => steps.push({ type: 'learn', c }));
  cs.forEach(c => steps.push({ type: 'write', c }));
  shuffle(cs, r).forEach(c => steps.push({ type: 'recall', c }));
  return steps.concat(recognizeSteps(cs, ix, r));
}

/** @param {string[]} chars @param {ContentIndex} ix @param {() => number} [rng] @returns {Step[]} */
export function reviewSteps(chars, ix, rng) {
  const r = rng || Math.random;
  /** @type {Step[]} */
  const steps = chars.map(c => ({ type: /** @type {StepType} */('recall'), c }));
  return steps.concat(recognizeSteps(chars.slice(0, Math.min(chars.length, 6)), ix, r));
}

/** @param {string} stageId @param {ContentIndex} ix @param {() => number} [rng] @param {number} [size] @returns {Step[]} */
export function checkpointSteps(stageId, ix, rng, size) {
  const r = rng || Math.random;
  return shuffle(ix.stageChars(stageId).map(c => c.c), r).slice(0, size || 15).map(c => ({ type: /** @type {StepType} */('recall'), c }));
}

export class Session {
  /**
   * @param {'lesson'|'review'|'checkpoint'} kind
   * @param {Step[]} steps
   * @param {{passMark:number, retryFailed?:boolean}} opts
   */
  constructor(kind, steps, opts) {
    this.kind = kind;
    this.steps = steps.slice();
    this.passMark = opts.passMark;
    this.retryFailed = opts.retryFailed !== false;
    this.index = 0;
    /** @type {{step:Step, result:StepResult}[]} */
    this.results = [];
  }
  get step() { return this.steps[this.index] || null; }
  get total() { return this.steps.length; }
  get done() { return this.index >= this.steps.length; }
  /** Phase of the current step, for progress display. */
  get phase() { return this.step ? this.step.type : 'result'; }

  /** @param {StepResult} result */
  submit(result) {
    const step = this.step;
    if (!step) return;
    this.results.push({ step, result });
    if (step.type === 'recall' && !step.retry && !result.pass && this.retryFailed) {
      // Bring a failed character back once, at the end of the recall phase.
      let at = this.index + 1;
      while (at < this.steps.length && this.steps[at].type === 'recall') at++;
      this.steps.splice(at, 0, { type: 'recall', c: step.c, retry: true });
    }
    this.index++;
  }

  summary() {
    const first = this.results.filter(x => !x.step.retry);
    const avg = type => {
      const xs = first.filter(x => x.step.type === type);
      if (!xs.length) return null;
      if (type === 'recognize') return Math.round(xs.filter(x => x.result.correct).length / xs.length * 100);
      return Math.round(xs.reduce((a, x) => a + (x.result.percent || 0), 0) / xs.length);
    };
    const parts = { recall: avg('recall'), write: avg('write'), recognize: avg('recognize') };
    let w = 0, t = 0;
    Object.keys(WEIGHTS).forEach(k => { if (parts[k] != null) { w += WEIGHTS[k]; t += WEIGHTS[k] * parts[k]; } });
    const percent = w ? Math.round(t / w) : 0;
    const perChar = {};
    first.filter(x => x.step.type === 'recall').forEach(x => { perChar[x.step.c] = x.result.percent || 0; });
    return { percent, pass: percent >= this.passMark, parts, perChar };
  }
}
