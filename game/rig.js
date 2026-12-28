// Characters as rigs of hinged parts, so they squash, stretch and swing like 1950s cel animation.
//
// A character module (every file in game/art/) exports as default:
//   { name, critter?: true, rig: { parts: [{ name, parent, pivot: [x, y], z }], height },
//     hits: [{ part, kind: 'circle', x, y, r } | { part, kind: 'capsule', x1, y1, x2, y2, r }],
//     anims: { [action]: { duration, loop, keys: [{ t, pose }] } },
//     drawPart(ctx, partName, look) }
// Character space is stage units at scale 1, origin on the ground under the character, y down (so up is negative).
// A part's pivot is in its parent's space (the character's, for a root part); its drawing is centred on its pivot.
// A pose is { [part]: { x, y, rot, sx, sy } }: offsets from the pivot, rotation in radians, and squash/stretch.

export const CRITTER_ACTIONS = ['idle', 'enter', 'sneak', 'peek', 'hide', 'grab', 'flee', 'flee-carrying', 'bonked'];
const DEFAULT = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };

const lerp = (a, b, s) => a + (b - a) * s;

export function sample(anim, t) {
  const keys = anim.keys, last = keys[keys.length - 1];
  const tt = anim.loop ? ((t % anim.duration) + anim.duration) % anim.duration : Math.min(Math.max(t, 0), last.t);
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= tt) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const s = b.t > a.t ? (tt - a.t) / (b.t - a.t) : 0;
  const pose = {};
  for (const part of new Set([...Object.keys(a.pose), ...Object.keys(b.pose)])) {
    const pa = { ...DEFAULT, ...a.pose[part] }, pb = { ...DEFAULT, ...b.pose[part] };
    pose[part] = Object.fromEntries(Object.keys(DEFAULT).map((k) => [k, lerp(pa[k], pb[k], s)]));
  }
  return pose;
}

// Matrices are canvas style [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f.
export const multiply = ([a1, b1, c1, d1, e1, f1], [a2, b2, c2, d2, e2, f2]) =>
  [a1 * a2 + c1 * b2, b1 * a2 + d1 * b2, a1 * c2 + c1 * d2, b1 * c2 + d1 * d2, a1 * e2 + c1 * f2 + e1, b1 * e2 + d1 * f2 + f1];
export const apply = ([a, b, c, d, e, f], x, y) => [a * x + c * y + e, b * x + d * y + f];

function local(part, p) {
  const { x, y, rot, sx, sy } = { ...DEFAULT, ...p }, cos = Math.cos(rot), sin = Math.sin(rot);
  return [cos * sx, sin * sx, -sin * sy, cos * sy, part.pivot[0] + x, part.pivot[1] + y];
}

/** place: { x, y, scale, flip } in stage units; flip mirrors left-right. Returns Map part -> matrix to stage. */
export function partMatrices(character, place, pose) {
  const root = [place.scale * (place.flip ? -1 : 1), 0, 0, place.scale, place.x, place.y], out = new Map();
  const byName = new Map(character.rig.parts.map((p) => [p.name, p]));
  const resolve = (part) => {
    if (out.has(part.name)) return out.get(part.name);
    const parent = part.parent ? resolve(byName.get(part.parent)) : root, m = multiply(parent, local(part, pose[part.name]));
    out.set(part.name, m);
    return m;
  };
  for (const p of character.rig.parts) resolve(p);
  return out;
}

/** The character's hit shapes in stage units, all with this id. */
export function worldHits(character, place, pose, id) {
  const m = partMatrices(character, place, pose);
  return character.hits.map((h) => {
    const mm = m.get(h.part), k = Math.sqrt(Math.abs(mm[0] * mm[3] - mm[1] * mm[2]));
    if (h.kind === 'circle') { const [x, y] = apply(mm, h.x, h.y); return { id, kind: 'circle', x, y, r: h.r * k }; }
    const [x1, y1] = apply(mm, h.x1, h.y1), [x2, y2] = apply(mm, h.x2, h.y2);
    return { id, kind: 'capsule', x1, y1, x2, y2, r: h.r * k };
  });
}

export function draw(ctx, character, place, pose, look = {}) {
  const m = partMatrices(character, place, pose);
  for (const part of [...character.rig.parts].sort((a, b) => a.z - b.z)) {
    ctx.save();
    ctx.transform(...m.get(part.name));
    character.drawPart(ctx, part.name, look);
    ctx.restore();
  }
}
