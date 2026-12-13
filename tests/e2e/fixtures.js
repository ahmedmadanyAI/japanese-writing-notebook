// Saved-progress states for tests that start part-way through the course.
const DAY = 864e5;
const base = () => ({ version: 2, createdAt: Date.now() - 30 * DAY, settings: {}, chars: {}, lessons: {}, checkpoints: {}, days: {} });
const lessonDone = { best: 90, stars: 2, completedAt: Date.now() - DAY, attempts: 1 };

/** Lesson h1 done; あ and い due for review now, う not due until next week. */
export function withDueReview() {
  const s = base();
  s.lessons.h1 = lessonDone;
  s.chars['あ'] = { box: 1, due: Date.now() - 1000, n: 1, passes: 1, last: 80, best: 80 };
  s.chars['い'] = { box: 2, due: Date.now() - 1000, n: 2, passes: 2, last: 85, best: 85 };
  s.chars['う'] = { box: 3, due: Date.now() + 7 * DAY, n: 3, passes: 3, last: 90, best: 90 };
  return s;
}

/** Every hiragana lesson finished, checkpoint not taken. */
export function hiraganaDone() {
  const s = base();
  ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8', 'h9', 'h10', 'h11', 'h12'].forEach(id => { s.lessons[id] = lessonDone; });
  return s;
}
