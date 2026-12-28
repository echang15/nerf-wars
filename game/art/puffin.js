// A puffin: a short, square-ish seabird with a big striped bill, always in a hurry.
import { PALETTE as C, ink, flat, ellipse } from '../style.js';
import { critterAnims, eye, fish, stars, feathers } from '../artkit.js';
import { drawSprite } from '../assets.js';

const parts = [
  { name: 'footL', parent: 'body', pivot: [-12, 40], z: 0 },
  { name: 'footR', parent: 'body', pivot: [12, 40], z: 0 },
  { name: 'wingBack', parent: 'body', pivot: [-24, -12], z: 1 },
  { name: 'body', parent: null, pivot: [0, -48], z: 2 },
  { name: 'head', parent: 'body', pivot: [6, -46], z: 3 },
  { name: 'wingFront', parent: 'body', pivot: [22, -12], z: 4 },
];

const wingFallback = (ctx) => ink(ctx, (c) => { c.moveTo(0, -4); c.quadraticCurveTo(18, 14, 8, 44); c.quadraticCurveTo(-4, 24, 0, -4); }, C.puffin, 4);

const D = {
  body: (ctx) => {
    if (drawSprite(ctx, 'puffin/body.png', 0, 2, 74)) return;
    ink(ctx, ellipse(0, 0, 34, 44), C.puffin);
    flat(ctx, ellipse(8, 8, 22, 32), C.belly);
  },
  wingBack: (ctx) => {
    if (drawSprite(ctx, 'puffin/wing.png', -2, 20, 28, null, true)) return;
    wingFallback(ctx);
  },
  wingFront: (ctx) => {
    if (drawSprite(ctx, 'puffin/wing.png', 2, 20, 28)) return;
    wingFallback(ctx);
  },
  footL: (ctx) => {
    if (drawSprite(ctx, 'puffin/foot.png', 6, 4, 38)) return;
    ink(ctx, ellipse(4, 0, 16, 7), C.puffinBill, 3);
  },
  footR: (ctx) => {
    if (drawSprite(ctx, 'puffin/foot.png', 6, 4, 38)) return;
    ink(ctx, ellipse(4, 0, 16, 7), C.puffinBill, 3);
  },
  head: (ctx, look) => {
    if (look.carrying) fish(ctx, 44, 18, 42, 1.0);
    if (!drawSprite(ctx, 'puffin/head.png', 14, -4, 88)) {
      ink(ctx, ellipse(0, 0, 28, 26), C.puffin);
      flat(ctx, ellipse(6, 2, 20, 16), C.belly);
      ink(ctx, (c) => { c.moveTo(18, -12); c.quadraticCurveTo(48, -4, 44, 10); c.quadraticCurveTo(34, 16, 18, 12); c.closePath(); }, C.puffinBill, 4);
      ink(ctx, (c) => { c.moveTo(28, -9); c.quadraticCurveTo(32, 2, 28, 13); }, null, 3);
      flat(ctx, (c) => { c.moveTo(18, -12); c.quadraticCurveTo(24, -11, 28, -9); c.quadraticCurveTo(32, 2, 28, 13); c.lineTo(18, 12); c.closePath(); }, C.gold);
      eye(ctx, 6, -4, 6, look.bonked);
    }
    if (look.bonked) { stars(ctx, look.t ?? 0, 34, -28); feathers(ctx, look.t ?? 0, C.puffin); }
  },
};

export default {
  name: 'puffin', critter: true,
  rig: { parts, height: 130 },
  hits: [{ part: 'body', kind: 'circle', x: 0, y: 0, r: 42 }, { part: 'head', kind: 'circle', x: 10, y: 0, r: 30 }],
  anims: critterAnims({ front: ['footL'], back: ['footR'], flap: ['wingFront', 'wingBack'] }),
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
