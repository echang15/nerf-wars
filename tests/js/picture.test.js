import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stageSize, tarpToStage, inside } from '../../game/picture.js';

const venue = { imageWidth: 2.4384, imageHeight: 1.3716, imageBottom: 0.3048 };
const near = (a, b) => assert.ok(Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6, `${JSON.stringify(a)} != ${JSON.stringify(b)}`);

test('stage is 1600 wide with the picture\'s shape', () => assert.deepEqual(stageSize(venue), { w: 1600, h: 900 }));
test('centre of the picture is the centre of the stage', () => near(tarpToStage(venue, 0, 0.9906), { x: 800, y: 450 }));
test('top-left corner', () => near(tarpToStage(venue, -1.2192, 1.6764), { x: 0, y: 0 }));
test('bottom-right corner', () => near(tarpToStage(venue, 1.2192, 0.3048), { x: 1600, y: 900 }));
test('outside the picture', () => { assert.equal(inside(venue, { x: 1601, y: 10 }), false); assert.equal(inside(venue, { x: 800, y: 450 }), true); });
