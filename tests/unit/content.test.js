import { describe, it, expect } from 'vitest';
import { audioKey, exampleAudioKey, soundsLike, tipFor } from '../../src/core/content.js';
import { ix, strokes, audio, content } from './helpers.js';

describe('content data', () => {
  const index = ix();
  const all = Object.values(index.chars);
  it('has 71 hiragana, 71 katakana and 80 kanji', () => {
    expect(index.charsOf('hiragana')).toHaveLength(71);
    expect(index.charsOf('katakana')).toHaveLength(71);
    expect(index.charsOf('kanji')).toHaveLength(80);
  });
  it('has stroke data for every character', () => {
    for (const c of all) expect(strokes[c.c]?.length, c.c).toBeGreaterThan(0);
  });
  it('has a recorded sound for every character and example word', () => {
    for (const c of all) {
      expect(audio[audioKey(c)], c.c).toBeTruthy();
      if (c.example) expect(audio[exampleAudioKey(c)], c.c + ' example').toBeTruthy();
    }
  });
  it('speaks kana readings, never kanji, so the voice cannot misread them', () => {
    for (const c of all.filter(x => x.script === 'kanji')) {
      expect(audioKey(c), c.c).toMatch(/^[぀-ヿ]+$/);
      expect(exampleAudioKey(c), c.c).toMatch(/^[぀-ヿ]+$/);
    }
  });
  it('puts every character in exactly one lesson', () => {
    const seen = {};
    for (const l of index.order) for (const c of l.chars) { expect(index.chars[c], c).toBeTruthy(); seen[c] = (seen[c] || 0) + 1; }
    for (const c of all) expect(seen[c.c], c.c).toBe(1);
  });
  it('keeps each stage to its own script and lesson ids unique', () => {
    const ids = index.order.map(l => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const st of content().stages) for (const l of st.lessons) for (const c of l.chars) expect(index.chars[c].script).toBe(st.script);
    for (const l of index.order) expect(l.chars.length, l.id).toBeLessThanOrEqual(10);
  });
  it('gives kana a romaji reading and kanji a meaning and example', () => {
    for (const c of all) {
      if (c.script === 'kanji') { expect(c.meaning).toBeTruthy(); expect(c.example?.meaning).toBeTruthy(); }
      else expect(c.romaji).toMatch(/^[a-z]+$/);
    }
  });
  it('describes sounds in English', () => {
    expect(soundsLike('ka')).toBe('kah'); expect(soundsLike('shi')).toBe('shee');
    expect(soundsLike('n')).toMatch(/hum/); expect(soundsLike('a')).toBe('ah');
    expect(tipFor(index.chars['つ'])).toMatch(/ts/); expect(tipFor(index.chars['ら'])).toMatch(/tap/);
    expect(tipFor(index.chars['山'])).toBe('');
  });
});
