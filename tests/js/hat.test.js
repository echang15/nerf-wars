import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FallingHat } from '../../game/hat.js';
import { StoryRun } from '../../game/story.js';
import { PracticeRound } from '../../game/practice.js';
import { preset } from '../../game/difficulty.js';
import { POINTS } from '../../game/score.js';
import { drawEndScene } from '../../game/endscene.js';
import { stubArt } from './stubart.js';
import { stubCtx } from './stubctx.js';

test('FallingHat spawns after delay, drifts downward, and awards big bonus points when hit', () => {
  const hat = new FallingHat({ firstAt: 1.0, interval: 10, speed: 120, rng: () => 0.5 });
  assert.equal(hat.active, false);
  hat.update(0.5);
  assert.equal(hat.active, false);
  hat.update(0.6);
  assert.equal(hat.active, true);
  const y0 = hat.y;
  hat.update(0.5);
  assert.ok(hat.y > y0 + 50, 'hat falls downward');
  assert.equal(hat.shape().length, 1);

  const hit = hat.hit();
  assert.ok(hit);
  assert.equal(hit.points, POINTS.chillyHat);
  assert.ok(hit.points >= 250, 'shooting Chilly hat awards a lot of points');
  assert.equal(hat.active, false);
  assert.equal(hat.hit(), null, 'cannot hit the same hat twice');
});

test('shooting Chilly\'s falling hat in StoryRun awards bonus points and emits hat event', () => {
  const scene = { id: 's', backdrop: 'shore', travel: { seconds: 0.2, from: { x: 0, y: 0, zoom: 1 }, to: { x: 0, y: 0, zoom: 1 } }, waves: [{ spawns: [{ kind: 'gull', at: 0, plan: { from: [-200, 600], cover: [] } }] }] };
  const r = new StoryRun({ title: 't', fish: 10, scenes: [scene] }, preset('big'), { capacity: null }, () => stubArt);
  let t = 0;
  for (let i = 0; i < 30; i++) { t += 1 / 60; r.update(1 / 60, t); }
  r.hat.spawn(800);
  for (let i = 0; i < 60; i++) { t += 1 / 60; r.update(1 / 60, t); }
  assert.equal(r.hatFalling, true);
  const res = r.shoot({ x: r.hat.x, y: r.hat.y }, t);
  assert.equal(res.kind, 'hat');
  assert.equal(res.points, POINTS.chillyHat);
  assert.equal(r.points, POINTS.chillyHat);
  assert.ok(r.takeEvents().some((e) => e.type === 'hat' && e.points === POINTS.chillyHat));
});

test('shooting Chilly\'s falling hat in PracticeRound awards bonus points', () => {
  const r = new PracticeRound('still', preset('big'), { seconds: 60, capacity: null });
  let t = 0;
  r.hat.spawn(400);
  for (let i = 0; i < 90; i++) { t += 1 / 60; r.update(1 / 60, t); }
  assert.equal(r.hatFalling, true);
  const res = r.shoot({ x: r.hat.x, y: r.hat.y }, t);
  assert.equal(res.kind, 'hat');
  assert.equal(res.points, POINTS.chillyHat);
  assert.equal(r.points, POINTS.chillyHat);
});

test('end scene draws Penpen, Flower, Chilly, and shared fish cleanly', () => {
  for (const [t, fish, showBanner] of [[0.2, 10, true], [1.4, 5, true], [3.5, 0, false]]) {
    const ctx = stubCtx();
    drawEndScene(ctx, t, 1600, 900, { fish, showBanner });
    assert.ok(ctx.calls > 40, `expected rich drawing at t=${t}`);
  }
});
