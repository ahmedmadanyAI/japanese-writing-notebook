// @ts-check
/** Progress: what has been learnt, the practice calendar, and the weakest characters. */
import { streak, masteredCount, studiedChars, isLessonDone } from '../core/progress.js';
import { dayKey } from '../core/storage.js';
import { h, jp, clear } from '../ui/dom.js';
import { btn } from '../ui/widgets.js';
import { charHash } from './practice.js';

/** @param {import('../app.js').App} app @param {HTMLElement} view */
export function progressScreen(app, view) {
  const ix = app.ix, st = app.state;
  const studied = studiedChars(st).filter(c => ix.chars[c]);
  const lessonsDone = ix.order.filter(l => isLessonDone(st, l.id)).length;
  const today = st.days[dayKey()] || 0;

  const scripts = Object.keys(ix.scripts).map(s => {
    const all = ix.charsOf(s).map(c => c.c);
    const m = masteredCount(st, all), seen = all.filter(c => st.chars[c] && st.chars[c].n).length;
    return h('div', { class: 'script-prog' },
      h('div', { class: 'row between' }, h('b', null, ix.scripts[s].title), h('span', { class: 'muted small' }, m + ' mastered · ' + seen + ' studied · ' + all.length + ' total')),
      h('div', { class: 'meter dual' }, h('i', { class: 'seen', style: { width: (seen / all.length * 100) + '%' } }), h('i', { style: { width: (m / all.length * 100) + '%' } })));
  });

  // Last 28 days, oldest first.
  const cal = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const n = st.days[dayKey(d)] || 0;
    const lvl = n === 0 ? 0 : n < 10 ? 1 : n < 30 ? 2 : 3;
    cal.push(h('span', { class: 'day l' + lvl, title: d.toDateString() + ': ' + n + ' attempts' }));
  }

  const weakest = studied.slice().sort((a, b) => (st.chars[a].box - st.chars[b].box) || (st.chars[a].last - st.chars[b].last)).slice(0, 12);

  clear(view).appendChild(h('section', { class: 'progress-screen' },
    h('div', { class: 'stat-row' },
      h('div', { class: 'card stat' }, h('b', { 'data-testid': 'lessons-done' }, lessonsDone + ' / ' + ix.order.length), h('span', null, 'lessons finished')),
      h('div', { class: 'card stat' }, h('b', null, String(streak(st.days))), h('span', null, 'day streak')),
      h('div', { class: 'card stat' }, h('b', null, String(today)), h('span', null, 'attempts today'))),
    h('div', { class: 'card' }, h('h2', null, 'Characters'), scripts),
    h('div', { class: 'card' }, h('h2', null, 'Last 4 weeks'), h('div', { class: 'cal' }, cal), h('p', { class: 'muted small' }, 'Darker squares mean more practice that day.')),
    h('div', { class: 'card' }, h('h2', null, 'Needs more practice'),
      weakest.length
        ? [h('div', { class: 'minis' }, weakest.map(c => h('a', { class: 'mini ' + (st.chars[c].last >= st.settings.passMark ? 'pass' : 'fail'), href: '#' + charHash(c) }, jp(c), h('small', null, st.chars[c].last + '%')))),
          h('div', { class: 'row' }, btn('review', 'Review these', { class: 'btn pri', onclick: () => app.go('review-weakest') }))]
        : h('p', { class: 'muted' }, 'Nothing yet — finish a lesson and your characters appear here.'))));
  return () => {};
}
