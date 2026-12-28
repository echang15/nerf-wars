import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PracticeRound } from '../../game/practice.js';
import { LAYOUTS } from '../../game/layouts.js';
import { preset } from '../../game/difficulty.js';

function make(layout = 'still', opts = {}, difficulty = 'big') {
  const r = new PracticeRound(layout, preset(difficulty), { seconds: 60, capacity: null, ...opts });
  r.clock = 0;
  r.step = (s) => { for (let i = 0; i < Math.round(s * 60); i++) { r.clock += 1 / 60; r.update(1 / 60, r.clock); } };
  r.step(0.1);
  return r;
}
const centre = (r) => r.shapes().find((s) => s.x === 800 && s.y === 450);

test('the still layout has a bullseye at the exact centre', () => assert.ok(LAYOUTS.still.some((t) => t.kind === 'bullseye' && t.x === 800 && t.y === 450 && !t.motion)));
test('layouts have the planned targets', () => {
  assert.equal(LAYOUTS.still.length, 5);
  assert.deepEqual(LAYOUTS.moving.map((t) => t.motion.type).sort(), ['pop', 'pop', 'slide', 'slide', 'swing']);
  assert.equal(LAYOUTS.mixed.filter((t) => t.motion).length, 3);
});

test('dead centre scores 100 with no offset', () => {
  const r = make();
  const res = r.shoot({ x: 800, y: 450 }, r.clock);
  assert.equal(res.kind, 'ring'); assert.equal(res.points, 100);
  assert.deepEqual(r.results().offsets, [{ dx: 0, dy: 0 }]);
});

test('the outer ring scores 25', () => {
  const r = make(), c = centre(r);
  assert.equal(r.shoot({ x: 800 + 0.8 * c.r, y: 450 }, r.clock).points, 25);
});

test('a moving target is hit where it was when the dart landed', () => {
  const r = make('moving');
  const was = r.shapes()[0], then = r.clock;
  r.step(0.3);
  assert.ok(Math.hypot(r.shapes()[0].x - was.x, r.shapes()[0].y - was.y) > 10, 'it moved');
  assert.notEqual(r.shoot({ x: was.x, y: was.y }, then).kind, 'miss');
});

test('a popped-down target can\'t be hit', () => {
  const r = make('moving');
  const pop = LAYOUTS.moving.findIndex((t) => t.motion.type === 'pop');
  const id = `t${pop}`;
  for (let i = 0; i < 1200 && r.shapes().some((s) => s.id === id); i++) r.step(1 / 60);
  assert.ok(!r.shapes().some((s) => s.id === id), 'it went down');
  const t = LAYOUTS.moving[pop];
  assert.equal(r.shoot({ x: t.x, y: t.y }, r.clock).kind, 'miss');
});

test('a timed round ends after 60 s', () => {
  const r = make();
  r.step(60);
  assert.equal(r.done, true);
  assert.equal(r.shoot({ x: 800, y: 450 }, r.clock).kind, 'ignored');
});

test('free play never ends by itself', () => {
  const r = make('still', { seconds: null });
  r.step(120);
  assert.equal(r.done, false);
});

test('Little kid targets are 1.4 times as big', () => {
  const little = centre(make('still', {}, 'little')).r, big = centre(make()).r;
  assert.ok(Math.abs(little / big - 1.4) < 1e-9);
});

test('accuracy counts every dart', () => {
  const r = make();
  r.shoot({ x: 800, y: 450 }, r.clock);
  r.shoot({ x: 5, y: 5 }, r.clock);
  const res = r.results();
  assert.equal(res.darts, 2); assert.equal(res.hits, 1); assert.equal(res.accuracy, 0.5);
});
