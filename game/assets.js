// Image asset loader for arcade PNG/WebP sprites and backdrops.
// In browsers, loads assets lazily and caches them; in Node tests (no Image global), returns null so vector fallbacks draw.
const cache = new Map();

export const ALL_ASSETS = [
  'backdrops/shore.webp', 'backdrops/fishingHole.webp', 'backdrops/woods.webp',
  'backdrops/village.webp', 'backdrops/iceberg.webp', 'backdrops/gallery.webp',
  'props/rock.png', 'props/pine.png', 'props/igloo.png', 'props/berg.png',
  'props/bullseye.png', 'props/bucket.png', 'props/fish.png', 'props/post.png', 'props/snowbank.png', 'props/chilly_hat.png',
  'props/cutout_gull.png', 'props/cutout_fox.png', 'props/cutout_seal.png', 'props/cutout_puffin.png',
  'penpen/body.png', 'penpen/head.png', 'penpen/head_worried.png', 'penpen/flipperL.png', 'penpen/flipperR.png', 'penpen/foot.png',
  'flower/body.png', 'flower/head.png', 'flower/flipperL.png', 'flower/flipperR.png', 'flower/foot.png',
  'chilly/body.png', 'chilly/head.png', 'chilly/flipperL.png', 'chilly/flipperR.png', 'chilly/foot.png',
  'gull/body.png', 'gull/head.png', 'gull/wing.png', 'gull/tail.png', 'gull/leg.png',
  'seal/body.png', 'seal/head.png', 'seal/flipper.png', 'seal/tail.png',
  'fox/body.png', 'fox/head.png', 'fox/tail.png', 'fox/leg.png', 'fox/leg_far.png',
  'puffin/body.png', 'puffin/head.png', 'puffin/wing.png', 'puffin/foot.png',
  'pelican/body.png', 'pelican/neck.png', 'pelican/head.png', 'pelican/wing.png', 'pelican/leg.png',
];

/** Returns a ready-to-draw HTMLImageElement for a path under game/assets/, or null while loading / in headless Node. */
export function sprite(path) {
  if (typeof Image === 'undefined') return null;
  let entry = cache.get(path);
  if (!entry) {
    const img = new Image();
    entry = { img, ready: false, failed: false };
    img.onload = () => { entry.ready = true; };
    img.onerror = () => { entry.failed = true; };
    img.src = new URL(`./assets/${path}`, import.meta.url).href;
    cache.set(path, entry);
  }
  return entry.ready && !entry.failed && entry.img.naturalWidth > 0 ? entry.img : null;
}

/** Preloads a list of asset paths (relative to game/assets/) so frames don't pop in during gameplay. */
export function preload(paths = ALL_ASSETS) {
  if (typeof Image === 'undefined') return Promise.resolve();
  return Promise.all(paths.map((p) => new Promise((resolve) => {
    sprite(p);
    const entry = cache.get(p);
    if (!entry || entry.ready || entry.failed) { resolve(); return; }
    const done = () => resolve();
    entry.img.addEventListener('load', done, { once: true });
    entry.img.addEventListener('error', done, { once: true });
  })));
}

/** Draws a sprite centred on (cx, cy) scaled to target width w and height h (if h omitted, preserves aspect ratio). */
export function drawSprite(ctx, path, cx, cy, w, h = null, flipX = false) {
  const img = sprite(path);
  if (!img) return false;
  const hh = h ?? (w * img.naturalHeight / img.naturalWidth);
  if (flipX) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -hh / 2, w, hh);
    ctx.restore();
  } else {
    ctx.drawImage(img, cx - w / 2, cy - hh / 2, w, hh);
  }
  return true;
}

/** Draws a sprite anchored at bottom-centre (x, y), scaled to width w (height optional, preserves aspect). */
export function drawGrounded(ctx, path, x, y, w, h = null, offsetY = 0) {
  const img = sprite(path);
  if (!img) return false;
  const hh = h ?? (w * img.naturalHeight / img.naturalWidth);
  ctx.drawImage(img, x - w / 2, y - hh + offsetY, w, hh);
  return true;
}
