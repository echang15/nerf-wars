// The boss: a big, pompous pelican with an enormous bill and a pouch that can hold a whole pile of fish. Takes five hits.
import { PALETTE as C, ink, ellipse } from '../style.js';
import { critterAnims, eye, fish, stars, feathers, sweat } from '../artkit.js';
import { drawSprite } from '../assets.js';

const parts = [
  { name: 'wingBack', parent: 'body', pivot: [-10, -30], z: 0 },
  { name: 'legL', parent: 'body', pivot: [-16, 50], z: 1 },
  { name: 'legR', parent: 'body', pivot: [18, 50], z: 1 },
  { name: 'body', parent: null, pivot: [0, -116], z: 2 },
  { name: 'neck', parent: 'body', pivot: [50, -36], z: 3 },
  { name: 'head', parent: 'neck', pivot: [10, -58], z: 4 },
  { name: 'wingFront', parent: 'body', pivot: [-10, -26], z: 5 },
];

const wingFallback = (ctx) => ink(ctx, (c) => { c.moveTo(20, 0); c.bezierCurveTo(-10, -40, -100, -30, -120, 10); c.bezierCurveTo(-80, 30, -30, 40, 20, 24); c.closePath(); }, '#d8cfbd');

const D = {
  body: (ctx) => {
    if (drawSprite(ctx, 'pelican/body.png', -6, 0, 184)) return;
    ink(ctx, ellipse(0, 0, 78, 58, -0.15), C.pelican);
  },
  wingBack: (ctx) => {
    ctx.save();
    ctx.globalAlpha = 0.85;
    if (drawSprite(ctx, 'pelican/wing.png', -54, 8, 150)) { ctx.restore(); return; }
    ctx.restore();
    wingFallback(ctx);
  },
  wingFront: (ctx) => {
    if (drawSprite(ctx, 'pelican/wing.png', -58, 12, 160)) return;
    wingFallback(ctx);
  },
  neck: (ctx) => {
    if (drawSprite(ctx, 'pelican/neck.png', 10, -28, 48)) return;
    ink(ctx, (c) => { c.moveTo(-14, 10); c.quadraticCurveTo(-10, -40, 4, -62); c.lineTo(24, -56); c.quadraticCurveTo(10, -30, 16, 10); c.closePath(); }, C.pelican, 5);
  },
  legL: (ctx) => { if (!drawSprite(ctx, 'pelican/leg.png', 8, 34, 44)) leg(ctx); },
  legR: (ctx) => { if (!drawSprite(ctx, 'pelican/leg.png', 8, 34, 44)) leg(ctx); },
  head: (ctx, look) => {
    if (look.carrying) for (let i = 0; i < 3; i++) fish(ctx, 56 + i * 20, 2 + (i % 2) * 6, 34, -0.35 + 0.25 * i);
    if (!drawSprite(ctx, 'pelican/head.png', 56, 8, 174)) {
      ink(ctx, (c) => { c.moveTo(14, 6); c.quadraticCurveTo(60, 60, 120, 18); c.lineTo(126, 6); c.closePath(); }, C.pelicanPouch, 5);
      ink(ctx, (c) => { c.moveTo(14, -6); c.lineTo(132, 2); c.lineTo(126, 8); c.lineTo(14, 8); c.closePath(); }, C.beak, 5);
      ink(ctx, ellipse(0, 0, 26, 24), C.pelican);
      eye(ctx, 4, -6, 8, look.bonked);
      ink(ctx, (c) => { c.moveTo(-6, -18); c.lineTo(14, -14); }, null, 4);
    }
    if ((look.hp ?? 5) <= 2) sweat(ctx, -26, -22, look.t ?? 0);
    if (look.bonked) { stars(ctx, look.t ?? 0, 46, -34); feathers(ctx, look.t ?? 0, C.pelican); }
  },
};

function leg(ctx) {
  ctx.strokeStyle = C.ink; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 64); ctx.stroke();
  ctx.strokeStyle = C.beak; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 64); ctx.stroke();
  ink(ctx, ellipse(10, 66, 18, 7), C.beak, 4);
}

export default {
  name: 'pelican', critter: true,
  rig: { parts, height: 240 },
  hits: [{ part: 'body', kind: 'circle', x: 0, y: 0, r: 70 }, { part: 'head', kind: 'capsule', x1: 0, y1: 0, x2: 110, y2: 12, r: 26 }],
  anims: critterAnims({ head: 'neck', front: ['legL'], back: ['legR'], flap: ['wingFront', 'wingBack'] }),
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
