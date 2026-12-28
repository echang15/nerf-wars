import { test } from 'node:test';
import assert from 'node:assert/strict';
import { History } from '../../game/history.js';

const snap = (n) => [{ id: n }];

test('the latest snapshot at or before the time', () => {
  const h = new History(0.5);
  h.push(1.0, snap(1)); h.push(1.1, snap(2)); h.push(1.2, snap(3));
  assert.deepEqual(h.at(1.15), snap(2));
  assert.deepEqual(h.at(5), snap(3));
});
test('older than everything gives the oldest', () => {
  const h = new History(0.5);
  h.push(1.0, snap(1)); h.push(1.1, snap(2));
  assert.deepEqual(h.at(0.5), snap(1));
});
test('old snapshots are dropped', () => {
  const h = new History(0.5);
  h.push(1.0, snap(1)); h.push(1.1, snap(2)); h.push(1.2, snap(3)); h.push(1.8, snap(4));
  assert.deepEqual(h.at(0.5), snap(4));
});
test('empty history', () => assert.deepEqual(new History().at(1), []));
