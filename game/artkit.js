// Shared pieces for drawing and animating the cast.
import { CRITTER_ACTIONS } from './rig.js';
import { PALETTE as C, ink, flat, ellipse } from './style.js';
import { drawSprite } from './assets.js';

const key = (t, pose) => ({ t, pose });

/** The standard critter actions, built from which parts swing.
 * parts: { body, head, front: [parts that swing in step], back: [parts that swing against them], tail, flap: [wings] } */
export function critterAnims({ body = 'body', head = 'head', front = [], back = [], tail = null, flap = [] }) {
  const swing = (a, extra = {}) => Object.fromEntries([...front.map((p) => [p, { rot: a }]), ...back.map((p) => [p, { rot: -a }]), ...flap.map((p, i) => [p, { rot: (i % 2 ? -1 : 1) * Math.abs(a) * 1.6 }]), ...Object.entries(extra)]);
  const cycle = (period, a, bodyPose = {}, headPose = {}) => ({ duration: period, loop: true, keys: [
    key(0, { ...swing(a), [body]: { ...bodyPose }, [head]: { ...headPose } }),
    key(period / 2, { ...swing(-a), [body]: { ...bodyPose, y: (bodyPose.y ?? 0) - 6, sy: 1.04, sx: 0.97 }, [head]: { ...headPose } }),
    key(period, { ...swing(a), [body]: { ...bodyPose }, [head]: { ...headPose } })] });
  const tailWag = (p) => (tail ? { [tail]: { rot: p } } : {});
  const anims = {
    idle: { duration: 1.2, loop: true, keys: [key(0, { [body]: {}, ...tailWag(0) }), key(0.6, { [body]: { y: -4, sy: 1.03 }, [head]: { rot: 0.06 }, ...tailWag(0.2) }), key(1.2, { [body]: {}, ...tailWag(0) })] },
    enter: cycle(0.4, 0.5),
    sneak: cycle(0.7, 0.3, { y: 12, sy: 0.86, sx: 1.08 }, { x: 6, y: 6 }),
    peek: { duration: 0.8, loop: true, keys: [key(0, { [body]: { rot: 0.18 }, [head]: { rot: 0.1 } }), key(0.4, { [body]: { rot: 0.24 }, [head]: { rot: -0.1 } }), key(0.8, { [body]: { rot: 0.18 }, [head]: { rot: 0.1 } })] },
    hide: { duration: 0.3, loop: false, keys: [key(0, {}), key(0.3, { [body]: { y: 30, sy: 0.6, sx: 1.2 } })] },
    grab: { duration: 0.4, loop: false, keys: [key(0, {}), key(0.2, { [body]: { rot: 0.35, sy: 0.9 }, [head]: { rot: 0.5 } }), key(0.4, { [body]: { rot: -0.1 }, [head]: { rot: -0.2 } })] },
    flee: cycle(0.24, 0.7, { rot: -0.15 }),
    'flee-carrying': cycle(0.26, 0.7, { rot: -0.15 }),
    bonked: { duration: 1.0, loop: false, keys: [key(0, { [body]: { sx: 1.35, sy: 0.65 } }), key(0.15, { [body]: { sx: 0.85, sy: 1.2, rot: 1.5 } }), key(1.0, { [body]: { rot: 6.6, sx: 1, sy: 1 } })] },
    flinch: { duration: 0.3, loop: false, keys: [key(0, { [body]: { sx: 1.25, sy: 0.8 } }), key(0.3, {})] },
  };
  for (const a of CRITTER_ACTIONS) if (!anims[a]) throw new Error(`missing ${a}`);
  return anims;
}

/** A cartoon eye looking forward (to the right). */
export function eye(ctx, x, y, r, worried = false) {
  ink(ctx, ellipse(x, y, r, r * 1.25), '#ffffff', 3);
  flat(ctx, ellipse(x + r * 0.3, y + (worried ? -r * 0.3 : r * 0.1), r * 0.5, r * 0.65), C.ink);
  flat(ctx, ellipse(x + r * 0.45, y - r * 0.2, r * 0.18, r * 0.22), '#ffffff');
}

/** A small glossy arcade fish, nose to the right, centred on (x, y). */
export function fish(ctx, x, y, len = 46, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (!drawSprite(ctx, 'props/fish.png', 0, 0, len * 1.2)) {
    const h = len * 0.32;
    ink(ctx, (c) => { c.moveTo(len / 2, 0); c.quadraticCurveTo(0, -h, -len * 0.3, 0); c.quadraticCurveTo(0, h, len / 2, 0); c.moveTo(-len * 0.3, 0); c.lineTo(-len / 2, -h * 0.8); c.lineTo(-len / 2, h * 0.8); c.closePath(); }, C.fish, 3);
    flat(ctx, ellipse(len * 0.28, -h * 0.15, 2.5, 2.5), C.ink);
  }
  ctx.restore();
}

/** Punchy arcade cartoon stars circling a bonked head. */
export function stars(ctx, t, r = 42, y = -44) {
  const starCols = ['#ffe14d', '#ff9d2e', '#fff49c'];
  for (let i = 0; i < 3; i++) {
    const a = t * 7.5 + (i * Math.PI * 2) / 3;
    const x = Math.cos(a) * r;
    const yy = y + Math.sin(a) * r * 0.36;
    const sc = 0.82 + 0.25 * Math.sin(a);
    ctx.save();
    ctx.translate(x, yy);
    ctx.rotate(t * 4 + i);
    ctx.scale(sc, sc);
    ink(ctx, (c) => {
      for (let k = 0; k < 10; k++) {
        const rr = k % 2 ? 6.5 : 15;
        const aa = (k * Math.PI) / 5 - Math.PI / 2;
        c[k ? 'lineTo' : 'moveTo'](Math.cos(aa) * rr, Math.sin(aa) * rr);
      }
      c.closePath();
    }, starCols[i % 3], 3.5);
    flat(ctx, ellipse(-2, -3, 3.5, 2.5), '#ffffff');
    ctx.restore();
  }
}

/** Loose cel-shaded feathers drifting off a bonked bird. */
export function feathers(ctx, t, colour) {
  for (let i = 0; i < 4; i++) {
    const prog = (t * 1.1 + i * 0.27) % 1;
    const x = -38 + i * 26 + Math.sin(t * 7 + i * 2) * 14;
    const y = -16 - prog * 68;
    const rot = 0.7 * (i - 1.5) + Math.sin(t * 6 + i) * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ink(ctx, (c) => {
      c.moveTo(0, -14);
      c.bezierCurveTo(9, -6, 9, 8, 0, 14);
      c.bezierCurveTo(-9, 8, -9, -6, 0, -14);
    }, colour, 3);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 18);
    ctx.stroke();
    ctx.restore();
  }
}

/** Glossy comic sweat drops for a worried boss critter. */
export function sweat(ctx, x, y, t = 0) {
  const drop = (dx, dy, s) => {
    ctx.save();
    ctx.translate(x + dx, y + dy + Math.sin(t * 10 + dx) * 3);
    ctx.scale(s, s);
    ink(ctx, (c) => {
      c.moveTo(0, -12);
      c.quadraticCurveTo(9, 2, 0, 9);
      c.quadraticCurveTo(-9, 2, 0, -12);
    }, '#7ae1ff', 3);
    flat(ctx, ellipse(-2, 0, 2, 3.5, -0.3), '#ffffff');
    ctx.restore();
  };
  drop(0, 0, 1.15);
  drop(-14, 14, 0.75);
}
