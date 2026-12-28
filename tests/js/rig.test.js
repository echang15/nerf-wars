import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample, partMatrices, worldHits, apply } from '../../game/rig.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);
const keys = [{ t: 0, pose: { a: { x: 0 } } }, { t: 0.5, pose: { a: { x: 10 } } }];

test('sample interpolates', () => near(sample({ duration: 0.5, loop: false, keys }, 0.25).a.x, 5, 'x'));
test('sample wraps when looping', () => near(sample({ duration: 1, loop: true, keys: [...keys, { t: 1, pose: { a: { x: 0 } } }] }, 1.25).a.x, 5, 'x'));
test('sample holds the last key', () => near(sample({ duration: 0.5, loop: false, keys }, 2).a.x, 10, 'x'));

const character = {
  rig: { parts: [{ name: 'body', parent: null, pivot: [0, -100], z: 0 }, { name: 'arm', parent: 'body', pivot: [50, 0], z: 1 }], height: 200 },
  hits: [{ part: 'arm', kind: 'circle', x: 0, y: 0, r: 10 }],
};

test('a child follows its rotated parent', () => {
  const m = partMatrices(character, { x: 0, y: 0, scale: 1, flip: false }, { body: { rot: Math.PI / 2 } });
  const [x, y] = apply(m.get('arm'), 0, 0);
  near(x, 0, 'x'); near(y, -50, 'y');
});
test('flip mirrors about the place', () => {
  const m = partMatrices(character, { x: 300, y: 0, scale: 1, flip: true }, {});
  near(apply(m.get('arm'), 0, 0)[0], 250, 'x');
});
test('hits scale with the character', () => {
  const [h] = worldHits(character, { x: 0, y: 0, scale: 2, flip: false }, {}, 'c1');
  assert.equal(h.id, 'c1'); near(h.r, 20, 'r'); near(h.x, 100, 'x'); near(h.y, -200, 'y');
});
