// Chilly: classic plump black-and-white crocheted penguin buddy with big oval cartoon eyes,
// puffy round white cheeks, bright orange smiling beak, and a jaunty red-and-white pom-pom stocking cap.
import { PALETTE as C, ink, flat, ellipse } from '../style.js';
import { sprite, drawSprite } from '../assets.js';

const parts = [
  { name: 'footL', parent: 'body', pivot: [-34, 82], z: 3 },
  { name: 'footR', parent: 'body', pivot: [34, 82], z: 3 },
  { name: 'flipperL', parent: 'body', pivot: [-58, -28], z: 1 },
  { name: 'flipperR', parent: 'body', pivot: [58, -28], z: 1 },
  { name: 'body', parent: null, pivot: [0, -100], z: 2 },
  { name: 'belly', parent: 'body', pivot: [0, 14], z: 3 },
  { name: 'head', parent: 'body', pivot: [0, -108], z: 4 },
  { name: 'hat', parent: 'head', pivot: [40, -52], z: 5 },
];

const BLACK = '#17161a';
const WHITE = '#f6f4ee';
const ORANGE = '#ff9914';

const hasBodyArt = () => Boolean(sprite('chilly/body.png'));

const D = {
  body: (ctx) => {
    if (drawSprite(ctx, 'chilly/body.png', 0, 2, 162)) return;
    ink(ctx, ellipse(0, 0, 68, 90), BLACK);
  },
  belly: (ctx) => {
    if (hasBodyArt()) return;
    ink(ctx, ellipse(0, 0, 48, 70), WHITE, 4);
  },
  head: (ctx) => {
    if (drawSprite(ctx, 'chilly/head.png', 0, 0, 184)) return;
    ink(ctx, ellipse(0, 0, 66, 64), BLACK);
    ink(ctx, ellipse(-44, 22, 28, 22), WHITE, 4);
    ink(ctx, ellipse(44, 22, 28, 22), WHITE, 4);
    ink(ctx, ellipse(-16, -12, 18, 28), '#fbf3d4', 4);
    ink(ctx, ellipse(16, -12, 18, 28), '#fbf3d4', 4);
    flat(ctx, ellipse(-12, -2, 8, 12), C.ink);
    flat(ctx, ellipse(12, -2, 8, 12), C.ink);
    ink(ctx, ellipse(0, 20, 22, 14), ORANGE, 4);
  },
  hat: (ctx, look) => {
    if (look.noHat) return;
    ctx.save();
    ctx.rotate(0.46);
    if (drawSprite(ctx, 'props/chilly_hat.png', 6, -14, 118)) { ctx.restore(); return; }
    ink(ctx, (c) => { c.moveTo(-42, 6); c.quadraticCurveTo(-8, -54, 48, -44); c.lineTo(34, 6); c.closePath(); }, '#f7f1e3', 5);
    ink(ctx, ellipse(50, -40, 16, 16), '#d41c22', 4);
    ink(ctx, (c) => c.roundRect(-48, -4, 92, 22, 10), '#c9181d', 5);
    ctx.restore();
  },
  flipperL: (ctx) => {
    if (drawSprite(ctx, 'chilly/flipperL.png', -14, 22, 64)) return;
    ink(ctx, ellipse(-14, 22, 16, 28), BLACK, 5);
  },
  flipperR: (ctx) => {
    if (drawSprite(ctx, 'chilly/flipperR.png', 14, 22, 64)) return;
    ink(ctx, ellipse(14, 22, 16, 28), BLACK, 5);
  },
  footL: (ctx) => {
    ctx.save(); ctx.rotate(0.2);
    if (drawSprite(ctx, 'chilly/foot.png', -4, 4, 58)) { ctx.restore(); return; }
    ink(ctx, ellipse(0, 0, 28, 13), ORANGE, 4);
    ctx.restore();
  },
  footR: (ctx) => {
    ctx.save(); ctx.rotate(-0.2);
    if (drawSprite(ctx, 'chilly/foot.png', 4, 4, 58, null, true)) { ctx.restore(); return; }
    ink(ctx, ellipse(0, 0, 28, 13), ORANGE, 4);
    ctx.restore();
  },
};

