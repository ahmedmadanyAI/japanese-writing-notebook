// @ts-check
/**
 * Read-only access to data/content.json: characters, examples and the lesson plan.
 *
 * @typedef {{word:string, reading:string, meaning:string, say?:string}} Example
 * @typedef {{c:string, romaji?:string, on?:string, kun?:string, meaning?:string, say?:string, example?:Example}} RawChar
 * @typedef {RawChar & {script:string}} Char
 * @typedef {{id:string, title:string, chars:string[], stage?:string, index?:number}} Lesson
 * @typedef {{id:string, script:string, title:string, summary:string, lessons:Lesson[]}} Stage
 * @typedef {{name:string, title:string, chars:RawChar[]}} Script
 * @typedef {{version:number, scripts:Object<string, Script>, stages:Stage[]}} Content
 */

/**
 * @param {Content} content
 */
export function indexContent(content) {
  /** @type {Object<string, Char>} */
  const chars = {};
  Object.keys(content.scripts).forEach(s => {
    content.scripts[s].chars.forEach(c => { chars[c.c] = Object.assign({ script: s }, c); });
  });
  /** @type {Object<string, Lesson>} */
  const lessons = {};
  /** @type {Object<string, Stage>} */
  const stages = {};
  /** @type {Lesson[]} */
  const order = [];
  content.stages.forEach(st => {
    stages[st.id] = st;
    st.lessons.forEach((l, i) => { l.stage = st.id; l.index = i; lessons[l.id] = l; order.push(l); });
  });
  return {
    content,
    chars,
    lessons,
    stages,
    /** Lessons in learning order. */
    order,
    scripts: content.scripts,
    /** @param {string} script */
    charsOf: script => content.scripts[script].chars.map(c => chars[c.c]),
    /** @param {string} stageId */
    stageChars: stageId => stages[stageId].lessons.reduce((a, l) => a.concat(l.chars.map(c => chars[c])), /** @type {Char[]} */([]))
  };
}

/** @typedef {ReturnType<typeof indexContent>} ContentIndex */

/** Audio clip key for a character's own sound. @param {RawChar} it */
export const audioKey = it => it.say || it.c;
/** Audio clip key for the example word, or null. @param {RawChar} it */
export const exampleAudioKey = it => (it.example ? (it.example.say || it.example.word) : null);
/** Short answer label: romaji for kana, meaning for kanji. @param {RawChar} it */
export const answerLabel = it => it.meaning || it.romaji || '';
/** @param {RawChar} it */
export const isKanji = it => !!it.meaning;

const VOWEL = { a: 'ah', i: 'ee', u: 'oo', e: 'eh', o: 'oh' };
/** English approximation of a romaji syllable, e.g. "ka" -> "kah". @param {string} r */
export function soundsLike(r) {
  if (r === 'n') return 'n (a soft hum)';
  if (r === 'wo') return 'oh';
  if (r.length === 1) return VOWEL[r] || r;
  return r.slice(0, -1) + (VOWEL[r.slice(-1)] || r.slice(-1));
}

const TIPS = {
  u: 'Short and relaxed — don\'t round your lips like in "boot".',
  shi: 'Say "shee", not "see".',
  chi: 'Say "chee", like the start of "cheese".',
  tsu: 'A quick "ts" + "oo", like the end of "cats" followed by "oo".',
  fu: 'Between "f" and "h": blow air through relaxed lips; your teeth don\'t touch your lip.',
  ha: 'Read "wa" when it is the topic particle: わたしは (watashi wa).',
  he: 'Read "e" when it is the direction particle.',
  wo: 'Read "o". It is only used as the object particle.',
  n: 'The only sound that stands alone without a vowel: a soft nasal "n".'
};
/** Pronunciation tip for a kana, or ''. @param {RawChar} it */
export function tipFor(it) {
  const r = it.romaji;
  if (!r) return '';
  if ('ぢづヂヅ'.indexOf(it.c) >= 0) return 'Rare. Sounds exactly like じ / ず (ジ / ズ).';
  if (TIPS[r]) return TIPS[r];
  if (r[0] === 'r') return 'A light tap of the tongue — somewhere between English r, l and d.';
  if (r[0] === 'g') return 'Always a hard "g", as in "go".';
  return '';
}
