import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contains, hitTest } from '../../game/hit.js';

const circle = { id: 'c', kind: 'circle', x: 0, y: 0, r: 10 };
const capsule = { id: 'k', kind: 'capsule', x1: 0, y1: 0, x2: 100, y2: 0, r: 5 };

test('padding grows a circle', () => { assert.ok(contains(circle, { x: 12, y: 0 }, 0.25)); assert.ok(!contains(circle, { x: 12, y: 0 }, 0)); });
test('capsule body and rounded end', () => {
  assert.ok(contains(capsule, { x: 50, y: 4 }, 0));
  assert.ok(!contains(capsule, { x: 50, y: 6 }, 0));
  assert.ok(contains(capsule, { x: -4, y: 0 }, 0));
});
test('the shape drawn last wins', () => {
  assert.equal(hitTest([{ ...circle, id: 'a' }, { ...circle, id: 'b' }], { x: 1, y: 1 }, 0), 'b');
});
test('nothing there', () => assert.equal(hitTest([circle], { x: 50, y: 50 }, 0), null));
