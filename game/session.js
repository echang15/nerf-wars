// Starting a run: a story or practice round, set up from the menu's choice, and who it belongs to.
import { preset } from './difficulty.js';
import { StoryRun } from './story.js';
import { PracticeRound } from './practice.js';
import { journey } from './levels/journey.js';

/** start: { mode: 'story' } or { mode: 'practice', layout }. The result is saved for `owner`, whatever changes later. */
export function newRun(start, { player, difficulty, settings }) {
  const d = preset(difficulty), opts = { capacity: settings.magazine, reloadSeconds: settings.reload };
  const run = start.mode === 'story'
    ? new StoryRun(journey, d, opts)
    : new PracticeRound(start.layout, d, { ...opts, seconds: settings.practiceTime === null ? null : 60 });
  run.mode = start.mode;
  run.owner = { player, difficulty };
  return run;
}
