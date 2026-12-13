import { describe, it, expect } from 'vitest';
import { Session, lessonSteps, reviewSteps, checkpointSteps, optionsFor } from '../../src/core/session.js';
import { answerLabel } from '../../src/core/content.js';
import { ix, seeded } from './helpers.js';

describe('lesson sessions', () => {
  const index = ix();
  it('builds learn, write, recall and recognize steps for every character', () => {
    const l = index.lessons.h2, steps = lessonSteps(l, index, seeded());
    const types = steps.map(s => s.type);
    expect(types).toEqual([...Array(5).fill('learn'), ...Array(5).fill('write'), ...Array(5).fill('recall'), ...Array(5).fill('recognize')]);
    for (const t of ['learn', 'write', 'recall', 'recognize']) expect(steps.filter(s => s.type === t).map(s => s.c).sort()).toEqual([...l.chars].sort());
  });
  it('offers four different answers including the right one, for every character', () => {
    const rng = seeded(5);
    for (const c of Object.keys(index.chars)) {
      const o = optionsFor(c, index, rng);
      expect(o).toHaveLength(4); expect(o).toContain(c);
      expect(new Set(o.map(x => answerLabel(index.chars[x]))).size, c).toBe(4);
      expect(o.every(x => index.chars[x].script === index.chars[c].script)).toBe(true);
    }
  });
  it('brings a failed character back once at the end of the recall phase', () => {
    const s = new Session('lesson', lessonSteps(index.lessons.h1, index, seeded()), { passMark: 70 });
    while (s.step.type !== 'recall') s.submit({ percent: 100 });
    const failed = s.step.c;
    s.submit({ percent: 30, pass: false });
    const recalls = s.steps.filter(x => x.type === 'recall');
    expect(recalls).toHaveLength(6);
    expect(recalls.at(-1)).toEqual({ type: 'recall', c: failed, retry: true });
    const firstRecognize = s.steps.findIndex(x => x.type === 'recognize');
    expect(s.steps[firstRecognize - 1].retry).toBe(true);
    while (!s.done) s.submit(s.step.type === 'recognize' ? { correct: true } : { percent: 90, pass: true });
    expect(s.steps.filter(x => x.retry)).toHaveLength(1); // a retry is never retried again
  });
  it('scores a lesson from recall 60%, write 25%, recognize 15%; retries do not count', () => {
    const s = new Session('lesson', lessonSteps(index.lessons.h1, index, seeded()), { passMark: 70 });
    while (!s.done) {
      const t = s.step.type;
      s.submit(t === 'recall' ? (s.step.retry ? { percent: 100, pass: true } : { percent: 60, pass: false }) : t === 'recognize' ? { correct: true } : { percent: 100 });
    }
    const sum = s.summary();
    expect(sum.parts).toEqual({ recall: 60, write: 100, recognize: 100 });
    expect(sum.percent).toBe(Math.round(0.6 * 60 + 0.25 * 100 + 0.15 * 100));
    expect(sum.pass).toBe(true);
    expect(Object.keys(sum.perChar)).toHaveLength(5);
  });
  it('builds reviews and checkpoints from recall steps', () => {
    const r = reviewSteps(['あ', 'い', 'う'], index, seeded());
    expect(r.filter(x => x.type === 'recall')).toHaveLength(3);
    const c = checkpointSteps('kanji', index, seeded(), 15);
    expect(c).toHaveLength(15); expect(new Set(c.map(x => x.c)).size).toBe(15);
    expect(c.every(x => index.chars[x.c].script === 'kanji')).toBe(true);
    const s = new Session('checkpoint', c, { passMark: 80 });
    c.forEach(() => s.submit({ percent: 79, pass: false }));
    while (!s.done) s.submit({ percent: 100, pass: true });
    expect(s.summary()).toMatchObject({ percent: 79, pass: false });
  });
});
