// @ts-check
/** The learning path: continue card, review card, and every stage with its lessons. */
import { lessonStatus, checkpointOpen, nextLesson, dueChars, streak, masteredCount, isStageDone } from '../core/progress.js';
import { T } from '../strings.js';
import { h, jp, clear } from '../ui/dom.js';
import { ICON } from '../ui/icons.js';
import { btn, stars } from '../ui/widgets.js';

/** @param {import('../app.js').App} app @param {HTMLElement} view */
export function homeScreen(app, view) {
  const ix = app.ix, st = app.state;
  const next = nextLesson(st, ix);
  const due = dueChars(st, Date.now()).length;
  const days = streak(st.days);
  const allDone = !next;

  const cont = h('div', { class: 'card hero-card', 'data-testid': 'continue' },
    h('div', { class: 'grow' },
      h('div', { class: 'muted small' }, allDone ? 'Every lesson finished — amazing!' : (Object.keys(st.lessons).length ? 'Continue' : 'Start here')),
      next ? h('h2', null, ix.stages[next.stage].title + ' · ' + next.title) : h('h2', null, 'Keep your characters fresh with Review'),
      next ? h('div', { class: 'jp-row' }, next.chars.map(c => jp(c))) : null),
    next ? btn('next', Object.keys(st.lessons).length ? T.buttons.continue : T.buttons.start, { class: 'btn pri big', 'data-testid': 'continue-btn', onclick: () => app.go('lesson-' + next.id) })
      : btn('review', T.nav.review, { class: 'btn pri big', onclick: () => app.go('review') }));

  const stats = h('div', { class: 'stat-row' },
    h('a', { class: 'card stat' + (due ? ' due' : ''), href: '#review', 'data-testid': 'due-card' },
      h('span', { class: 'ico', html: ICON.review }), h('b', null, String(due)), h('span', null, due === 1 ? 'character to review' : 'characters to review')),
    h('div', { class: 'card stat' }, h('span', { class: 'ico', html: ICON.fire }), h('b', { 'data-testid': 'streak' }, String(days)), h('span', null, days === 1 ? 'day streak' : 'day streak')),
    h('div', { class: 'card stat' }, h('span', { class: 'ico', html: ICON.star }),
      h('b', null, String(Object.keys(st.lessons).reduce((a, k) => a + (st.lessons[k].stars || 0), 0))), h('span', null, 'stars')));

  const stagesEl = ix.content.stages.map((stage, si) => {
    const chars = ix.stageChars(stage.id).map(c => c.c);
    const doneCount = stage.lessons.filter(l => lessonStatus(st, ix, l.id) === 'done').length;
    const firstStatus = lessonStatus(st, ix, stage.lessons[0].id);
    const lessons = stage.lessons.map((l, li) => {
      const status = lessonStatus(st, ix, l.id);
      const ls = st.lessons[l.id];
      const attrs = { class: 'lesson ' + status, 'data-testid': 'lesson', 'data-lesson': l.id, 'data-status': status };
      const inner = [
        h('span', { class: 'num' }, status === 'locked' ? h('span', { class: 'ico', html: ICON.lock }) : String(li + 1)),
        h('span', { class: 'lt' }, h('span', { class: 'jp-row small' }, l.chars.map(c => jp(c))), h('span', { class: 'muted small' }, l.title)),
        status === 'done' ? stars(ls.stars) : null
      ];
      return status === 'locked'
        ? h('div', Object.assign({ 'aria-disabled': 'true', title: T.session.lockedHelp }, attrs), inner)
        : h('a', Object.assign({ href: '#lesson-' + l.id }, attrs), inner);
    });
    const cpOpen = checkpointOpen(st, ix, stage.id);
    const cp = st.checkpoints[stage.id];
    const cpEl = cpOpen
      ? h('a', { class: 'lesson checkpoint' + (cp && cp.passedAt ? ' done' : ' open'), href: '#checkpoint-' + stage.id, 'data-testid': 'checkpoint' },
        h('span', { class: 'num', html: ICON.flag }), h('span', { class: 'lt' }, h('b', null, T.session.checkpoint), h('span', { class: 'muted small' }, cp ? 'Best ' + cp.best + '%' : 'Test the whole stage')))
      : h('div', { class: 'lesson checkpoint locked', 'aria-disabled': 'true' },
        h('span', { class: 'num', html: ICON.lock }), h('span', { class: 'lt' }, h('b', null, T.session.checkpoint), h('span', { class: 'muted small' }, 'Finish every lesson to open')));
    // Open the stage being worked on, plus any finished stage whose checkpoint is still to pass.
    const open = next ? next.stage === stage.id || (firstStatus !== 'locked' && isStageDone(st, ix, stage.id) && !(cp && cp.passedAt)) : si === 0;
    return h('details', { class: 'card stage', open: open || null, 'data-stage': stage.id },
      h('summary', null,
        h('div', { class: 'grow' }, h('h2', null, stage.title), h('p', { class: 'muted small' }, stage.summary)),
        h('div', { class: 'stage-meta' },
          h('span', null, doneCount + ' / ' + stage.lessons.length + ' lessons'),
          h('div', { class: 'meter' }, h('i', { style: { width: (doneCount / stage.lessons.length * 100) + '%' } })),
          h('span', { class: 'muted small' }, masteredCount(st, chars) + ' of ' + chars.length + ' mastered'))),
      h('div', { class: 'lessons' }, lessons, cpEl));
  });

  clear(view).appendChild(h('section', { class: 'home' }, cont, stats, stagesEl));
  return () => {};
}
