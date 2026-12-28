// A seal: a round brown sausage with whiskers and a big innocent grin, who pops up through holes in the ice.
import { PALETTE as C, ink, flat, ellipse } from '../style.js';
import { critterAnims, eye, fish, stars } from '../artkit.js';

const parts = [
  { name: 'tail', parent: 'body', pivot: [-70, 22], z: 0 },
  { name: 'flipperBack', parent: 'body', pivot: [10, 26], z: 1 },
  { name: 'body', parent: null, pivot: [0, -46], z: 2 },
  { name: 'head', parent: 'body', pivot: [56, -30], z: 3 },
  { name: 'flipperFront', parent: 'body', pivot: [24, 22], z: 4 },
];

const flipper = (ctx) => ink(ctx, (c) => { c.moveTo(0, -6); c.quadraticCurveTo(20, 4, 26, 24); c.quadraticCurveTo(8, 20, -4, 8); c.closePath(); }, C.seal, 4);

const D = {
  body: (ctx) => { ink(ctx, (c) => { c.moveTo(-80, 24); c.bezierCurveTo(-60, -40, 40, -56, 70, -8); c.bezierCurveTo(78, 22, 40, 44, -10, 42); c.quadraticCurveTo(-60, 40, -80, 24); }, C.seal); flat(ctx, ellipse(16, 22, 44, 16, -0.15), C.sealBelly); },
  tail: (ctx) => ink(ctx, (c) => { c.moveTo(8, -6); c.lineTo(-26, -20); c.quadraticCurveTo(-18, 0, -28, 16); c.lineTo(8, 8); c.closePath(); }, C.seal, 4),
  flipperBack: flipper, flipperFront: flipper,
  head: (ctx, look) => {
    ink(ctx, ellipse(0, 0, 34, 30), C.seal);
    ink(ctx, ellipse(22, 10, 16, 12), C.sealBelly, 4);
    flat(ctx, ellipse(30, 4, 6, 4.5), C.ink);
    ink(ctx, (c) => { for (const dy of [-4, 4, 12]) { c.moveTo(30, 12); c.lineTo(52, 12 + dy * 1.6); } }, null, 2.5);
    ink(ctx, (c) => { c.moveTo(12, 18); c.quadraticCurveTo(22, 26, 32, 18); }, null, 3);
    eye(ctx, 4, -10, 8, look.bonked);
    if (look.carrying) fish(ctx, 26, 26, 48, 0.2);
    if (look.bonked) stars(ctx, look.t ?? 0, 40, -30);
  },
};

export default {
  name: 'seal', critter: true,
  rig: { parts, height: 110 },
  hits: [{ part: 'body', kind: 'capsule', x1: -60, y1: 10, x2: 50, y2: -4, r: 36 }, { part: 'head', kind: 'circle', x: 6, y: 0, r: 34 }],
  anims: critterAnims({ front: ['flipperFront'], back: ['flipperBack'], tail: 'tail' }),
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
