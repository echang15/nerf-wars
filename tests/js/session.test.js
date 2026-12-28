import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newRun } from '../../game/session.js';

const settings = { magazine: null, reload: 8, practiceTime: 60 };
const step = (run, seconds) => { let t = 0; for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; run.update(1 / 60, t); } };

test('a new story run spawns critters once the first wave starts', () => {
  const run = newRun({ type: 'start', mode: 'story' }, { player: 'Mia', difficulty: 'little', settings });
  step(run, 4);
  assert.equal(run.phase, 'wave');
  assert.ok(run.critters.length > 0, 'critters spawned');
});

test('a run remembers who started it and on which difficulty, without touching its own settings', () => {
  const run = newRun({ type: 'start', mode: 'practice', layout: 'still' }, { player: 'Mia', difficulty: 'little', settings });
  assert.deepEqual(run.owner, { player: 'Mia', difficulty: 'little' });
  assert.equal(run.difficulty.targetScale, 1.4);
  assert.equal(run.mode, 'practice');
});

test('free play practice has no time limit', () => {
  const run = newRun({ type: 'start', mode: 'practice', layout: 'still' }, { player: 'Mia', difficulty: 'big', settings: { ...settings, practiceTime: null } });
  assert.equal(run.timeLeft, null);
});
