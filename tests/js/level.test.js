import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLevel, levelLength } from '../../game/level.js';
import { journey } from '../../game/levels/journey.js';
import { preset } from '../../game/difficulty.js';

test('the journey is valid', () => assert.deepEqual(validateLevel(journey), []));
test('the journey has the five scenes in order', () => assert.deepEqual(journey.scenes.map((s) => s.backdrop), ['shore', 'fishingHole', 'woods', 'village', 'iceberg']));
test('the journey ends with the pelican', () => assert.ok(journey.scenes[4].waves.some((w) => w.spawns.some((s) => s.kind === 'pelican'))));
test('about three minutes on Big kid', () => {
  const s = levelLength(journey, preset('big'));
  assert.ok(s >= 150 && s <= 210, `${s} s`);
});
test('an unknown critter is one error', () => {
  const bad = structuredClone(journey);
  bad.scenes[0].waves[0].spawns[0].kind = 'dragon';
  assert.equal(validateLevel(bad).length, 1);
});
test('other mistakes', () => {
  const bad = structuredClone(journey);
  bad.scenes[0].backdrop = 'moon';
  bad.scenes[1].waves = [];
  bad.scenes[2].waves[0].spawns[0].at = -1;
  bad.scenes[3].waves[0].spawns[0].plan.from = [5000, 0];
  assert.equal(validateLevel(bad).length, 4);
});