const stand = { body: {}, head: {}, hat: {}, flipperL: {}, flipperR: {} };

export default {
  name: 'chilly',
  rig: { parts, height: 300 },
  hits: [{ part: 'body', kind: 'circle', x: 0, y: 0, r: 80 }, { part: 'head', kind: 'circle', x: 0, y: 0, r: 66 }],
  anims: {
    idle: { duration: 1.3, loop: true, keys: [
      { t: 0, pose: stand },
      { t: 0.65, pose: { body: { y: -5, sy: 1.03, sx: 0.98 }, head: { rot: 0.05 }, hat: { rot: 0.08 }, flipperL: { rot: 0.1 }, flipperR: { rot: -0.1 } } },
      { t: 1.3, pose: stand }] },
    wave: { duration: 1.5, loop: true, keys: [
      { t: 0, pose: { body: { y: 0, rot: 0.03 }, head: { rot: -0.05 }, hat: { rot: -0.08 }, flipperL: { rot: 0.1 }, flipperR: { rot: -1.6 } } },
      { t: 0.38, pose: { body: { y: -7, rot: -0.02 }, head: { rot: 0.06 }, hat: { rot: 0.12 }, flipperL: { rot: 0.25 }, flipperR: { rot: -2.2 } } },
      { t: 0.75, pose: { body: { y: -2, rot: 0.02 }, head: { rot: -0.04 }, hat: { rot: -0.06 }, flipperL: { rot: 0.12 }, flipperR: { rot: -1.5 } } },
      { t: 1.12, pose: { body: { y: -7, rot: -0.02 }, head: { rot: 0.06 }, hat: { rot: 0.12 }, flipperL: { rot: 0.25 }, flipperR: { rot: -2.2 } } },
      { t: 1.5, pose: { body: { y: 0, rot: 0.03 }, head: { rot: -0.05 }, hat: { rot: -0.08 }, flipperL: { rot: 0.1 }, flipperR: { rot: -1.6 } } }] },
    cheer: { duration: 0.85, loop: true, keys: [
      { t: 0, pose: { body: { sy: 0.86, sx: 1.12, y: 10 }, hat: { rot: -0.12 } } },
      { t: 0.25, pose: { body: { y: -42, sy: 1.1, sx: 0.92 }, flipperL: { rot: 2.2 }, flipperR: { rot: -2.2 }, head: { rot: 0.08 }, hat: { rot: 0.18, y: -4 } } },
      { t: 0.55, pose: { body: { y: -20 }, flipperL: { rot: 1.8 }, flipperR: { rot: -1.8 }, hat: { rot: 0.05 } } },
      { t: 0.85, pose: { body: { sy: 0.86, sx: 1.12, y: 10 }, hat: { rot: -0.12 } } }] },
    eat: { duration: 0.95, loop: true, keys: [
      { t: 0, pose: { body: { y: 0, rot: -0.03 }, head: { rot: -0.1, y: 4 }, hat: { rot: -0.1 }, flipperL: { rot: 0.5 }, flipperR: { rot: -0.2 } } },
      { t: 0.48, pose: { body: { y: -8, rot: 0.03, sy: 1.04 }, head: { rot: 0.07, y: -4 }, hat: { rot: 0.12 }, flipperL: { rot: 1.3 }, flipperR: { rot: -0.6 } } },
      { t: 0.95, pose: { body: { y: 0, rot: -0.03 }, head: { rot: -0.1, y: 4 }, hat: { rot: -0.1 }, flipperL: { rot: 0.5 }, flipperR: { rot: -0.2 } } }] },
  },
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
