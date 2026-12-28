// A practice bullseye: a painted wooden board, red and cream rings. Radius 90 at scale 1.
import { PALETTE as C, ink, flat, ellipse } from '../style.js';

export const RADIUS = 90;
const D = {
  board: (ctx) => {
    const colours = [C.red, C.paper, C.red];
    for (let i = 0; i < 3; i++) ink(ctx, ellipse(0, 0, RADIUS * (1 - i / 3), RADIUS * (1 - i / 3)), colours[i], i ? 4 : 6);
    flat(ctx, ellipse(-RADIUS * 0.35, -RADIUS * 0.4, RADIUS * 0.14, RADIUS * 0.08, -0.6), 'rgba(255,255,255,0.35)');
  },
  post: (ctx) => ink(ctx, (c) => c.rect(-10, 0, 20, 400), C.wood, 5),
};

export default {
  name: 'bullseye',
  rig: { parts: [{ name: 'post', parent: 'board', pivot: [0, RADIUS - 10], z: 0 }, { name: 'board', parent: null, pivot: [0, 0], z: 1 }], height: RADIUS * 2 },
  hits: [{ part: 'board', kind: 'circle', x: 0, y: 0, r: RADIUS }],
  anims: {
    idle: { duration: 1, loop: true, keys: [{ t: 0, pose: {} }] },
    hit: { duration: 0.3, loop: false, keys: [{ t: 0, pose: { board: { rot: 0.12, sx: 1.06, sy: 1.06 } } }, { t: 0.3, pose: {} }] },
  },
  drawPart(ctx, name) { D[name](ctx); },
};
