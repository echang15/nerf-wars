// Penpen's fish: a wooden oak barrel bucket with riveted iron bands and glossy fish sticking out of it.
import { PALETTE as C, ink, flat } from '../style.js';
import { fish } from '../artkit.js';
import { drawSprite } from '../assets.js';

const SLOTS = [[-46, -68, -0.95], [46, -68, -2.18], [-24, -80, -1.2], [24, -80, -1.94], [0, -88, -1.57], [-54, -56, -0.7], [54, -56, -2.44], [-12, -94, -1.42], [12, -94, -1.72], [0, -72, -1.57]];

const D = {
  fish: (ctx, look) => {
    const n = Math.max(0, Math.min(10, look.fish ?? 10));
    for (let i = 0; i < n; i++) {
      const [x, y, r] = SLOTS[i];
      fish(ctx, x, y, 66, r);
    }
  },
  bucket: (ctx) => {
    if (drawSprite(ctx, 'props/bucket.png', 0, 8, 178)) return;
    ink(ctx, (c) => { c.moveTo(-80, -10); c.lineTo(80, -10); c.lineTo(64, 70); c.lineTo(-64, 70); c.closePath(); }, C.bucket);
    flat(ctx, (c) => { c.rect(-74, 14, 148, 10); c.rect(-68, 44, 136, 10); }, C.bucketShade);
    ink(ctx, (c) => { c.moveTo(-80, -10); c.lineTo(80, -10); }, null, 8);
  },
};

export default {
  name: 'fishpile',
  rig: { parts: [{ name: 'fish', parent: 'bucket', pivot: [0, -8], z: 0 }, { name: 'bucket', parent: null, pivot: [0, -70], z: 1 }], height: 150 },
  hits: [],
  anims: {
    idle: { duration: 1, loop: true, keys: [{ t: 0, pose: {} }] },
    jostle: { duration: 0.4, loop: false, keys: [{ t: 0, pose: { bucket: { rot: 0.1 } } }, { t: 0.15, pose: { bucket: { rot: -0.08 } } }, { t: 0.4, pose: {} }] },
  },
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
