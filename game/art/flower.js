// Flower: Penpen's hand-crocheted girl penguin friend with slate-heather grey yarn,
// bright cream face & belly, dainty lashes, and a fluffy pastel-pink crocheted flower on her head.
import { PALETTE as C, ink, flat, ellipse } from '../style.js';
import { sprite, drawSprite } from '../assets.js';

const parts = [
  { name: 'footL', parent: 'body', pivot: [-34, 82], z: 3 },
  { name: 'footR', parent: 'body', pivot: [34, 82], z: 3 },
  { name: 'flipperL', parent: 'body', pivot: [-56, -24], z: 1 },
  { name: 'flipperR', parent: 'body', pivot: [56, -24], z: 1 },
  { name: 'body', parent: null, pivot: [0, -100], z: 2 },
  { name: 'belly', parent: 'body', pivot: [0, 14], z: 3 },
  { name: 'head', parent: 'body', pivot: [0, -108], z: 4 },
];

const GREY = '#6e7378';
const CREAM = '#faf4e8';
const TAN = '#dfa35b';
const PINK = '#f8b7c9';

const hasBodyArt = () => Boolean(sprite('flower/body.png'));

const D = {
  body: (ctx) => {
    if (drawSprite(ctx, 'flower/body.png', 0, 2, 160)) return;
    ink(ctx, ellipse(0, 0, 68, 90), GREY);
  },
  belly: (ctx) => {
    if (hasBodyArt()) return;
    ink(ctx, ellipse(0, 0, 46, 68), CREAM, 4);
  },
  head: (ctx) => {
    if (drawSprite(ctx, 'flower/head.png', -11, -13, 174)) return;
    ink(ctx, ellipse(0, 0, 66, 64), CREAM);
    flat(ctx, (c) => {
      c.moveTo(-54, -22); c.quadraticCurveTo(0, -82, 54, -22);
      c.lineTo(36, -42); c.lineTo(22, 4); c.lineTo(-22, 4); c.lineTo(-36, -42); c.closePath();
    }, '#171416');
    ink(ctx, ellipse(-42, 4, 7, 7), C.ink, 2);
    ink(ctx, ellipse(42, 4, 7, 7), C.ink, 2);
    ink(ctx, ellipse(0, 8, 24, 13), TAN, 4);
    ink(ctx, ellipse(-48, -42, 18, 18), PINK, 4);
  },
  flipperL: (ctx) => {
    if (drawSprite(ctx, 'flower/flipperL.png', -22, 2, 66)) return;
    ink(ctx, ellipse(-16, 4, 24, 14), GREY, 5);
  },
  flipperR: (ctx) => {
    if (drawSprite(ctx, 'flower/flipperR.png', 22, 2, 66)) return;
    ink(ctx, ellipse(16, 4, 24, 14), GREY, 5);
  },
  footL: (ctx) => {
    ctx.save(); ctx.rotate(0.2);
    if (drawSprite(ctx, 'flower/foot.png', -4, 4, 58)) { ctx.restore(); return; }
    ink(ctx, ellipse(0, 0, 28, 13), TAN, 4);
    ctx.restore();
  },
  footR: (ctx) => {
    ctx.save(); ctx.rotate(-0.2);
    if (drawSprite(ctx, 'flower/foot.png', 4, 4, 58, null, true)) { ctx.restore(); return; }
    ink(ctx, ellipse(0, 0, 28, 13), TAN, 4);
    ctx.restore();
  },
};

const stand = { body: {}, head: {}, flipperL: {}, flipperR: {} };

export default {
  name: 'flower',
  rig: { parts, height: 300 },
  hits: [{ part: 'body', kind: 'circle', x: 0, y: 0, r: 80 }, { part: 'head', kind: 'circle', x: 0, y: 0, r: 64 }],
  anims: {
    idle: { duration: 1.4, loop: true, keys: [
      { t: 0, pose: stand },
      { t: 0.7, pose: { body: { y: -5, sy: 1.03, sx: 0.98 }, head: { rot: -0.05 }, flipperL: { rot: 0.16 }, flipperR: { rot: -0.16 } } },
      { t: 1.4, pose: stand }] },
    wave: { duration: 1.6, loop: true, keys: [
      { t: 0, pose: { body: { y: 0, rot: -0.03 }, head: { rot: 0.05 }, flipperL: { rot: 0.35 }, flipperR: { rot: -0.1 } } },
      { t: 0.4, pose: { body: { y: -7, rot: 0.02 }, head: { rot: -0.06 }, flipperL: { rot: 0.75 }, flipperR: { rot: -0.2 } } },
      { t: 0.8, pose: { body: { y: -2, rot: -0.02 }, head: { rot: 0.05 }, flipperL: { rot: 0.30 }, flipperR: { rot: -0.1 } } },
      { t: 1.2, pose: { body: { y: -6, rot: 0.02 }, head: { rot: -0.05 }, flipperL: { rot: 0.75 }, flipperR: { rot: -0.2 } } },
      { t: 1.6, pose: { body: { y: 0, rot: -0.03 }, head: { rot: 0.05 }, flipperL: { rot: 0.35 }, flipperR: { rot: -0.1 } } }] },
    cheer: { duration: 0.8, loop: true, keys: [
      { t: 0, pose: { body: { sy: 0.88, sx: 1.1, y: 8 } } },
      { t: 0.25, pose: { body: { y: -38, sy: 1.1, sx: 0.93 }, flipperL: { rot: 0.95 }, flipperR: { rot: -0.95 }, head: { rot: -0.08 } } },
      { t: 0.55, pose: { body: { y: -18 }, flipperL: { rot: 0.65 }, flipperR: { rot: -0.65 }, head: { rot: 0.06 } } },
      { t: 0.8, pose: { body: { sy: 0.88, sx: 1.1, y: 8 } } }] },
    eat: { duration: 0.9, loop: true, keys: [
      { t: 0, pose: { body: { y: 0, rot: 0.03 }, head: { rot: 0.12, y: 4 }, flipperL: { rot: -0.15 }, flipperR: { rot: 0.25 } } },
      { t: 0.45, pose: { body: { y: -8, rot: -0.03, sy: 1.04 }, head: { rot: -0.06, y: -4 }, flipperL: { rot: 0.4 }, flipperR: { rot: -0.3 } } },
      { t: 0.9, pose: { body: { y: 0, rot: 0.03 }, head: { rot: 0.12, y: 4 }, flipperL: { rot: -0.15 }, flipperR: { rot: 0.25 } } }] },
  },
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
