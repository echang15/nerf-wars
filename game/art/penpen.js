// Penpen: a plump hand-crocheted baby penguin stuffie with a jet-black forehead cap, warm heather-grey body,
// wide-set button eyes, chunky butterscotch beak and stubby rounded pad feet.
import { PALETTE as C, ink, flat, ellipse } from '../style.js';
import { sprite, drawSprite } from '../assets.js';

const parts = [
  { name: 'footL', parent: 'body', pivot: [-34, 82], z: 3 },
  { name: 'footR', parent: 'body', pivot: [34, 82], z: 3 },
  { name: 'flipperL', parent: 'body', pivot: [-58, -28], z: 1 },
  { name: 'flipperR', parent: 'body', pivot: [58, -28], z: 1 },
  { name: 'body', parent: null, pivot: [0, -100], z: 2 },
  { name: 'belly', parent: 'body', pivot: [0, 14], z: 3 },
  { name: 'scarf', parent: 'body', pivot: [0, -66], z: 5 },
  { name: 'head', parent: 'body', pivot: [0, -108], z: 4 },
  { name: 'eyeL', parent: 'head', pivot: [-42, 4], z: 6 },
  { name: 'eyeR', parent: 'head', pivot: [42, 4], z: 6 },
  { name: 'beak', parent: 'head', pivot: [0, 8], z: 7 },
];

const GREY = '#9a9c99';
const CREAM = '#f5e6c8';
const TAN = '#e2a357';
const CAP = '#171416';

const hasBodyArt = () => Boolean(sprite('penpen/body.png'));
const hasHeadArt = () => Boolean(sprite('penpen/head.png'));

const D = {
  body: (ctx) => {
    if (drawSprite(ctx, 'penpen/body.png', 0, 2, 160)) return;
    ink(ctx, ellipse(0, 0, 68, 90), GREY);
  },
  belly: (ctx) => {
    if (hasBodyArt()) return;
    ink(ctx, ellipse(0, 0, 46, 68), CREAM, 4);
  },
  head: (ctx, look) => {
    const imgPath = look.worried ? 'penpen/head_worried.png' : 'penpen/head.png';
    if (drawSprite(ctx, imgPath, look.worried ? 16 : 0, -2, look.worried ? 186 : 152)) return;
    ink(ctx, ellipse(0, 0, 66, 64), CREAM);
    flat(ctx, (c) => {
      c.moveTo(-54, -22); c.quadraticCurveTo(0, -82, 54, -22);
      c.lineTo(36, -42); c.lineTo(22, 4); c.lineTo(-22, 4); c.lineTo(-36, -42); c.closePath();
    }, CAP);
  },
  eyeL: (ctx, look) => { if (!hasHeadArt()) eye(ctx, look, -1); },
  eyeR: (ctx, look) => { if (!hasHeadArt()) eye(ctx, look, 1); },
  beak: (ctx) => {
    if (hasHeadArt()) return;
    ink(ctx, ellipse(0, 0, 24, 13), TAN, 4);
  },
  flipperL: (ctx) => {
    if (drawSprite(ctx, 'penpen/flipperL.png', -14, 22, 62)) return;
    flipper(ctx, -1);
  },
  flipperR: (ctx) => {
    if (drawSprite(ctx, 'penpen/flipperR.png', 14, 22, 62)) return;
    flipper(ctx, 1);
  },
  footL: (ctx) => {
    ctx.save(); ctx.rotate(0.2);
    if (drawSprite(ctx, 'penpen/foot.png', -4, 4, 58)) { ctx.restore(); return; }
    ink(ctx, ellipse(0, 0, 28, 13), TAN, 4);
    ctx.restore();
  },
  footR: (ctx) => {
    ctx.save(); ctx.rotate(-0.2);
    if (drawSprite(ctx, 'penpen/foot.png', 4, 4, 58, null, true)) { ctx.restore(); return; }
    ink(ctx, ellipse(0, 0, 28, 13), TAN, 4);
    ctx.restore();
  },
  scarf: (ctx) => {
    if (hasBodyArt()) return;
    // The stuffie wears no scarf; subtle knitted neck stitch line for headless fallback
    ctx.strokeStyle = '#8a867e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-28, 0); ctx.quadraticCurveTo(0, 8, 28, 0); ctx.stroke();
  },
};

function eye(ctx, look, side) {
  if (look.worried) {
    ink(ctx, ellipse(0, 0, 10, 10), '#ffffff', 3);
    flat(ctx, ellipse(side * 1, 0, 5, 5), C.ink);
  } else {
    ink(ctx, ellipse(0, 0, 7, 7), C.ink, 2);
    flat(ctx, ellipse(-2, -2, 2.2, 2.2), '#ffffff');
  }
}

function flipper(ctx, side) {
  ink(ctx, (c) => { c.moveTo(0, -4); c.bezierCurveTo(side * 24, 4, side * 28, 38, side * 14, 54); c.bezierCurveTo(side * 4, 44, -side * 4, 22, 0, -4); }, GREY, 5);
}

const stand = { body: {}, head: {}, flipperL: {}, flipperR: {} };

export default {
  name: 'penpen',
  rig: { parts, height: 300 },
  hits: [{ part: 'body', kind: 'circle', x: 0, y: 0, r: 80 }, { part: 'head', kind: 'circle', x: 0, y: 0, r: 64 }],
  anims: {
    idle: { duration: 1.2, loop: true, keys: [
      { t: 0, pose: stand },
      { t: 0.6, pose: { body: { y: -4, sy: 1.03, sx: 0.98 }, head: { rot: 0.04 }, flipperL: { rot: 0.08 }, flipperR: { rot: -0.08 } } },
      { t: 1.2, pose: stand }] },
    cheer: { duration: 0.8, loop: false, keys: [
      { t: 0, pose: { body: { sy: 0.85, sx: 1.12, y: 10 } } },
      { t: 0.2, pose: { body: { y: -50, sy: 1.12, sx: 0.92 }, flipperL: { rot: 2.3 }, flipperR: { rot: -2.3 }, head: { rot: -0.1 } } },
      { t: 0.5, pose: { body: { y: -30 }, flipperL: { rot: 2.0 }, flipperR: { rot: -2.0 } } },
      { t: 0.8, pose: stand }] },
    duck: { duration: 0.25, loop: false, keys: [
      { t: 0, pose: stand },
      { t: 0.25, pose: { body: { y: 70, sy: 0.75, sx: 1.15 }, head: { y: 20 }, flipperL: { rot: 0.6 }, flipperR: { rot: -0.6 } } }] },
    popUp: { duration: 0.3, loop: false, keys: [
      { t: 0, pose: { body: { y: 70, sy: 0.75, sx: 1.15 }, head: { y: 20 } } },
      { t: 0.15, pose: { body: { y: -16, sy: 1.1, sx: 0.94 } } },
      { t: 0.3, pose: stand }] },
    worried: { duration: 0.6, loop: true, keys: [
      { t: 0, pose: { body: { rot: -0.04 }, flipperL: { rot: -0.4 }, flipperR: { rot: 0.4 } } },
      { t: 0.3, pose: { body: { rot: 0.04 }, flipperL: { rot: -0.6 }, flipperR: { rot: 0.6 } } },
      { t: 0.6, pose: { body: { rot: -0.04 }, flipperL: { rot: -0.4 }, flipperR: { rot: 0.4 } } }] },
  },
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
