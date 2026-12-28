// A fox: a lanky orange sneak with a big bushy tail, tiptoeing from tree to tree.
import { PALETTE as C, ink, flat, ellipse } from '../style.js';
import { critterAnims, eye, fish, stars } from '../artkit.js';
import { drawSprite } from '../assets.js';

const parts = [
  { name: 'legBackFar', parent: 'body', pivot: [-34, 18], z: 0 },
  { name: 'legFrontFar', parent: 'body', pivot: [30, 18], z: 0 },
  { name: 'tail', parent: 'body', pivot: [-56, -6], z: 1 },
  { name: 'body', parent: null, pivot: [0, -66], z: 2 },
  { name: 'legBack', parent: 'body', pivot: [-28, 20], z: 3 },
  { name: 'legFront', parent: 'body', pivot: [36, 20], z: 3 },
  { name: 'head', parent: 'body', pivot: [56, -24], z: 4 },
];

const legFallback = (shade) => (ctx) => {
  ink(ctx, (c) => { c.moveTo(-7, 0); c.lineTo(-5, 40); c.lineTo(9, 42); c.lineTo(7, 0); c.closePath(); }, shade, 4);
  flat(ctx, ellipse(2, 42, 9, 5), C.ink);
};

const D = {
  body: (ctx) => {
    if (drawSprite(ctx, 'fox/body.png', 0, 0, 134)) return;
    ink(ctx, ellipse(0, 0, 60, 28), C.fox);
    flat(ctx, ellipse(14, 12, 36, 12), C.foxLight);
  },
  tail: (ctx) => {
    if (drawSprite(ctx, 'fox/tail.png', -48, -14, 114)) return;
    ink(ctx, (c) => { c.moveTo(6, -4); c.bezierCurveTo(-30, -50, -90, -40, -96, -6); c.bezierCurveTo(-80, 16, -30, 18, 6, 8); c.closePath(); }, C.fox);
    ink(ctx, (c) => { c.moveTo(-74, -32); c.bezierCurveTo(-90, -34, -98, -20, -96, -6); c.bezierCurveTo(-90, 6, -78, 8, -70, 4); c.quadraticCurveTo(-64, -14, -74, -32); }, C.foxLight, 4);
  },
  legBackFar: (ctx) => { if (!drawSprite(ctx, 'fox/leg_far.png', 2, 22, 22)) legFallback('#b2541f')(ctx); },
  legFrontFar: (ctx) => { if (!drawSprite(ctx, 'fox/leg_far.png', 2, 22, 22)) legFallback('#b2541f')(ctx); },
  legBack: (ctx) => { if (!drawSprite(ctx, 'fox/leg.png', 2, 22, 23)) legFallback(C.fox)(ctx); },
  legFront: (ctx) => { if (!drawSprite(ctx, 'fox/leg.png', 2, 22, 23)) legFallback(C.fox)(ctx); },
  head: (ctx, look) => {
    if (look.carrying) fish(ctx, 54, 18, 48, 0.3);
    if (!drawSprite(ctx, 'fox/head.png', 16, -14, 102)) {
      for (const x of [-14, 8]) ink(ctx, (c) => { c.moveTo(x - 10, -16); c.lineTo(x, -50); c.lineTo(x + 12, -16); c.closePath(); }, C.fox, 4);
      ink(ctx, (c) => { c.moveTo(-26, -10); c.bezierCurveTo(-20, -30, 20, -30, 30, -8); c.lineTo(60, 4); c.quadraticCurveTo(40, 22, 0, 22); c.quadraticCurveTo(-28, 16, -26, -10); }, C.fox);
      flat(ctx, (c) => { c.moveTo(0, 22); c.quadraticCurveTo(30, 18, 58, 6); c.lineTo(30, 4); c.quadraticCurveTo(10, 10, 0, 22); }, C.foxLight);
      flat(ctx, ellipse(60, 3, 6, 5), C.ink);
      eye(ctx, 10, -8, 7, look.bonked);
      ink(ctx, (c) => { c.moveTo(2, -20); c.lineTo(20, -15); }, null, 3.5);
    }
    if (look.bonked) stars(ctx, look.t ?? 0, 38, -46);
  },
};

export default {
  name: 'fox', critter: true,
  rig: { parts, height: 130 },
  hits: [{ part: 'body', kind: 'capsule', x1: -44, y1: 0, x2: 44, y2: 0, r: 30 }, { part: 'head', kind: 'circle', x: 12, y: -2, r: 30 }],
  anims: critterAnims({ front: ['legFront', 'legBackFar'], back: ['legBack', 'legFrontFar'], tail: 'tail' }),
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
