// The snowbank Penpen ducks behind to reload. It rises across the bottom of the picture.
import { PALETTE as C, ink, flat } from '../style.js';
import { sprite } from '../assets.js';

const D = {
  bank: (ctx) => {
    const img = sprite('props/snowbank.png');
    if (img) {
      // Span comfortably wider than the 1600px stage and extend down below the reload area
      const w = 1840, h = 440;
      ctx.drawImage(img, -w / 2, -135, w, h);
      return;
    }
    ink(ctx, (c) => { c.moveTo(-900, 260); c.lineTo(-900, 40); c.bezierCurveTo(-700, -40, -500, 20, -300, -20); c.bezierCurveTo(-100, -60, 100, 0, 300, -30); c.bezierCurveTo(500, -60, 700, 10, 900, -10); c.lineTo(900, 260); c.closePath(); }, C.snow, 8);
    flat(ctx, (c) => { c.moveTo(-900, 200); c.bezierCurveTo(-400, 140, 400, 170, 900, 130); c.lineTo(900, 260); c.lineTo(-900, 260); c.closePath(); }, C.snowShade);
  },
};

export default {
  name: 'snowbank',
  rig: { parts: [{ name: 'bank', parent: null, pivot: [0, 0], z: 0 }], height: 260 },
  hits: [],
  anims: {
    idle: { duration: 1, loop: true, keys: [{ t: 0, pose: {} }] },
    rise: { duration: 0.25, loop: false, keys: [{ t: 0, pose: { bank: { y: 300 } } }, { t: 0.18, pose: { bank: { y: -20, sy: 1.08 } } }, { t: 0.25, pose: {} }] },
    fall: { duration: 0.25, loop: false, keys: [{ t: 0, pose: {} }, { t: 0.25, pose: { bank: { y: 300 } } }] },
  },
  drawPart(ctx, name) { D[name](ctx); },
};
