// A gull: a plump white bird with grey wings, a yellow beak and a sly look.
import { PALETTE as C, ink, flat, ellipse } from '../style.js';
import { critterAnims, eye, fish, stars, feathers } from '../artkit.js';
import { drawSprite } from '../assets.js';

const parts = [
  { name: 'wingBack', parent: 'body', pivot: [-4, -14], z: 0 },
  { name: 'legL', parent: 'body', pivot: [-8, 26], z: 1 },
  { name: 'legR', parent: 'body', pivot: [10, 26], z: 1 },
  { name: 'tail', parent: 'body', pivot: [-46, -4], z: 1 },
  { name: 'body', parent: null, pivot: [0, -72], z: 2 },
  { name: 'head', parent: 'body', pivot: [40, -26], z: 3 },
  { name: 'wingFront', parent: 'body', pivot: [-4, -12], z: 4 },
];

const wingFallback = (shade) => (ctx) => ink(ctx, (c) => { c.moveTo(0, 0); c.bezierCurveTo(-20, -50, -70, -64, -96, -44); c.bezierCurveTo(-70, -30, -40, -10, 0, 12); c.closePath(); }, shade, 5);

const D = {
  body: (ctx) => {
    if (drawSprite(ctx, 'gull/body.png', -2, -4, 118)) return;
    ink(ctx, ellipse(0, 0, 52, 33, -0.1), C.gull);
  },
  tail: (ctx) => {
    if (drawSprite(ctx, 'gull/tail.png', -18, 4, 52)) return;
    ink(ctx, (c) => { c.moveTo(6, -10); c.lineTo(-30, -18); c.lineTo(-26, 2); c.lineTo(-32, 14); c.lineTo(6, 10); c.closePath(); }, C.gull, 4);
  },
  wingBack: (ctx) => {
    ctx.save();
    ctx.globalAlpha = 0.85;
    if (drawSprite(ctx, 'gull/wing.png', -44, -26, 108)) { ctx.restore(); return; }
    ctx.restore();
    wingFallback(C.gullWing)(ctx);
  },
  wingFront: (ctx) => {
    if (drawSprite(ctx, 'gull/wing.png', -46, -24, 116)) return;
    wingFallback(C.gullWing)(ctx);
  },
  legL: (ctx) => {
    if (drawSprite(ctx, 'gull/leg.png', 4, 18, 28)) return;
    leg(ctx);
  },
  legR: (ctx) => {
    if (drawSprite(ctx, 'gull/leg.png', 4, 18, 28)) return;
    leg(ctx);
  },
  head: (ctx, look) => {
    if (look.carrying) fish(ctx, 48, 16, 46, 1.15);
    if (!drawSprite(ctx, 'gull/head.png', 10, -4, 78)) {
      ink(ctx, ellipse(0, 0, 25, 23), C.gull);
      ink(ctx, (c) => { c.moveTo(18, -2); c.lineTo(52, 4); c.quadraticCurveTo(44, 10, 18, 10); c.closePath(); }, C.beak, 4);
      flat(ctx, ellipse(46, 7, 3, 3), C.red);
      eye(ctx, 6, -6, 7, look.bonked);
      ink(ctx, (c) => { c.moveTo(-2, -16); c.lineTo(16, -12); }, null, 4);
    }
    if (look.bonked) { stars(ctx, look.t ?? 0, 36, -28); feathers(ctx, look.t ?? 0, C.gull); }
  },
};

function leg(ctx) {
  ink(ctx, (c) => { c.moveTo(0, 0); c.lineTo(0, 22); c.lineTo(12, 26); }, null, 5);
  ctx.strokeStyle = C.beak; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 22); ctx.lineTo(12, 26); ctx.stroke();
}

export default {
  name: 'gull', critter: true,
  rig: { parts, height: 140 },
  hits: [{ part: 'body', kind: 'circle', x: 0, y: 0, r: 46 }, { part: 'head', kind: 'circle', x: 8, y: 0, r: 26 }],
  anims: critterAnims({ front: ['legL'], back: ['legR'], flap: ['wingFront', 'wingBack'], tail: 'tail' }),
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
