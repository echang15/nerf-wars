// Hit shapes, in stage units: { id, kind: 'circle', x, y, r } or { id, kind: 'capsule', x1, y1, x2, y2, r }.

/** pad: how much bigger than drawn a shape counts, as a share of its radius. */
export function contains(shape, p, pad = 0) {
  const r = shape.r * (1 + pad);
  if (shape.kind === 'circle') return Math.hypot(p.x - shape.x, p.y - shape.y) <= r;
  const dx = shape.x2 - shape.x1, dy = shape.y2 - shape.y1, len2 = dx * dx + dy * dy;
  const s = len2 ? Math.max(0, Math.min(1, ((p.x - shape.x1) * dx + (p.y - shape.y1) * dy) / len2)) : 0;
  return Math.hypot(p.x - (shape.x1 + s * dx), p.y - (shape.y1 + s * dy)) <= r;
}

/** The id of the topmost shape at p (the last in the list), or null. */
export function hitTest(shapes, p, pad = 0) {
  for (let i = shapes.length - 1; i >= 0; i--) if (contains(shapes[i], p, pad)) return shapes[i].id;
  return null;
}
