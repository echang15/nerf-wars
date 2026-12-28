// A practice cut-out: a critter painted on a plywood board on a post, like a fairground shooting gallery. Radius 80 at scale 1.
import { PALETTE as C, ink, flat, ellipse } from '../style.js';
import { eye } from '../artkit.js';

export const RADIUS = 80;
const faces = {
  gull: (ctx) => { ink(ctx, ellipse(0, 6, 46, 40), C.gull, 4); ink(ctx, (c) => { c.moveTo(22, 4); c.lineTo(62, 12); c.lineTo(22, 22); c.closePath(); }, C.beak, 4); eye(ctx, 4, -6, 10); },
  fox: (ctx) => { for (const x of [-28, 18]) ink(ctx, (c) => { c.moveTo(x - 12, -20); c.lineTo(x + 4, -60); c.lineTo(x + 18, -20); c.closePath(); }, C.fox, 4); ink(ctx, ellipse(0, 6, 48, 40), C.fox, 4); flat(ctx, ellipse(0, 24, 30, 18), C.foxLight); eye(ctx, -16, -4, 9); eye(ctx, 14, -4, 9); flat(ctx, ellipse(0, 18, 7, 5), C.ink); },
  seal: (ctx) => { ink(ctx, ellipse(0, 6, 50, 42), C.seal, 4); ink(ctx, ellipse(0, 24, 22, 14), C.sealBelly, 4); eye(ctx, -18, -6, 9); eye(ctx, 18, -6, 9); flat(ctx, ellipse(0, 18, 7, 5), C.ink); },
  puffin: (ctx) => { ink(ctx, ellipse(0, 6, 46, 42), C.puffin, 4); flat(ctx, ellipse(0, 10, 32, 26), C.belly); ink(ctx, (c) => { c.moveTo(-14, 10); c.lineTo(14, 10); c.lineTo(0, 40); c.closePath(); }, C.puffinBill, 4); eye(ctx, -14, -4, 8); eye(ctx, 14, -4, 8); },
};

const D = {
  board: (ctx, look) => { ink(ctx, ellipse(0, 0, RADIUS, RADIUS), C.sky); (faces[look.critter] ?? faces.gull)(ctx); },
  post: (ctx) => ink(ctx, (c) => c.rect(-10, 0, 20, 400), C.wood, 5),
};

export default {
  name: 'cutout',
  rig: { parts: [{ name: 'post', parent: 'board', pivot: [0, RADIUS - 10], z: 0 }, { name: 'board', parent: null, pivot: [0, 0], z: 1 }], height: RADIUS * 2 },
  hits: [{ part: 'board', kind: 'circle', x: 0, y: 0, r: RADIUS }],
  anims: {
    idle: { duration: 1, loop: true, keys: [{ t: 0, pose: {} }] },
    hit: { duration: 0.4, loop: false, keys: [{ t: 0, pose: { board: { rot: -0.4, sy: 0.85 } } }, { t: 0.4, pose: {} }] },
  },
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
