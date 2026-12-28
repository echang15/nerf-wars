// Shared pieces for drawing and animating the cast.
import { CRITTER_ACTIONS } from './rig.js';
import { PALETTE as C, ink, flat, ellipse } from './style.js';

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

/** A small fish, nose to the right, centred on (x, y). */
export function fish(ctx, x, y, len = 46, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const h = len * 0.32;
  ink(ctx, (c) => { c.moveTo(len / 2, 0); c.quadraticCurveTo(0, -h, -len * 0.3, 0); c.quadraticCurveTo(0, h, len / 2, 0); c.moveTo(-len * 0.3, 0); c.lineTo(-len / 2, -h * 0.8); c.lineTo(-len / 2, h * 0.8); c.closePath(); }, C.fish, 3);
  flat(ctx, ellipse(len * 0.28, -h * 0.15, 2.5, 2.5), C.ink);
  ctx.restore();
}

/** Stars circling a bonked head. */
export function stars(ctx, t, r = 40, y = -40) {
  for (let i = 0; i < 3; i++) {
    const a = t * 7 + (i * Math.PI * 2) / 3, x = Math.cos(a) * r, yy = y + Math.sin(a) * r * 0.35;
    ink(ctx, (c) => { for (let k = 0; k < 10; k++) { const rr = k % 2 ? 5 : 12, aa = (k * Math.PI) / 5 - Math.PI / 2; c[k ? 'lineTo' : 'moveTo'](x + Math.cos(aa) * rr, yy + Math.sin(aa) * rr); } c.closePath(); }, C.star, 3);
  }
}

/** Loose feathers drifting off a bonked bird. */
export function feathers(ctx, t, colour) {
  for (let i = 0; i < 3; i++) {
    const x = -30 + i * 30, y = -20 - ((t * 60 + i * 23) % 60);
    ink(ctx, ellipse(x, y, 5, 12, 0.6 * (i - 1) + Math.sin(t * 6 + i) * 0.4), colour, 2.5);
  }
}

/** Sweat drops: a worried big critter. */
export function sweat(ctx, x, y) {
  ink(ctx, (c) => { c.moveTo(x, y - 10); c.quadraticCurveTo(x + 7, y + 2, x, y + 6); c.quadraticCurveTo(x - 7, y + 2, x, y - 10); }, '#bfe6f2', 2.5);
}
