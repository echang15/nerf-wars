import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storyTotal, accuracy, POINTS } from '../../game/score.js';

test('story total', () => assert.equal(storyTotal({ fish: 7, points: 1200 }), 4700));
test('no darts, no accuracy', () => assert.equal(accuracy(0, 0), null));
test('accuracy', () => assert.equal(accuracy(3, 4), 0.75));
test('points', () => assert.deepEqual([POINTS.bonk, POINTS.quick, POINTS.recover, POINTS.fishKept], [100, 50, 150, 500]));
