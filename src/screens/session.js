// @ts-check
/**
 * Runs a lesson, a review or a checkpoint test: one step at a time, then a result.
 * The step logic and scoring live in core/session.js; this file only draws them.
 */
import { Session, lessonSteps, reviewSteps, checkpointSteps } from '../core/session.js';
import { lessonStatus, checkpointOpen, starsFor, studiedChars, dueChars } from '../core/progress.js';
import { pickForReview } from '../core/srs.js';
import { audioKey, answerLabel, isKanji } from '../core/content.js';
import { T } from '../strings.js';
import { h, jp, clear, confirmDialog } from '../ui/dom.js';
import { createPad } from '../ui/pad.js';
import { strokeOrder } from '../ui/strokeOrder.js';
import { btn, stars, charCard, resultBox } from '../ui/widgets.js';

const HINT_CAP = 60;

/**
 * @param {import('../app.js').App} app @param {HTMLElement} view
 * @param {{kind:'lesson'|'review'|'checkpoint', id?:string, weakest?:boolean}} p
 * @returns {() => void} cleanup
 */
export function sessionScreen(app, view, p) {
  const ix = app.ix, st = app.state;
  /** @type {Array<() => void>} */
  let stepCleanup = [];
  const cleanStep = () => { stepCleanup.forEach(f => { try { f(); } catch (e) { /* ignore */ } }); stepCleanup = []; app.audio.stop(); };

  // ---- build the steps ----
  let title, steps;
  const lesson = p.kind === 'lesson' ? ix.lessons[p.id || ''] : null;
  const stage = p.kind === 'checkpoint' ? ix.stages[p.id || ''] : null;
  if (p.kind === 'lesson') {
    if (!lesson) return notFound(app, view);
    if (lessonStatus(st, ix, lesson.id) === 'locked') return message(app, view, T.session.locked, T.session.lockedHelp);
    title = ix.stages[lesson.stage].title + ' · ' + lesson.title;
    steps = lessonSteps(lesson, ix);
  } else if (p.kind === 'checkpoint') {
    if (!stage) return notFound(app, view);
    if (!checkpointOpen(st, ix, stage.id)) return message(app, view, T.session.locked, T.session.lockedHelp);
    title = T.session.checkpoint + ' · ' + stage.title;
    steps = checkpointSteps(stage.id, ix);
  } else {
    const studied = studiedChars(st).filter(c => ix.chars[c]);
    if (!studied.length) return message(app, view, T.session.nothingDue, T.session.nothingStudied);
    const now = Date.now();
    const picked = pickForReview(studied, st.chars, 12, now, Math.random, { includeNotDue: !!p.weakest });
    if (!picked.length) {
      return message(app, view, T.session.nothingDue, T.session.nothingDueHelp,
        btn('review', T.session.practiseWeakest, { class: 'btn pri', 'data-testid': 'weakest', onclick: () => app.go('review-weakest') }));
    }
    title = T.session.review;
    steps = reviewSteps(picked, ix);
  }

  const session = new Session(p.kind, steps, { passMark: st.settings.passMark, retryFailed: p.kind === 'lesson' });

  // ---- frame ----
  const bar = h('i');
  const counter = h('span', { class: 'muted small', 'data-testid': 'counter' });
  const phase = h('span', { class: 'phase', 'data-testid': 'phase' });
  const body = h('div', { class: 'step', 'data-testid': 'step' });
  const closeBtn = btn('close', '', { class: 'btn icon', 'aria-label': T.buttons.close, 'data-testid': 'leave', onclick: () => leave() });
  const top = h('div', { class: 'session-top' }, closeBtn,
    h('div', { class: 'grow' }, h('div', { class: 'session-title' }, title), h('div', { class: 'progress', role: 'progressbar', 'aria-label': 'Progress' }, bar)),
    h('div', { class: 'right' }, phase, counter));
  clear(view).appendChild(h('section', { class: 'session', 'data-kind': p.kind }, top, body));
  document.body.classList.add('focus');

  let finished = false;
  async function leave() {
    if (!finished && session.index > 0) {
      const ok = await confirmDialog({ title: T.leaveTitle, body: T.leaveBody, ok: T.buttons.close, cancel: T.buttons.continue, danger: true });
      if (!ok) return;
    }
    app.go('home');
  }

  /** @type {(() => void)|null} */
  let onEnter = null;
  const key = e => {
    if (e.key === 'Enter' && onEnter && !(e.target && /** @type {any} */(e.target).tagName === 'BUTTON')) { e.preventDefault(); onEnter(); }
  };
  document.addEventListener('keydown', key);

  function frame() {
    const n = session.total, i = Math.min(session.index + 1, n);
    bar.style.width = (session.index / n * 100) + '%';
    counter.textContent = session.done ? '' : T.session.of(i, n);
    phase.textContent = T.phases[session.phase];
    phase.setAttribute('data-phase', session.phase);
  }

  /** @param {HTMLElement} next */
  function show(next) { clear(body).appendChild(next); const f = next.querySelector('[data-autofocus]'); if (f) /** @type {any} */(f).focus(); }

  function render() {
    cleanStep(); onEnter = null; frame();
    if (session.done) { finish(); return; }
    const step = session.step;
    const it = ix.chars[step.c];
    body.setAttribute('data-type', step.type);
    body.setAttribute('data-char', step.c);
    if (step.type === 'learn') learnStep(it);
    else if (step.type === 'write') writeStep(it);
    else if (step.type === 'recall') recallStep(it, !!step.retry);
    else recognizeStep(it, step.mode || 'see', step.options || [step.c]);
  }
  /** @param {any} result */
  function submit(result) { session.submit(result); render(); }

  /** Next button that stays disabled until enabled. */
  function nextButton() {
    const b = btn('next', T.buttons.next, { class: 'btn pri big', 'data-testid': 'next', disabled: true });
    return b;
  }
  /** @param {HTMLButtonElement} b @param {() => void} go */
  function enableNext(b, go) { b.disabled = false; b.onclick = go; onEnter = go; b.focus(); }

  /** A writing square with tool buttons. @param {'trace'|'guide'|'free'} mode @param {(r:any)=>void} onResult */
  function padFor(it, mode, onResult) {
    const host = h('div', { class: 'pad-host', 'data-testid': 'pad' });
    const pad = createPad(host, { settings: () => app.settings, onResult });
    pad.load(it.c, app.paths(it.c), app.ref(it.c), mode);
    stepCleanup.push(() => pad.destroy());
    return { host, pad };
  }
  /** @param {import('../ui/pad.js').Pad} pad @param {{hint?:() => void}} [o] */
  function tools(pad, o) {
    return h('div', { class: 'tools' },
      btn('undo', T.buttons.undo, { 'data-testid': 'undo', onclick: () => pad.undo() }),
      btn('clear', T.buttons.clear, { 'data-testid': 'clear', onclick: () => pad.reset() }),
      btn('hint', T.buttons.hint, { 'data-testid': 'hint', onclick: () => { pad.hint(); if (o && o.hint) o.hint(); } }));
  }
  const autoPlay = it => { if (app.settings.autoPlay) app.audio.play(audioKey(it)); };

  // ---- step: learn (watch + trace) ----
  function learnStep(it) {
    const next = nextButton();
    const model = strokeOrder(app.paths(it.c), app.ref(it.c));
    stepCleanup.push(model.stop);
    const note = h('p', { class: 'muted small center', 'aria-live': 'polite' }, T.phaseHelp.learn);
    const { host, pad } = padFor(it, 'trace', r => {
      if (!r) return;
      note.textContent = T.session.traceDone;
      app.countAttempt();
      enableNext(next, () => submit({ percent: r.percent, pass: r.pass }));
    });
    const modelCard = h('div', { class: 'card anim' }, model.svg, btn('replay', T.buttons.replay, { class: 'btn soft', onclick: () => model.replay() }));
    const phone = !!(window.matchMedia && window.matchMedia('(max-width: 640px)').matches);
    show(h('div', { class: 'grid2' },
      h('div', { class: 'col' }, charCard(app, it, { compact: true }), phone ? null : modelCard),
      h('div', { class: 'col' }, host, tools(pad), note, h('div', { class: 'row end' }, next), phone ? modelCard : null)));
    model.replay();
    autoPlay(it);
  }

  // ---- step: write (no model, stroke by stroke) ----
  function writeStep(it) {
    const next = nextButton();
    const out = h('div', { 'aria-live': 'polite' });
    /** @type {any} */
    let first = null;
    const { host, pad } = padFor(it, 'guide', r => {
      clear(out);
      if (!r) return;
      if (!first) { first = r; app.countAttempt(); }
      out.appendChild(resultBox(r, app.settings.passMark, [btn('replay', T.buttons.tryAgain, { onclick: () => pad.reset() })]));
      enableNext(next, () => submit({ percent: first.percent, pass: first.pass }));
    });
    const modelBox = h('div', { class: 'card anim hidden' });
    const showModel = btn('pen', T.session.showModel, {
      class: 'btn soft', onclick: () => {
        if (!modelBox.firstChild) { const m = strokeOrder(app.paths(it.c), app.ref(it.c)); stepCleanup.push(m.stop); modelBox.appendChild(m.svg); m.replay(); }
        modelBox.classList.toggle('hidden');
      }
    });
    show(h('div', { class: 'grid2' },
      h('div', { class: 'col' }, charCard(app, it, { compact: true }), h('p', { class: 'muted small' }, T.phaseHelp.write), showModel, modelBox),
      h('div', { class: 'col' }, host, tools(pad), out, h('div', { class: 'row end' }, next))));
    autoPlay(it);
  }

  // ---- step: recall (listen, write from memory, check) ----
  function recallStep(it, retry) {
    const next = nextButton();
    const out = h('div', { 'aria-live': 'polite' });
    const reveal = h('div');
    let hinted = false, checked = false;
    const { host, pad } = padFor(it, 'free', r => {
      if (!r || checked) return;
      checked = true;
      const res = hinted ? { percent: Math.min(r.percent, HINT_CAP), pass: Math.min(r.percent, HINT_CAP) >= app.settings.passMark, issues: r.issues } : r;
      if (!retry || p.kind !== 'lesson') app.recordRecall(it.c, res); else app.countAttempt();
      out.appendChild(resultBox(res, app.settings.passMark, hinted ? [h('span', { class: 'muted small' }, T.session.hintUsed)] : []));
      reveal.appendChild(charCard(app, it, { compact: true }));
      checkBtn.classList.add('hidden');
      app.audio.play(audioKey(it));
      enableNext(next, () => submit({ percent: res.percent, pass: res.pass }));
    });
    const checkBtn = btn('check', T.buttons.check, { class: 'btn pri big', 'data-testid': 'check', onclick: () => pad.check() });
    onEnter = () => pad.check();
    const prompt = isKanji(it) ? it.meaning : it.romaji;
    const ask = h('div', { class: 'card ask' },
      retry ? h('div', { class: 'badge warn' }, T.session.retryNote) : null,
      h('div', { class: 'muted small' }, T.session.writeThis),
      h('div', { class: 'prompt', 'data-testid': 'prompt' }, prompt),
      isKanji(it) && it.say ? h('div', { class: 'muted' }, jp(it.say)) : null,
      btn('speaker', T.buttons.listen, { class: 'btn soft', 'data-testid': 'listen', onclick: () => app.audio.play(audioKey(it)) }));
    show(h('div', { class: 'grid2' },
      h('div', { class: 'col' }, ask, reveal),
      h('div', { class: 'col' }, host, tools(pad, { hint: () => { hinted = true; } }), out, h('div', { class: 'row end' }, checkBtn, next))));
    autoPlay(it);
  }

  // ---- step: recognize (4 choices) ----
  function recognizeStep(it, mode, options) {
    const next = nextButton();
    const out = h('div', { class: 'center', 'aria-live': 'polite' });
    let answered = false;
    const choices = options.map(c => {
      const o = ix.chars[c];
      const b = h('button', { type: 'button', class: 'choice' + (mode === 'hear' ? ' jp-choice' : ''), 'data-testid': 'choice', 'data-value': c },
        mode === 'hear' ? jp(o.c) : answerLabel(o));
      b.addEventListener('click', () => {
        if (answered) return;
        answered = true;
        const correct = c === it.c;
        choices.forEach(x => { x.disabled = true; if (x.getAttribute('data-value') === it.c) x.classList.add('right'); });
        if (!correct) b.classList.add('wrong');
        out.appendChild(h('p', { class: correct ? 'ok big-label' : 'bad big-label' },
          correct ? T.session.correctAnswer : [T.session.wrongAnswer + ' ', jp(it.c), ' · ' + answerLabel(it)]));
        app.audio.play(audioKey(it));
        enableNext(next, () => submit({ correct }));
      });
      return b;
    });
    const q = mode === 'see'
      ? h('div', { class: 'card ask' }, h('div', { class: 'muted small' }, isKanji(it) ? T.session.whichMeaning : T.session.whichSound), h('div', { class: 'big-char' }, jp(it.c)))
      : h('div', { class: 'card ask' }, h('div', { class: 'muted small' }, T.session.whichChar),
        btn('speaker', T.session.playAgain, { class: 'btn pri big', 'data-testid': 'listen', onclick: () => app.audio.play(audioKey(it)) }));
    show(h('div', { class: 'recognize' }, q, h('div', { class: 'choices' }, choices), out, h('div', { class: 'row end' }, next)));
    if (mode === 'hear') app.audio.play(audioKey(it));
  }

  // ---- result ----
  function finish() {
    finished = true;
    body.setAttribute('data-type', 'result');
    body.removeAttribute('data-char');
    document.body.classList.remove('focus');
    const sum = session.summary();
    const passMark = st.settings.passMark;
    let headline, starsN, newBest = false;
    /** @type {HTMLElement[]} */
    const actions = [];
    if (p.kind === 'lesson' && lesson) {
      starsN = starsFor(sum.percent, passMark);
      const prev = st.lessons[lesson.id] || { best: 0, stars: 0, completedAt: 0, attempts: 0 };
      newBest = sum.percent > prev.best && prev.attempts > 0;
      st.lessons[lesson.id] = {
        best: Math.max(prev.best, sum.percent), stars: Math.max(prev.stars, starsN),
        completedAt: prev.completedAt || (starsN > 0 ? Date.now() : 0), attempts: prev.attempts + 1
      };
      app.save();
      headline = starsN > 0 ? T.session.lessonDone : T.session.lessonFailed;
      const nextL = ix.order[ix.order.indexOf(lesson) + 1];
      const stageEnd = !nextL || nextL.stage !== lesson.stage;
      if (starsN > 0 && stageEnd && checkpointOpen(st, ix, lesson.stage)) actions.push(btn('flag', T.session.checkpoint, { class: 'btn pri big', 'data-testid': 'go-checkpoint', onclick: () => app.go('checkpoint-' + lesson.stage) }));
      else if (starsN > 0 && nextL && lessonStatus(st, ix, nextL.id) !== 'locked') actions.push(btn('next', T.session.nextLesson, { class: 'btn pri big', 'data-testid': 'next-lesson', onclick: () => app.go('lesson-' + nextL.id) }));
    } else if (p.kind === 'checkpoint' && stage) {
      const prev = st.checkpoints[stage.id] || { best: 0, passedAt: 0 };
      st.checkpoints[stage.id] = { best: Math.max(prev.best, sum.percent), passedAt: prev.passedAt || (sum.pass ? Date.now() : 0) };
      app.save();
      starsN = starsFor(sum.percent, passMark);
      headline = sum.pass ? T.session.cpPass : T.session.cpFail;
    } else {
      headline = T.session.reviewDone;
      starsN = starsFor(sum.percent, passMark);
      if (dueChars(st, Date.now()).length) actions.push(btn('review', T.nav.review, { class: 'btn pri big', onclick: () => app.go('review') }));
    }
    actions.push(btn('replay', T.session.again, { class: 'btn', 'data-testid': 'again', onclick: () => app.go(location.hash.slice(1)) }));
    actions.push(btn('home', T.buttons.home, { class: 'btn', 'data-testid': 'home', onclick: () => app.go('home') }));

    const passed = p.kind === 'review' ? true : p.kind === 'lesson' ? starsN > 0 : sum.pass;
    const partRows = Object.keys(sum.parts).filter(k => sum.parts[k] != null).map(k =>
      h('div', { class: 'part' }, h('span', null, T.session.parts[k]), h('div', { class: 'meter' }, h('i', { style: { width: sum.parts[k] + '%' } })), h('b', null, sum.parts[k] + '%')));
    const chars = Object.keys(sum.perChar).map(c => {
      const pc = sum.perChar[c];
      return h('a', { class: 'mini ' + (pc >= passMark ? 'pass' : 'fail'), href: '#practice-' + c.charCodeAt(0).toString(16), title: 'Practise ' + c },
        jp(c), h('small', null, pc + '%'));
    });
    clear(body).appendChild(h('div', { class: 'card summary ' + (passed ? 'pass' : 'fail'), 'data-testid': 'summary', 'data-percent': String(sum.percent), 'data-pass': String(passed) },
      h('h2', null, headline),
      h('div', { class: 'score' }, sum.percent + '%'),
      p.kind !== 'review' ? stars(starsN) : null,
      newBest ? h('div', { class: 'badge ok' }, T.session.newBest) : null,
      !passed ? h('p', null, T.session.failHelp(passMark)) : null,
      partRows.length > 1 ? h('div', { class: 'parts' }, partRows) : null,
      chars.length ? [h('h3', null, T.session.perChar), h('div', { class: 'minis' }, chars)] : null,
      h('div', { class: 'row center-row' }, actions)));
    frame();
    const f = actions[0]; if (f) f.focus();
  }

  render();
  return () => { cleanStep(); document.removeEventListener('keydown', key); document.body.classList.remove('focus'); };
}

/** @param {import('../app.js').App} app @param {HTMLElement} view @param {string} title @param {string} text @param {...HTMLElement} extra */
function message(app, view, title, text, ...extra) {
  clear(view).appendChild(h('section', { class: 'card message', 'data-testid': 'message' }, h('h2', null, title), h('p', null, text),
    h('div', { class: 'row center-row' }, extra, btn('home', T.buttons.home, { class: 'btn', onclick: () => app.go('home') }))));
  return () => {};
}
/** @param {import('../app.js').App} app @param {HTMLElement} view */
function notFound(app, view) { return message(app, view, 'Page not found', 'This lesson does not exist.'); }
