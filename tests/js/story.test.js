import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StoryRun } from '../../game/story.js';
import { preset } from '../../game/difficulty.js';
import { storyTotal } from '../../game/score.js';
import { stubArt } from './stubart.js';

const scene = (spawns) => ({ id: 's', backdrop: 'shore', travel: { seconds: 2.5, from: { x: 0, y: 0, zoom: 1 }, to: { x: 100, y: 0, zoom: 1 } }, waves: [{ spawns }] });
const gull = (at, from = [-200, 600]) => ({ kind: 'gull', at, plan: { from, cover: [] } });
const tiny = { title: 'test', fish: 10, scenes: [scene([gull(0)]), scene([gull(0), gull(1, [1800, 600])])] };
const art = () => stubArt;

function make(opts = {}, level = tiny) {
  const r = new StoryRun(level, preset('big'), { capacity: null, reloadSeconds: 8, ...opts }, art);
  r.clock = 0;
  r.step = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) { r.clock += 1 / 60; r.update(1 / 60, r.clock); } };
  return r;
}
const target = (r) => { const c = r.critters[0]; return { x: c.x, y: c.y - 50 }; };

test('starts travelling, then the first wave', () => {
  const r = make();
  assert.equal(r.phase, 'travel');
  r.step(2.6);
  assert.equal(r.phase, 'wave');
});

test('a hit bonks, a miss misses, both are darts', () => {
  const r = make();
  r.step(3.2);
  assert.equal(r.shoot(target(r), r.clock).kind, 'bonk');
  assert.equal(r.shoot({ x: 1500, y: 50 }, r.clock).kind, 'miss');
  assert.equal(r.darts, 2); assert.equal(r.hits, 1);
});

test('a dart during travel is ignored and uses no round', () => {
  const r = make({ capacity: 6 });
  assert.equal(r.shoot({ x: 800, y: 450 }, r.clock).kind, 'ignored');
  assert.equal(r.darts, 0); assert.equal(r.ammo.left, 6);
});

test('a dart from 0.3 s ago hits where the critter was', () => {
  const r = make();
  r.step(3.0);
  const was = target(r), then = r.clock;
  r.step(0.3);
  assert.ok(Math.abs(target(r).x - was.x) > 50, 'it moved');
  assert.equal(r.shoot(was, then).kind, 'bonk');
});

test('a second dart on a bonked critter scores nothing', () => {
  const r = make();
  r.step(3.0);
  const p = target(r);
  r.shoot(p, r.clock);
  const second = r.shoot(p, r.clock + 0.1);
  assert.equal(second.points, 0);
  assert.equal(r.darts, 2);
});

test('every fish stolen: the run still ends, and fish never go below zero', () => {
  const many = { title: 'greedy', fish: 2, scenes: [scene([gull(0), gull(0.5), gull(1), gull(1.5), gull(2)])] };
  const r = make({}, many);
  r.step(60);
  assert.equal(r.fish, 0);
  assert.equal(r.phase, 'done');
});

test('results add up', () => {
  const r = make();
  r.step(3.0);
  r.shoot(target(r), r.clock);
  r.step(80);
  const res = r.results();
  assert.equal(r.phase, 'done');
  assert.equal(res.total, storyTotal({ fish: res.fish, points: res.points }));
  assert.equal(res.accuracy, res.hits / res.darts);
});

test('out of darts: Penpen ducks and darts are ignored', () => {
  const r = make({ capacity: 2 });
  r.step(3.0);
  r.shoot({ x: 1500, y: 50 }, r.clock);
  r.shoot({ x: 1500, y: 50 }, r.clock);
  assert.equal(r.shoot({ x: 1500, y: 50 }, r.clock).kind, 'ignored');
  assert.equal(r.ammo.ducked, true);
  assert.equal(r.darts, 2);
});
