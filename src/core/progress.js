// @ts-check
/**
 * Learning-path rules: which lessons are open, stars, streaks, what to do next.
 *
 * Rules:
 *  - The first lesson of the first stage is always open.
 *  - A lesson opens when the lesson before it in the same stage is completed.
 *  - A stage's first lesson opens when every lesson of the previous stage is completed.
 *  - A stage's checkpoint test opens when every lesson in the stage is completed.
 *  - Settings → "Unlock all lessons" opens everything (for teachers and parents).
 *
 * @typedef {import('./storage.js').State} State
 * @typedef {import('./content.js').ContentIndex} ContentIndex
 */
import { isDue, MASTERED } from './srs.js';
import { dayKey } from './storage.js';

/** @param {number} percent @param {number} passMark */
export function starsFor(percent, passMark) {
  if (percent >= 95) return 3;
  if (percent >= Math.max(85, passMark)) return 2;
  if (percent >= passMark) return 1;
  return 0;
}

/** @param {State} st @param {string} lessonId */
export const isLessonDone = (st, lessonId) => !!(st.lessons[lessonId] && st.lessons[lessonId].stars > 0);

/** @param {State} st @param {ContentIndex} ix @param {string} stageId */
export const isStageDone = (st, ix, stageId) => ix.stages[stageId].lessons.every(l => isLessonDone(st, l.id));

/**
 * @param {State} st @param {ContentIndex} ix @param {string} lessonId
 * @returns {'locked'|'open'|'done'}
 */
export function lessonStatus(st, ix, lessonId) {
  if (isLessonDone(st, lessonId)) return 'done';
  if (st.settings.unlockAll) return 'open';
  const l = ix.lessons[lessonId];
  const stages = ix.content.stages;
  const si = stages.findIndex(s => s.id === l.stage);
  if (l.index > 0) return isLessonDone(st, stages[si].lessons[l.index - 1].id) ? 'open' : 'locked';
  if (si === 0) return 'open';
  return isStageDone(st, ix, stages[si - 1].id) ? 'open' : 'locked';
}

/** @param {State} st @param {ContentIndex} ix @param {string} stageId */
export const checkpointOpen = (st, ix, stageId) => st.settings.unlockAll || isStageDone(st, ix, stageId);

/** The lesson to continue with: the first open, unfinished one. @param {State} st @param {ContentIndex} ix */
export function nextLesson(st, ix) {
  for (let i = 0; i < ix.order.length; i++) {
    if (lessonStatus(st, ix, ix.order[i].id) === 'open') return ix.order[i];
  }
  return null;
}

/** Characters the learner has written at least once. @param {State} st */
export const studiedChars = st => Object.keys(st.chars).filter(c => st.chars[c].n > 0);

/** @param {State} st @param {number} now */
export const dueChars = (st, now) => studiedChars(st).filter(c => isDue(st.chars[c], now));

/** @param {State} st @param {string[]} chars */
export const masteredCount = (st, chars) => chars.filter(c => st.chars[c] && st.chars[c].box >= MASTERED).length;

/**
 * Days in a row with practice, ending today (or yesterday, so the streak is not lost
 * before today's practice).
 * @param {Object<string, number>} days @param {Date} [today]
 */
export function streak(days, today) {
  const d = new Date((today || new Date()).getTime());
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
