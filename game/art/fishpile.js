// Penpen's fish: a wooden bucket with as many fish as are left (look.fish, 0-10) sticking out of it.
import { PALETTE as C, ink, flat } from '../style.js';
import { fish } from '../artkit.js';

const SLOTS = [[-50, -18, -0.9], [50, -18, -2.2], [-26, -30, -1.2], [26, -30, -1.9], [0, -40, -1.57], [-60, -6, -0.6], [60, -6, -2.5], [-12, -48, -1.4], [12, -48, -1.75], [0, -22, -1.57]];

const D = {
  fish: (ctx, look) => { const n = Math.max(0, Math.min(10, look.fish ?? 10)); for (let i = 0; i < n; i++) { const [x, y, r] = SLOTS[i]; fish(ctx, x, y, 58, r); } },
  bucket: (ctx) => {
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
