// @ts-check
/**
 * Every sentence the app shows, in one place, so the app can be translated
 * (for example into Arabic) by adding a second table with the same keys.
 */
export const T = {
  appName: 'Japanese Writing Notebook',
  tagline: 'Write with your pen, listen, and check yourself',
  nav: { home: 'Learn', review: 'Review', practice: 'Practice', chart: 'Chart', progress: 'Progress', settings: 'Settings' },
  loading: 'Loading…',
  phases: { learn: 'Learn', write: 'Write', recall: 'Recall', recognize: 'Recognize', result: 'Result' },
  phaseHelp: {
    learn: 'Watch the stroke order, then trace over the model.',
    write: 'Write it without the model. Each stroke is checked as you go.',
    recall: 'Listen, then write it from memory and tap Check.',
    recognize: 'Choose the right answer.'
  },
  modes: { trace: 'Trace', guide: 'No model', free: 'From memory' },
  buttons: {
    listen: 'Listen', example: 'Play the example word', next: 'Next', check: 'Check', undo: 'Undo', clear: 'Clear',
    hint: 'Hint', replay: 'Replay', tryAgain: 'Try again', continue: 'Continue', home: 'Back to the path',
    start: 'Start', record: 'Record', recordAgain: 'Record again', stop: 'Stop', playMine: 'Play mine', native: 'Native',
    autoCheck: 'Auto-check', close: 'Leave'
  },
  pad: {
    label: 'Writing square. Write the character here with your pen or finger.',
    writeFirst: 'Write the character first',
    finished: 'Tap Clear or Next to continue',
    reversed: 'Wrong direction — start from the other end',
    early: (later, expected) => 'That is stroke ' + later + '. Start with stroke ' + expected,
    off: 'Not quite in the right place — try again'
  },
  /** @param {import('./core/grader.js').Issue} x */
  issue: x => {
    switch (x.type) {
      case 'count': return 'You wrote ' + x.wrote + ' stroke' + (x.wrote === 1 ? '' : 's') + '; this character has ' + x.expected + '.';
      case 'reversed': return 'Stroke ' + (x.stroke + 1) + ' was written in the wrong direction.';
      case 'order': return 'Stroke ' + (x.stroke + 1) + ' looks like stroke ' + (x.looksLike + 1) + ' — check the stroke order.';
      case 'shape': return 'Stroke ' + (x.stroke + 1) + ' needs a more accurate shape or position.';
      default: return 'Every stroke is in the right order and direction.';
    }
  },
  verdict: (pct, pass) => (pass ? (pct >= 90 ? 'Excellent!' : 'Correct — well done') : 'Close — try again'),
  scoreLine: passMark => 'Match score · pass mark ' + passMark + '%',
  leaveTitle: 'Leave this lesson?',
  leaveBody: 'Your progress in this lesson will not be saved.',
  mic: {
    intro: 'Your pronunciation — record yourself and compare with the native sound',
    recording: 'Recording… say it now, then tap Stop.',
    recorded: 'Recorded. Play the native sound, then yours, and listen for the difference.',
    listening: 'Listening… say the word now.',
    heard: 'I heard:',
    correct: 'Correct pronunciation ✓',
    notYet: 'Not a match yet — try again',
    frame: 'The microphone is blocked inside this preview window. Open the app in its own browser tab.',
    insecure: 'The microphone only works on a secure (https://) link, not from a downloaded file.',
    denied: 'Microphone permission was denied. Allow the microphone for this site in the browser settings, then try again.',
    none: 'No microphone was found on this device.',
    network: 'Auto-check needs an internet connection. Record & compare works offline.',
    silence: 'I didn\'t hear anything. Tap and speak a little louder.',
    unsupported: 'This browser cannot record audio. Try the latest Chrome or Safari.',
    noAuto: 'Auto-check is not supported in this browser. Use Record & compare.',
    failed: 'The microphone could not start.'
  },
  audioBlocked: 'Tap a speaker button to hear the sound.',
  audioFailed: 'The sounds could not be loaded. Check the connection and reload.',
  saveFailed: 'This browser is not saving progress (private mode or storage full).',
  session: {
    lesson: 'Lesson', review: 'Review', checkpoint: 'Checkpoint test',
    of: (i, n) => i + ' / ' + n,
    writeThis: 'Write this from memory',
    whichSound: 'Which sound is this?', whichMeaning: 'What does this mean?',
    whichChar: 'Which character did you hear?', playAgain: 'Play again',
    showModel: 'Show model', hintUsed: 'Hint used — the score is capped at 60%.',
    traceDone: 'Nice tracing! Tap Next.',
    correctAnswer: 'Correct!', wrongAnswer: 'The answer is',
    retryNote: 'One more try for this one',
    lessonDone: 'Lesson complete!', lessonFailed: 'Almost there!',
    reviewDone: 'Review complete!', cpPass: 'Checkpoint passed!', cpFail: 'Not passed yet',
    failHelp: passMark => 'You need ' + passMark + '% to finish. Practise the red ones and try again.',
    parts: { recall: 'From memory', write: 'Writing', recognize: 'Recognition' },
    perChar: 'Your characters', nextLesson: 'Next lesson', again: 'Try again',
    locked: 'This lesson is locked', lockedHelp: 'Finish the lessons before it first (or unlock all lessons in Settings).',
    nothingDue: 'Nothing to review right now',
    nothingDueHelp: 'Characters come back for review on a schedule: tomorrow, in 2 days, 4 days, and so on. Come back later!',
    nothingStudied: 'Start a lesson first — the characters you learn will come back here for review.',
    practiseWeakest: 'Practise my weakest characters',
    newBest: 'New best!'
  }
};
