# Japanese Writing Notebook

Learn to **write** Japanese with a pen or finger: hiragana, katakana and the 80 first-grade kanji.
The app says a character, the learner writes it, and the app grades the writing with a match score
against a pass mark — stroke shape, position, order and direction.

**Open the app:** https://ahmedmadanyai.github.io/japanese-writing-notebook/

## What it does

- **A learning path in stages.** Hiragana (12 lessons) → Katakana (12) → Kanji grade 1 (10).
  Each lesson has 5–8 characters; the next lesson opens when the previous one is passed, and each
  stage ends with a checkpoint test.
- **Four steps in every lesson.**
  1. *Learn* — animated stroke order, then trace over the model (each stroke checked).
  2. *Write* — no model; each stroke is checked as it is written.
  3. *Recall* — hear the sound, write it from memory, get a match score. Missed characters come back once.
  4. *Recognize* — pick the right sound, meaning or character.
  The lesson score (recall 60%, writing 25%, recognition 15%) earns 1–3 stars.
- **Daily review** (spaced repetition): characters return after 1, 2, 4, 8, 16 and 32 days; mistakes come back sooner.
- **Practice** any character in three modes, **chart** of everything with mastery colours, **progress** with a 4-week calendar and weakest characters.
- **Sound**: native-style Japanese audio for every character and example word, built in (no internet, no speech engine needed).
  **Pronunciation**: record yourself and compare; automatic check where the browser supports speech recognition.
- **Made for tablets with a stylus**: palm rejection while a pen is in use, optional *Pen only* mode, pressure-sensitive ink.
- **Works offline** after the first visit and can be installed to the home screen. Progress is saved on the device, with backup/restore.

## Devices

Tested automatically on every change in Chromium (Android phone, Android tablet, desktop), WebKit (iPad, iPhone)
and Firefox. Supported: iOS/iPadOS 13+, Android Chrome 80+, desktop Chrome/Edge/Safari/Firefox (current).

## Run it locally

```bash
npm install
npm start            # http://localhost:4173  (add ?nosw to the URL while editing, to skip the offline cache)
```

No build step: the site is plain HTML, CSS and JavaScript modules, served as-is by GitHub Pages.

## Tests

```bash
npm run lint         # ESLint (app code held to ES2019 so older tablets work)
npm run typecheck    # TypeScript checks the JSDoc types
npm run test:unit    # Vitest: grader, spaced review, storage/migration, unlock rules, sessions, data, compatibility
npm run build:single && npm run test:e2e   # Playwright on 6 device profiles
npm test             # all of the above
```

First run of the end-to-end tests: `npx playwright install --with-deps chromium webkit firefox`.

## Builds

| Command | What it makes |
| --- | --- |
| `npm run build:sw` | Updates the offline file list and version in `sw.js` (run after changing any app file; a unit test checks it). |
| `npm run build:single` | `dist/japanese-writing-notebook.html`: the whole app in one file that works from disk, with no internet. |
| `npm run build:audio` | Regenerates `data/audio.json` with VOICEVOX (setup steps at the top of `tools/build_audio.py`). |
| `python3 tools/build_strokes.py` | Regenerates `data/strokes.json` from a KanjiVG release. |

## Adding content

Everything the app teaches is in [`data/content.json`](data/content.json). To add a lesson, add its characters to a
script and a lesson to a stage, then run `python3 tools/build_strokes.py`, `npm run build:audio` and `npm run build:sw`.
The unit tests check that every character has strokes, sound and a valid lesson. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits and licences

- Code: MIT (see [LICENSE](LICENSE)).
- Stroke data: [KanjiVG](https://kanjivg.tagaini.net) © Ulrich Apel, CC BY-SA 3.0 (`data/strokes.json` is a derived work under the same licence).
- Voice: **VOICEVOX:冥鳴ひまり** — generated with [VOICEVOX](https://voicevox.hiroshiba.jp/); free for commercial and non-commercial use with this credit ([voice terms](https://meimeihimari.wixsite.com/himari/terms-of-use)).
- Fonts: Klee One (Fontworks) and Nunito, SIL Open Font License 1.1.
