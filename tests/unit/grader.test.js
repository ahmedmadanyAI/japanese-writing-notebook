import { describe, it, expect } from 'vitest';
import { samplePath, resample, reference, compareStroke, gradeStroke, gradeCharacter, strokeModePercent, length, N } from '../../src/core/grader.js';
import { strokes, seeded } from './helpers.js';

const chars = Object.keys(strokes);
const raw = c => strokes[c].map(samplePath);
const wobble = (s, amp, rng) => { const ph = rng() * 6; return s.map((p, i) => [p[0] + amp * Math.sin(i / 3 + ph), p[1] + amp * Math.cos(i / 4 + ph)]); };
const transform = (s, k, dx, dy) => s.map(p => [(p[0] - 54.5) * k + 54.5 + dx, (p[1] - 54.5) * k + 54.5 + dy]);

describe('samplePath', () => {
  it('parses every stroke of all 222 characters inside the 109 box', () => {
    expect(chars.length).toBe(222);
    for (const c of chars) for (const d of strokes[c]) {
      const pts = samplePath(d);
      expect(pts.length, `${c} ${d}`).toBeGreaterThan(1);
      for (const [x, y] of pts) { expect(x).toBeGreaterThan(-2); expect(x).toBeLessThan(111); expect(y).toBeGreaterThan(-2); expect(y).toBeLessThan(111); expect(Number.isFinite(x + y)).toBe(true); }
    }
  });
  it('treats relative and absolute commands the same', () => {
    const a = samplePath('M10,10 L30,10 C40,10 50,20 50,30');
    const b = samplePath('m10,10 l20,0 c10,0 20,10 20,20');
    a.forEach((p, i) => { expect(b[i][0]).toBeCloseTo(p[0], 6); expect(b[i][1]).toBeCloseTo(p[1], 6); });
  });
  it('handles smooth curves, H/V and numbers without separators', () => {
    const pts = samplePath('M0,0c1.5-0.5,3,0,4,1s2,2,3,3h5v5');
    expect(pts.at(-1)).toEqual([12, 9]);
  });
});

describe('resample', () => {
  it('returns N evenly spaced points that keep the end points', () => {
    const r = resample([[0, 0], [10, 0], [10, 10]]);
    expect(r).toHaveLength(N);
    expect(r[0]).toEqual([0, 0]); expect(r[N - 1][0]).toBeCloseTo(10); expect(r[N - 1][1]).toBeCloseTo(10);
    expect(length(r)).toBeGreaterThan(19.5); // the corner is cut slightly
  });
  it('turns a tap (one point) into a dot', () => {
    expect(resample([[5, 6]])).toHaveLength(N);
  });
});

describe('gradeCharacter (from memory)', () => {
  const rng = seeded(7);
  it('gives 95%+ to a correct character, for all 222 characters', () => {
    for (const c of chars) expect(gradeCharacter(raw(c).map(s => wobble(s, 1.5, rng)), reference(strokes[c])).percent, c).toBeGreaterThanOrEqual(95);
  });
  it('passes untidy but correct handwriting at the default 70% pass mark', () => {
    for (const c of chars) expect(gradeCharacter(raw(c).map(s => wobble(s, 3, rng)), reference(strokes[c])).percent, c).toBeGreaterThanOrEqual(85);
    // Realistic untidiness: each stroke bent by up to 7 units plus a little tremor.
    const messy = s => { const a = rng() * 6, b = rng() * 6, n = s.length; return s.map((p, i) => { const t = i / Math.max(1, n - 1); return [p[0] + 7 * Math.sin(t * Math.PI * 1.5 + a) + (rng() - .5) * 2, p[1] + 7 * Math.sin(t * Math.PI * 1.3 + b) + (rng() - .5) * 2]; }); };
    for (const c of chars) expect(gradeCharacter(raw(c).map(messy), reference(strokes[c])).percent, c).toBeGreaterThanOrEqual(80);
  });
  it('does not punish writing that is small or off-centre', () => {
    for (const c of chars) expect(gradeCharacter(raw(c).map(s => transform(s, 0.6, 12, -10)), reference(strokes[c])).percent, c).toBeGreaterThanOrEqual(92);
  });
  it('fails characters written with every stroke backwards, and says why', () => {
    let tested = 0;
    for (const c of chars) {
      const r = raw(c);
      if (!r.every(s => length(s) > 25)) continue;
      tested++;
      const g = gradeCharacter(r.map(s => s.slice().reverse()), reference(strokes[c]));
      expect(g.percent, c).toBeLessThan(50);
      expect(g.issues.some(x => x.type === 'reversed'), c).toBe(true);
    }
    expect(tested).toBeGreaterThan(80);
  });
  it('reports a missing stroke and lowers the score', () => {
    for (const c of chars) {
      const r = raw(c); if (r.length < 2) continue;
      const g = gradeCharacter(r.slice(0, -1), reference(strokes[c]));
      expect(g.percent, c).toBeLessThanOrEqual(Math.ceil((r.length - 1) / r.length * 100));
      expect(g.issues[0], c).toEqual({ type: 'count', wrote: r.length - 1, expected: r.length });
    }
  });
  it('flags strokes written in the wrong order', () => {
    let tested = 0;
    for (const c of chars) {
      const r = raw(c); if (r.length < 2) continue;
      const ref = reference(strokes[c]);
      if (compareStroke(ref[0], ref[1]).score > 0.3) continue; // the two strokes look alike
      tested++;
      const g = gradeCharacter([r[1], r[0], ...r.slice(2)], ref);
      expect(g.issues.some(x => (x.type === 'order' || x.type === 'shape') && x.stroke <= 1), c).toBe(true);
      expect(g.percent, c).toBeLessThan(100 - 50 / r.length);
    }
    expect(tested).toBeGreaterThan(150);
  });
  it('gives a low score to a scribble', () => {
    const scribble = [[[10, 10], [100, 100]], [[100, 10], [10, 100]]];
    const scores = chars.map(c => gradeCharacter(scribble, reference(strokes[c])).percent).sort((a, b) => a - b);
    expect(scores.at(-1)).toBeLessThan(50); // never passes
    expect(scores[111]).toBeLessThan(10);   // usually near zero
  });
  it('returns 0 for an empty page', () => {
    expect(gradeCharacter([], reference(strokes['あ'])).percent).toBe(0);
  });
});

describe('gradeStroke (stroke by stroke)', () => {
  it('accepts every correct stroke of every character', () => {
    for (const c of chars) {
      const ref = reference(strokes[c]);
      raw(c).forEach((s, k) => expect(gradeStroke(s, ref, k).accepted, `${c} #${k + 1}`).toBe(true));
    }
  });
  it('rejects a reversed stroke and says it is reversed', () => {
    const ref = reference(strokes['一']);
    const g = gradeStroke(raw('一')[0].slice().reverse(), ref, 0);
    expect(g.accepted).toBe(false); expect(g.reversed).toBe(true);
  });
  it('spots a later stroke drawn too early', () => {
    const ref = reference(strokes['三']);
    const g = gradeStroke(raw('三')[2], ref, 0);
    expect(g.accepted).toBe(false); expect(g.laterStroke).toBe(2);
  });
});

describe('strokeModePercent', () => {
  it('averages stroke scores and takes 7 points per miss', () => {
    expect(strokeModePercent([1, 1, 1], 0, 3)).toBe(100);
    expect(strokeModePercent([1, 1, 1], 2, 3)).toBe(86);
    expect(strokeModePercent([1], 30, 3)).toBe(0);
    expect(strokeModePercent([], 0, 0)).toBe(0);
  });
});
