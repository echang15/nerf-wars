import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ammo } from '../../game/ammo.js';
import { preset, PRESETS } from '../../game/difficulty.js';

test('six rounds, then Penpen ducks', () => {
  const a = new Ammo({ capacity: 6 });
  for (let i = 0; i < 6; i++) assert.equal(a.fire(), true);
  assert.equal(a.ducked, true);
  assert.equal(a.fire(), false);
  assert.equal(a.left, 0);
});
test('pops back up full after the reload time', () => {
  const a = new Ammo({ capacity: 6, reloadSeconds: 8 });
  for (let i = 0; i < 6; i++) a.fire();
  a.update(7.9); assert.equal(a.ducked, true);
  a.update(0.1); assert.equal(a.ducked, false); assert.equal(a.left, 6);
});
test('reload refills at any time', () => {
  const a = new Ammo({ capacity: 6 });
  a.fire(); a.fire(); a.reload();
  assert.equal(a.left, 6); assert.equal(a.ducked, false);
});
test('unlimited never ducks', () => {
  const a = new Ammo({ capacity: null });
  for (let i = 0; i < 100; i++) assert.equal(a.fire(), true);
  assert.equal(a.ducked, false); assert.equal(a.left, Infinity);
});
test('presets', () => {
  assert.deepEqual(Object.keys(PRESETS), ['little', 'big', 'grownup']);
  assert.equal(preset('little').pad, 0.35);
  assert.equal(preset('big').atOnce, 3);
  assert.equal(preset('grownup').label, 'Grown-up');
});
