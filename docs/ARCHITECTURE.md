# Architecture

A static site with no build step and no framework. Everything runs in the browser; nothing is sent to a server.

```
index.html            page shell: loading screen, old-browser and load-failure messages
manifest.webmanifest  install to home screen
sw.js                 service worker: precaches every file for offline use (list written by tools/build-sw.mjs)
styles/app.css        all styles (light + dark), self-hosted fonts
data/content.json     WHAT is taught: characters, readings, examples, stages and lessons
data/strokes.json     stroke paths per character (KanjiVG, 109×109 box)
data/audio.json       MP3 clips (base64) keyed by the text spoken
src/
  main.js             start-up, hash router, navigation, service-worker registration
  app.js              the context every screen gets: content index, saved state, audio, helpers
  data.js             loads the JSON (or uses window.__KAKI_DATA__ in the single-file build)
  strings.js          every sentence shown in the interface (translation goes here)
  core/               pure logic, no DOM — fully unit tested
    grader.js         compares written strokes with the model: per stroke and whole character
    session.js        lesson / review / checkpoint steps and scoring
    progress.js       unlock rules, stars, next lesson, streaks
    srs.js            spaced-repetition boxes (Leitner): 0,1,2,4,8,16,32 days
    storage.js        versioned saved state, migration from v1, backup import/export
    content.js        indexes content.json; helpers for audio keys and labels
  ui/                 reusable browser pieces
    pad.js            the writing square (Pointer Events + touch/mouse fallback, palm rejection)
    strokeOrder.js    animated stroke-order model
    audio.js          one shared <audio> element, unlocked on first tap (needed on iOS/Android)
    mic.js            record & compare, speech-recognition auto-check
    dom.js, icons.js, widgets.js
  screens/            one file per screen; each returns a cleanup function
    home.js session.js practice.js chart.js progress.js settings.js
```

## Routes

`#home`, `#lesson-<id>`, `#checkpoint-<stageId>`, `#review`, `#review-weakest`, `#practice`,
`#practice-<hex code point>`, `#chart-<script>`, `#progress`, `#settings`, `#help`.

## Grading

Each written stroke is smoothed, resampled to 24 points and compared with the model stroke by mean point
distance (in the 109-unit box): ≤5 units scores 100%, ≥27 scores 0. A stroke written backwards matches the
reversed model and is flagged. In *Write* mode each stroke must reach 45% to be accepted, and the score is the
mean stroke score minus 7 points per rejected attempt. In *Recall* mode the whole character is graded: strokes
are paired in order (with a check for strokes written in the wrong order), missing or extra strokes cost
points, and the better of the raw and the size/position-normalised writing is used, so a small or off-centre
but well-formed character still passes. The unit tests check that all 222 characters score ≥95% when written
exactly, ≥80% with realistic hand wobble, and that scribbles score under 50%.

## Saved state

One JSON record in `localStorage` under `kaki:v2`:
`{version, createdAt, settings, chars: {c: {box, due, n, passes, last, best}}, lessons: {id: {best, stars, completedAt, attempts}}, checkpoints, days}`.
To change its shape, bump `VERSION` in `storage.js` and add a migration step; the old v1 keys are already migrated.

## Compatibility rules

- App JavaScript is ES2019 (ESLint enforces it): no `?.`, `??`, class fields, top-level await.
- CSS avoids flexbox `gap`, `:has()`, `aspect-ratio`, `inset`, `clamp()`, `light-dark()` (a unit test checks).
- Sound: all clips play through one `<audio>` element that is unlocked by the first tap.
- Microphone needs https and a top-level page (not inside a preview frame); the app explains when it is blocked.

## Release checklist

1. `npm run build:sw` (the unit tests fail if forgotten), `npm run build:single`.
2. `npm test`.
3. Update `CHANGELOG.md` and `VERSION` in `src/screens/settings.js` / `package.json`.
4. Push to `main`; GitHub Pages serves the repository root.
