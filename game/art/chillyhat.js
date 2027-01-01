// Chilly's iconic red-and-white pom-pom stocking cap as a falling bonus target!
import { ink, ellipse } from '../style.js';
import { drawSprite } from '../assets.js';

export const RADIUS = 58;

const D = {
  hat: (ctx, look) => {
    // Soft golden bonus shimmer aura behind the falling hat so players spot it immediately!
    if (look.glow !== false) {
      const pulse = 0.72 + 0.28 * Math.sin((look.t ?? 0) * 7);
      const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 74 * pulse);
      g.addColorStop(0, 'rgba(255, 232, 110, 0.55)');
      g.addColorStop(0.6, 'rgba(255, 196, 56, 0.24)');
      g.addColorStop(1, 'rgba(255, 180, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 74 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
    if (drawSprite(ctx, 'props/chilly_hat.png', 0, 0, 128)) return;
    ink(ctx, (c) => { c.moveTo(-46, 22); c.quadraticCurveTo(-8, -42, 48, -32); c.lineTo(36, 22); c.closePath(); }, '#f7f1e3', 5);
    ink(ctx, ellipse(50, -28, 18, 18), '#d41c22', 4);
    ink(ctx, (c) => c.roundRect(-52, 12, 98, 24, 10), '#c9181d', 5);
  },
};

export default {
  name: 'chillyhat',
  rig: { parts: [{ name: 'hat', parent: null, pivot: [0, 0], z: 0 }], height: 110 },
  hits: [{ part: 'hat', kind: 'circle', x: 0, y: 0, r: RADIUS }],
  anims: {
    idle: { duration: 1.4, loop: true, keys: [
      { t: 0, pose: { hat: { rot: -0.14 } } },
      { t: 0.7, pose: { hat: { rot: 0.14, y: -6 } } },
      { t: 1.4, pose: { hat: { rot: -0.14 } } }] },
    fall: { duration: 1.8, loop: true, keys: [
      { t: 0, pose: { hat: { rot: -0.26, sx: 1.03, sy: 0.97 } } },
      { t: 0.9, pose: { hat: { rot: 0.26, sx: 0.97, sy: 1.03 } } },
      { t: 1.8, pose: { hat: { rot: -0.26, sx: 1.03, sy: 0.97 } } }] },
    bonked: { duration: 0.45, loop: false, keys: [
      { t: 0, pose: { hat: { rot: 0, sx: 1.25, sy: 0.8 } } },
      { t: 0.22, pose: { hat: { rot: 2.2, y: -55, sx: 1.15, sy: 1.15 } } },
      { t: 0.45, pose: { hat: { rot: 4.4, y: -95, sx: 0.3, sy: 0.3 } } }] },
  },
  drawPart(ctx, name, look = {}) { D[name](ctx, look); },
};
