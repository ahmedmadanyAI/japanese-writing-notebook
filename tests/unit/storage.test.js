import { describe, it, expect } from 'vitest';
import { createStore, migrate, defaults, dayKey, KEY, VERSION } from '../../src/core/storage.js';
import { memoryStorage } from './helpers.js';

describe('storage', () => {
  it('starts with defaults when nothing is saved', () => {
    const st = createStore(memoryStorage());
    expect(st.state.version).toBe(VERSION);
    expect(st.state.settings.passMark).toBe(70);
    expect(st.state.chars).toEqual({});
  });
  it('saves and loads back the same state', () => {
    const mem = memoryStorage();
    const a = createStore(mem);
    a.state.chars['あ'] = { box: 2, due: 5, n: 3, passes: 2, last: 80, best: 90 };
    a.state.lessons.h1 = { best: 88, stars: 2, completedAt: 1, attempts: 1 };
    a.state.settings.passMark = 80;
    expect(a.save()).toBe(true);
    const b = createStore(mem);
    expect(b.state.chars['あ']).toEqual(a.state.chars['あ']);
    expect(b.state.lessons.h1.stars).toBe(2);
    expect(b.state.settings.passMark).toBe(80);
  });
  it('carries over progress from the first version of the app', () => {
    const mem = memoryStorage({
      'kaki-prog': JSON.stringify({ 'か': { b: 3, n: 4, best: 95, last: 80, due: 123 } }),
      'kaki-set': JSON.stringify({ pass: 80, pen: true, slow: true, nums: false }),
      'kaki-day': JSON.stringify({ '2026-12-9': 5 })
    });
    const s = createStore(mem).state;
    expect(s.chars['か']).toMatchObject({ box: 3, n: 4, best: 95, last: 80, due: 123 });
    expect(s.settings).toMatchObject({ passMark: 80, penOnly: true, slowAudio: true, strokeNumbers: false });
    expect(s.days).toEqual({ '2026-12-09': 5 });
  });
  it('survives junk in storage', () => {
    for (const junk of ['{', 'null', '[]', '"x"', JSON.stringify({ version: 2, chars: { a: 'bad' }, settings: { passMark: 5000 } })]) {
      const s = createStore(memoryStorage({ [KEY]: junk })).state;
      expect(s.settings.passMark).toBe(70);
      expect(typeof s.chars).toBe('object');
    }
  });
  it('keeps working when the browser blocks storage', () => {
    const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
    const st = createStore(blocked);
    expect(st.save()).toBe(false);
    expect(st.canSave).toBe(false);
    expect(createStore(null).save()).toBe(false);
  });
  it('exports a backup and imports it on another device', () => {
    const a = createStore(memoryStorage());
    a.state.chars['ア'] = { box: 4, due: 1, n: 6, passes: 5, last: 99, best: 100 };
    const text = a.exportJSON();
    const b = createStore(memoryStorage());
    expect(b.importJSON(text)).toBe(true);
    expect(b.state.chars['ア'].box).toBe(4);
    expect(b.importJSON('not json')).toBe(false);
    expect(b.importJSON(JSON.stringify({ hello: 1 }))).toBe(false);
    expect(b.state.chars['ア'].box).toBe(4);
  });
  it('counts practice per local day', () => {
    const st = createStore(memoryStorage());
    const t = new Date(2026, 2, 4, 23, 30).getTime();
    st.countToday(t); st.countToday(t);
    expect(st.state.days['2026-03-04']).toBe(2);
    expect(dayKey(new Date(2026, 0, 1))).toBe('2026-01-01');
  });
  it('resets progress but keeps settings', () => {
    const st = createStore(memoryStorage());
    st.state.settings.passMark = 90; st.state.chars.x = defaults().chars.x || { box: 1, due: 0, n: 1, passes: 1, last: 1, best: 1 };
    st.resetProgress();
    expect(st.state.chars).toEqual({}); expect(st.state.settings.passMark).toBe(90);
    expect(migrate(null).version).toBe(VERSION);
  });
});
