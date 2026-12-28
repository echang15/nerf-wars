// Which art each critter uses. Until each is drawn, all use a plain placeholder.
import { CRITTER_ACTIONS } from './rig.js';
import { PALETTE as C, ink, ellipse } from './style.js';

const placeholder = {
  name: 'placeholder', critter: true,
  rig: { parts: [{ name: 'body', parent: null, pivot: [0, -60], z: 0 }], height: 120 },
  hits: [{ part: 'body', kind: 'circle', x: 0, y: 0, r: 55 }],
  anims: Object.fromEntries(CRITTER_ACTIONS.concat('flinch').map((a) => [a, { duration: 1, loop: true, keys: [{ t: 0, pose: {} }] }])),
  drawPart(ctx) { ink(ctx, ellipse(0, 0, 55, 55), C.fox); },
};

export const critterArt = () => placeholder;
