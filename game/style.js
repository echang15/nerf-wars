// The look, in one place: a limited mid-century cartoon palette, thick ink outlines, and a little line boil.
export const PALETTE = {
  ink: '#1b1410', paper: '#f3e6c8', snow: '#f7f4ec', snowShade: '#c9d6dc', ice: '#a9d3e0', iceDeep: '#6fa8bd',
  sky: '#e9c78f', skyHigh: '#9cc3c9', sea: '#3d7f99', seaDeep: '#245a70',
  penguin: '#22252b', belly: '#fbf6e9', beak: '#f0a02c', scarf: '#c8372d', scarfShade: '#8f2220',
  fish: '#8fb3b8', fishShade: '#5f8a90', bucket: '#9b6a3c', bucketShade: '#6e4724',
  gull: '#f2efe6', gullWing: '#8d97a0', seal: '#7d6f66', sealBelly: '#b5a597', fox: '#d4692b', foxLight: '#f6e1c0',
  puffin: '#26262c', puffinBill: '#e8572a', pelican: '#efe7d6', pelicanPouch: '#f2b348',
  pine: '#2f5d4a', pineShade: '#1f4033', wood: '#7a4e2d', red: '#c8372d', gold: '#e8b33c', star: '#ffd84a',
};
export const OUTLINE = 6;

/** Fills a path and strokes it in ink. pathFn(ctx) builds the path. */
export function ink(ctx, pathFn, fill, width = OUTLINE) {
  ctx.beginPath();
  pathFn(ctx);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = width; ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();
}

/** A fill with no outline, for shading and highlights. */
export function flat(ctx, pathFn, fill) { ctx.beginPath(); pathFn(ctx); ctx.fillStyle = fill; ctx.fill(); }

/** Hand-drawn lines shift a little from drawing to drawing: a jitter of at most 1 unit, changing 12 times a second. */
export function wobble(seed, t) {
  const n = Math.sin(seed * 12.9898 + Math.floor(t * 12) * 78.233) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
}

export const ellipse = (x, y, rx, ry, rot = 0) => (ctx) => ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
