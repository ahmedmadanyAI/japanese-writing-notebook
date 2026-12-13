import { describe, it, expect } from 'vitest';
import { lessonStatus, nextLesson, starsFor, streak, checkpointOpen, isStageDone, dueChars, masteredCount } from '../../src/core/progress.js';
import { defaults } from '../../src/core/storage.js';
import { ix } from './helpers.js';

const done = (s, id) => { s.lessons[id] = { best: 90, stars: 2, completedAt: 1, attempts: 1 }; };

describe('learning path', () => {
  const index = ix();
  it('opens only the first hiragana lesson at the start', () => {
    const s = defaults();
    expect(lessonStatus(s, index, 'h1')).toBe('open');
    expect(lessonStatus(s, index, 'h2')).toBe('locked');
    expect(lessonStatus(s, index, 'k1')).toBe('locked');
    expect(lessonStatus(s, index, 'j1')).toBe('locked');
    expect(nextLesson(s, index).id).toBe('h1');
  });
  it('opens the next lesson after one is completed', () => {
    const s = defaults(); done(s, 'h1');
    expect(lessonStatus(s, index, 'h1')).toBe('done');
    expect(lessonStatus(s, index, 'h2')).toBe('open');
    expect(nextLesson(s, index).id).toBe('h2');
  });
  it('opens katakana and the hiragana checkpoint when all hiragana lessons are done', () => {
    const s = defaults();
    index.stages.hiragana.lessons.slice(0, -1).forEach(l => done(s, l.id));
    expect(checkpointOpen(s, index, 'hiragana')).toBe(false);
    expect(lessonStatus(s, index, 'k1')).toBe('locked');
    done(s, 'h12');
    expect(isStageDone(s, index, 'hiragana')).toBe(true);
    expect(checkpointOpen(s, index, 'hiragana')).toBe(true);
    expect(lessonStatus(s, index, 'k1')).toBe('open');
    expect(nextLesson(s, index).id).toBe('k1');
  });
  it('opens everything with "unlock all"', () => {
    const s = defaults(); s.settings.unlockAll = true;
    for (const l of index.order) expect(lessonStatus(s, index, l.id)).toBe('open');
    expect(checkpointOpen(s, index, 'kanji')).toBe(true);
  });
  it('has nothing next when every lesson is done', () => {
    const s = defaults(); index.order.forEach(l => done(s, l.id));
    expect(nextLesson(s, index)).toBe(null);
  });
  it('gives stars by score', () => {
    expect(starsFor(69, 70)).toBe(0); expect(starsFor(70, 70)).toBe(1);
    expect(starsFor(85, 70)).toBe(2); expect(starsFor(95, 70)).toBe(3);
    expect(starsFor(88, 90)).toBe(0); expect(starsFor(90, 90)).toBe(2);
  });
  it('counts a streak of days, not lost before today\'s practice', () => {
    const days = { '2026-05-01': 2, '2026-05-02': 1, '2026-05-03': 4 };
    expect(streak(days, new Date(2026, 4, 3, 12))).toBe(3);
    expect(streak(days, new Date(2026, 4, 4, 9))).toBe(3);
    expect(streak(days, new Date(2026, 4, 6, 9))).toBe(0);
    expect(streak({}, new Date())).toBe(0);
  });
  it('lists due and mastered characters', () => {
    const s = defaults();
    s.chars['あ'] = { box: 4, due: 0, n: 5, passes: 4, last: 90, best: 95 };
    s.chars['い'] = { box: 1, due: 9e15, n: 1, passes: 1, last: 90, best: 90 };
    expect(dueChars(s, 1000)).toEqual(['あ']);
    expect(masteredCount(s, ['あ', 'い', 'う'])).toBe(1);
  });
});
