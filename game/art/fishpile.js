// Penpen's fish: a wooden oak barrel bucket with riveted iron bands and crocheted fish nestled inside it.
import { PALETTE as C, ink, flat } from '../style.js';
import { fish } from '../artkit.js';
import { drawSprite } from '../assets.js';

// Fish slots arranged back-to-front nestled deep inside the bucket opening (no stray tails outside the rim).
const SLOTS = [
  // Back row (peeking up inside the dark hollow)
  [-34, -46, -1.12],
  [34, -46, -2.02],
  [0, -58, -1.57],
  [-18, -56, -1.35],
  [18, -56, -1.79],
  // Front row (tucked closer to the front rim, clipped cleanly behind the curved wooden lip)
  [-44, -38, -0.96],
  [44, -38, -2.18],
  [-24, -44, -1.24],
  [24, -44, -1.90],
  [0, -48, -1.57],
];

function drawBucketFallback(ctx) {
  ink(ctx, (c) => { c.moveTo(-80, -56); c.lineTo(80, -56); c.lineTo(64, 70); c.lineTo(-64, 70); c.closePath(); }, C.bucket);
  flat(ctx, (c) => { c.rect(-74, -22, 148, 12); c.rect(-68, 28, 136, 12); }, C.bucketShade);
  ink(ctx, (c) => { c.ellipse(0, -56, 80, 18, 0, 0, Math.PI); }, null, 7);
}

const D = {
  // Back layer: full bucket sprite provides the back rim and dark brown hollow behind the fish.
  bucket: (ctx) => {
    if (drawSprite(ctx, 'props/bucket.png', 0, 8, 178)) return;
    ink(ctx, (c) => { c.ellipse(0, -56, 80, 18, 0, 0, Math.PI * 2); }, '#4a2c14');
    drawBucketFallback(ctx);
  },
  // Middle layer: fish sit inside the hollow, in front of the back rim and behind the front lip.
  fish: (ctx, look) => {
    const n = Math.max(0, Math.min(10, look.fish ?? 10));
    for (let i = 0; i < n; i++) {
      const [x, y, r] = SLOTS[i];
      fish(ctx, x, y, 64, r);
    }
  },
  // Front layer: clips bucket.png along the inner front-rim curve so the wooden lip & barrel sit in front of the fish.
  bucketFront: (ctx) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-110, -58);
    ctx.lineTo(-82, -58);
    ctx.ellipse(0, -58, 82, 18.5, 0, Math.PI, 0, true);
    ctx.lineTo(110, -58);
    ctx.lineTo(110, 120);
    ctx.lineTo(-110, 120);
    ctx.closePath();
    ctx.clip();
    if (!drawSprite(ctx, 'props/bucket.png', 0, 8, 178)) drawBucketFallback(ctx);
    ctx.restore();
  },
};

export default {
  name: 'fishpile',
  rig: {
    parts: [
      { name: 'bucket', parent: null, pivot: [0, -70], z: 0 },
      { name: 'fish', parent: 'bucket', pivot: [0, -8], z: 1 },
      { name: 'bucketFront', parent: 'bucket', pivot: [0, 0], z: 2 },
    ],
    height: 150,
  },
  hits: [],
  anims: {
    idle: { duration: 1, loop: true, keys: [{ t: 0, pose: {} }] },
    jostle: { duration: 0.4, loop: false, keys: [{ t: 0, pose: { bucket: { rot: 0.1 } } }, { t: 0.15, pose: { bucket: { rot: -0.08 } } }, { t: 0.4, pose: {} }] },
  },
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
