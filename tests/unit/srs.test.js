import { describe, it, expect } from 'vitest';
import { record, isDue, pickForReview, fresh, DAY, GAPS } from '../../src/core/srs.js';
import { seeded } from './helpers.js';

describe('spaced review', () => {
  const now = Date.UTC(2026, 0, 10);
  it('moves up a box and waits longer after each pass', () => {
    let s;
    for (let i = 1; i <= 7; i++) { s = record(s, { pass: true, percent: 90 }, now); expect(s.box).toBe(Math.min(6, i)); }
    expect(s.due).toBe(now + GAPS[6] * DAY);
    expect(s.n).toBe(7); expect(s.passes).toBe(7);
  });
  it('drops two boxes and is due again now after a fail', () => {
    let s = { ...fresh(), box: 5, n: 5, passes: 5 };
    s = record(s, { pass: false, percent: 40 }, now);
    expect(s.box).toBe(3); expect(s.due).toBe(now + GAPS[3] * DAY);
    s = record({ ...fresh(), box: 1, n: 1 }, { pass: false, percent: 10 }, now);
    expect(s.box).toBe(0); expect(isDue(s, now)).toBe(true);
  });
  it('keeps the best and last scores', () => {
    let s = record(undefined, { pass: true, percent: 92 }, now);
    s = record(s, { pass: false, percent: 50 }, now);
    expect(s.best).toBe(92); expect(s.last).toBe(50);
  });
  it('never treats an unstudied character as due', () => {
    expect(isDue(undefined, now)).toBe(false);
    expect(isDue(fresh(), now)).toBe(false);
  });
  it('picks due characters first, weakest first, and only studied ones', () => {
    const states = {
      a: { ...fresh(), n: 3, box: 3, due: now - 1 },
      b: { ...fresh(), n: 2, box: 0, due: now - 1 },
      c: { ...fresh(), n: 4, box: 5, due: now + 5 * DAY },
      d: fresh()
    };
    expect(pickForReview(['a', 'b', 'c', 'd'], states, 10, now, seeded())).toEqual(['b', 'a']);
    expect(pickForReview(['a', 'b', 'c', 'd'], states, 10, now, seeded(), { includeNotDue: true })).toEqual(['b', 'a', 'c']);
    expect(pickForReview(['a', 'b', 'c'], states, 1, now, seeded())).toEqual(['b']);
  });
});
