import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Critter } from '../../game/critter.js';
import { preset } from '../../game/difficulty.js';
import { hitTest } from '../../game/hit.js';
import { stubArt } from './stubart.js';

const big = preset('big');
const world = (fish = 10) => ({ pile: { x: 800, y: 850, fish }, penpenDucked: false, now: 0 });
const run = (c, w, seconds, until = () => false) => {
  for (let i = 0; i < seconds * 60 && !until(); i++) { w.now += 1 / 60; c.update(1 / 60, w); }
};
const make = (plan = {}) => new Critter('gull', { from: [-200, 600], cover: [], ...plan }, big, stubArt, 'g1');
const onIt = (c) => hitTest(c.shapes(), { x: c.x, y: c.y - 50 }, 0) === 'g1';

test('walks to the pile and takes one fish', () => {
  const c = make(), w = world();
  run(c, w, 20, () => c.carrying);
  assert.equal(w.pile.fish, 9);
  assert.equal(c.carrying, true);
});

test('flees off and is done', () => {
  const c = make(), w = world();
  run(c, w, 30, () => c.done);
  assert.equal(c.done, true);
  assert.deepEqual(c.shapes(), []);
});

test('hit while fleeing with a fish gives it back', () => {
  const c = make(), w = world();
  run(c, w, 20, () => c.state === 'flee');
  assert.ok(onIt(c));
  const r = c.hit(w.now);
  assert.equal(r.recovered, true);
  assert.ok(r.points === 250 || r.points === 300, `points ${r.points}`);
  assert.equal(c.state, 'bonked');
});

test('a second hit 0.1 s later scores nothing', () => {
  const c = make(), w = world();
  run(c, w, 1);
  assert.ok(c.hit(w.now));
  assert.equal(c.hit(w.now + 0.1), null);
});

test('hidden critters can\'t be hit', () => {
  const c = make({ cover: [[400, 600]] }), w = world();
  run(c, w, 20, () => c.state === 'hide');
  assert.equal(c.state, 'hide');
  assert.deepEqual(c.shapes(), []);
  assert.equal(c.hit(w.now), null);
});

test('peeks for the difficulty\'s exposed time, then hides', () => {
  const c = make({ cover: [[400, 600]] }), w = world();
  run(c, w, 20, () => c.state === 'peek');
  const start = w.now;
  run(c, w, 10, () => c.state === 'hide');
  assert.ok(Math.abs(w.now - start - big.exposed) < 0.05, `${w.now - start}`);
});

test('waits while Penpen ducks, then grabs', () => {
  const c = make(), w = world();
  w.penpenDucked = true;
  run(c, w, 20, () => c.state === 'grab');
  run(c, w, 2);
  assert.equal(w.pile.fish, 10);
  assert.equal(c.carrying, false);
  w.penpenDucked = false;
  run(c, w, 2, () => c.carrying);
  assert.equal(w.pile.fish, 9);
});

test('an empty pile: leaves empty-handed', () => {
  const c = make(), w = world(0);
  run(c, w, 20, () => c.state === 'flee');
  assert.equal(c.state, 'flee');
  assert.equal(c.carrying, false);
  assert.equal(w.pile.fish, 0);
});

test('the pelican takes five hits', () => {
  const c = new Critter('pelican', { from: [-200, 600], cover: [] }, big, stubArt, 'p1'), w = world();
  run(c, w, 0.5);
  for (let i = 0; i < 4; i++) { const r = c.hit(w.now + i * 0.2); assert.equal(r.points, 25); assert.notEqual(c.state, 'bonked'); }
  assert.ok(c.hit(w.now + 1).points >= 100);
  assert.equal(c.state, 'bonked');
});

test('the quick bonus only right after it shows itself', () => {
  const quick = make(), w1 = world();
  run(quick, w1, 0.5);
  assert.equal(quick.hit(w1.now).points, 150);
  const slow = make(), w2 = world();
  run(slow, w2, 1.0);
  assert.equal(slow.hit(w2.now).points, 100);
});
