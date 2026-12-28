// Penpen: a round little penguin with an oversized head, a tuft of three feathers and a red knit scarf. An original design.
import { PALETTE as C, ink, flat, ellipse } from '../style.js';
import { sprite, drawSprite } from '../assets.js';

const parts = [
  { name: 'footL', parent: 'body', pivot: [-32, 82], z: 0 },
  { name: 'footR', parent: 'body', pivot: [32, 82], z: 0 },
  { name: 'flipperL', parent: 'body', pivot: [-60, -28], z: 1 },
  { name: 'flipperR', parent: 'body', pivot: [60, -28], z: 1 },
  { name: 'body', parent: null, pivot: [0, -100], z: 2 },
  { name: 'belly', parent: 'body', pivot: [0, 14], z: 3 },
  { name: 'scarf', parent: 'body', pivot: [0, -66], z: 5 },
  { name: 'head', parent: 'body', pivot: [0, -112], z: 4 },
  { name: 'eyeL', parent: 'head', pivot: [-24, -6], z: 6 },
  { name: 'eyeR', parent: 'head', pivot: [24, -6], z: 6 },
  { name: 'beak', parent: 'head', pivot: [0, 20], z: 7 },
];

const hasBodyArt = () => Boolean(sprite('penpen/body.png'));
const hasHeadArt = () => Boolean(sprite('penpen/head.png'));

const D = {
  body: (ctx) => {
    if (drawSprite(ctx, 'penpen/body.png', 2, 2, 168)) return;
    ink(ctx, ellipse(0, 0, 68, 90), C.penguin);
  },
  belly: (ctx) => {
    if (hasBodyArt()) return;
    ink(ctx, ellipse(0, 0, 46, 64), C.belly, 4);
  },
  head: (ctx, look) => {
    const imgPath = look.worried ? 'penpen/head_worried.png' : 'penpen/head.png';
    if (drawSprite(ctx, imgPath, look.worried ? 8 : 0, -6, look.worried ? 174 : 162)) return;
    ink(ctx, (c) => { c.moveTo(-6, -64); c.quadraticCurveTo(-14, -92, -2, -96); c.moveTo(4, -64); c.quadraticCurveTo(6, -98, 20, -94); c.moveTo(12, -62); c.quadraticCurveTo(30, -84, 40, -74); }, null, 6);
    ink(ctx, ellipse(0, 0, 66, 64), C.penguin);
    flat(ctx, (c) => { c.moveTo(-50, 4); c.bezierCurveTo(-48, -36, -10, -30, 0, -14); c.bezierCurveTo(10, -30, 48, -36, 50, 4); c.bezierCurveTo(44, 46, -44, 46, -50, 4); }, C.belly);
  },
  eyeL: (ctx, look) => { if (!hasHeadArt()) eye(ctx, look, -1); },
  eyeR: (ctx, look) => { if (!hasHeadArt()) eye(ctx, look, 1); },
  beak: (ctx) => {
    if (hasHeadArt()) return;
    ink(ctx, (c) => { c.moveTo(-16, -4); c.quadraticCurveTo(0, -12, 16, -4); c.quadraticCurveTo(4, 18, 0, 20); c.quadraticCurveTo(-4, 18, -16, -4); }, C.beak, 4);
  },
  flipperL: (ctx) => {
    if (drawSprite(ctx, 'penpen/flipperL.png', -20, 32, 76)) return;
    flipper(ctx, -1);
  },
  flipperR: (ctx) => {
    if (drawSprite(ctx, 'penpen/flipperR.png', 20, 32, 76)) return;
    flipper(ctx, 1);
  },
  footL: (ctx) => {
    if (drawSprite(ctx, 'penpen/foot.png', -4, 4, 62)) return;
    ink(ctx, ellipse(0, 0, 30, 12), C.beak, 4);
  },
  footR: (ctx) => {
    if (drawSprite(ctx, 'penpen/foot.png', 4, 4, 62, null, true)) return;
    ink(ctx, ellipse(0, 0, 30, 12), C.beak, 4);
  },
  scarf: (ctx) => {
    if (hasBodyArt()) return;
    ink(ctx, (c) => { c.moveTo(-58, -8); c.quadraticCurveTo(0, 14, 58, -8); c.lineTo(56, 14); c.quadraticCurveTo(0, 34, -56, 14); c.closePath(); }, C.scarf, 5);
    ink(ctx, (c) => { c.moveTo(22, 14); c.lineTo(40, 64); c.lineTo(18, 66); c.lineTo(8, 18); c.closePath(); }, C.scarf, 5);
    flat(ctx, (c) => { for (const x of [-36, -14, 8, 30]) c.rect(x, 2, 8, 12); }, C.scarfShade);
  },
};

function eye(ctx, look, side) {
  ink(ctx, ellipse(0, 0, 15, 21), '#ffffff', 4);
  const k = look.worried ? -6 : 0;
  flat(ctx, ellipse(side * 2, 4 + k, 7, 10), C.ink);
  flat(ctx, ellipse(side * 2 + 3, -1 + k, 2.5, 3.5), '#ffffff');
}

function flipper(ctx, side) {
  ink(ctx, (c) => { c.moveTo(0, -6); c.bezierCurveTo(side * 30, 0, side * 34, 50, side * 18, 76); c.bezierCurveTo(side * 6, 60, -side * 4, 30, 0, -6); }, C.penguin, 5);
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
