import { CRITTER_ACTIONS } from '../../game/rig.js';

// A one-part critter with a 40-unit hit circle 50 units above its feet.
export const stubArt = {
  name: 'stub', critter: true,
  rig: { parts: [{ name: 'body', parent: null, pivot: [0, -50], z: 0 }], height: 100 },
  hits: [{ part: 'body', kind: 'circle', x: 0, y: 0, r: 40 }],
  anims: Object.fromEntries(CRITTER_ACTIONS.concat('flinch').map((a) => [a, { duration: 1, loop: true, keys: [{ t: 0, pose: {} }] }])),
  drawPart() {},
};
