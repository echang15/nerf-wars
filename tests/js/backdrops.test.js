import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKDROPS, drawBackdrop } from '../../game/backdrops.js';
import { BACKDROP_NAMES } from '../../game/level.js';
import { journey } from '../../game/levels/journey.js';
import { stubCtx } from './stubctx.js';

test('every backdrop the levels can name exists', () => assert.deepEqual(Object.keys(BACKDROPS).sort(), [...BACKDROP_NAMES].sort()));

for (const [name, b] of Object.entries(BACKDROPS)) {
  test(`${name}: at least three layers, far to near`, () => {
    assert.ok(b.layers.length >= 3);
    for (let i = 1; i < b.layers.length; i++) assert.ok(b.layers[i - 1].depth >= b.layers[i].depth);
  });
  test(`${name}: draws`, () => {
    const ctx = stubCtx();
    drawBackdrop(ctx, b, { x: -400, y: 0, zoom: 1 }, 1600, 900, 1.5);
    assert.ok(ctx.calls > 0);
  });
}

test('every cover point in the journey is drawn as cover in its scene, on the stage', () => {
  for (const scene of journey.scenes) for (const wave of scene.waves) for (const s of wave.spawns) for (const [x, y] of s.plan.cover ?? []) {
    assert.ok(x >= 0 && x <= 1600 && y >= 0 && y <= 900, `${scene.id}: ${x},${y} on stage`);
    assert.ok(BACKDROPS[scene.backdrop].cover.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < 1), `${scene.id}: cover at ${x},${y}`);
  }
});
