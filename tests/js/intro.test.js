import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawIntro, INTRO_DURATION, INTRO_CUES } from '../../game/intro.js';
import { SOUNDS } from '../../game/audio.js';
import { stubCtx } from './stubctx.js';

test('intro draws cleanly across every act and boundary timestamp', () => {
  const samples = [0, 0.5, 2.0, 3.0, 4.2, 5.0, 5.8, 6.2, 7.2, 8.2, 9.5, 10.1, 10.4, 11.0, 11.5, 12.6, 13.8, 15.8, INTRO_DURATION];
  for (const t of samples) {
    const ctx = stubCtx();
    drawIntro(ctx, t, 1600, 900);
    assert.ok(ctx.calls > 20, `expected substantial drawing at t=${t}`);
  }
});

test('intro audio cues are sorted, within duration, and name real sounds', () => {
  assert.ok(INTRO_CUES.length >= 5);
  for (let i = 0; i < INTRO_CUES.length; i++) {
    const cue = INTRO_CUES[i];
    assert.ok(cue.at >= 0 && cue.at <= INTRO_DURATION, `cue ${cue.sound} at ${cue.at} out of bounds`);
    assert.ok(SOUNDS[cue.sound], `unknown sound ${cue.sound}`);
    if (i > 0) assert.ok(cue.at >= INTRO_CUES[i - 1].at, 'cues must be sorted by timestamp');
  }
});
