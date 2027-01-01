// Painted arcade backdrops in parallax layers. A backdrop is { layers: [{ depth, draw(ctx, w, h, t) }], cover: [[x, y], ...] }.
// Layers go far to near. depth 1 is the picture plane; farther layers slide less as the camera moves (camera.x / depth).
// Layers paint wide past each side of the stage, so the camera can travel smoothly in from x = -400.
import { PALETTE as C, ink, flat, ellipse } from './style.js';
import { sprite, drawGrounded } from './assets.js';
import { draw as drawRig, sample } from './rig.js';
import flower from './art/flower.js';
import chilly from './art/chilly.js';

const X0 = -600, X1 = 2200;

/** Draws the lush painted arcade vista sized generously so camera travel (-400..0) never exposes edges. */
function paintedScene(path, fallbackTop, fallbackBottom) {
  return (ctx, w, h) => {
    const img = sprite(`backdrops/${path}.webp`);
    if (img) {
      // Wide over-scan so parallax sliding & zooming stay completely full-bleed
      const padX = 240, padY = 80;
      const dw = w + padX * 2, dh = h + padY * 2;
      ctx.drawImage(img, -padX, -padY, dw, dh);
      return;
    }
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, fallbackTop);
    g.addColorStop(1, fallbackBottom);
    ctx.fillStyle = g;
    ctx.fillRect(X0, -200, X1 - X0, h + 400);
  };
}

/** Gentle drifting snow particles for winter arcade atmosphere. */
function snowfall(count = 28, speed = 26, tint = 'rgba(255,255,255,0.78)') {
  return (ctx, w, h, t) => {
    ctx.fillStyle = tint;
    for (let i = 0; i < count; i++) {
      const seed = i * 97.3;
      const x = ((seed * 19 + t * (16 + (i % 5) * 6) + Math.sin(t * 1.4 + i) * 32) % (w + 400)) - 200;
      const y = ((seed * 13 + t * (speed + (i % 4) * 10)) % (h + 100)) - 50;
      const r = 2 + (i % 3) * 1.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
}

/** Sparkling arctic ocean / ice glints that twinkle in parallax. */
function sparkles(yMin, yMax, count = 14, col = 'rgba(255,252,225,0.85)') {
  return (ctx, w, h, t) => {
    for (let i = 0; i < count; i++) {
      const pulse = Math.max(0, Math.sin(t * 3.2 + i * 2.1));
      if (pulse < 0.25) continue;
      const x = ((i * 193 + 90) % (w + 200)) - 100;
      const y = yMin + ((i * 67) % Math.max(20, yMax - yMin));
      const r = (4 + (i % 3) * 2.5) * pulse;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.6); ctx.lineTo(r * 0.35, -r * 0.35);
      ctx.lineTo(r * 1.6, 0); ctx.lineTo(r * 0.35, r * 0.35);
      ctx.lineTo(0, r * 1.6); ctx.lineTo(-r * 0.35, r * 0.35);
      ctx.lineTo(-r * 1.6, 0); ctx.lineTo(-r * 0.35, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  };
}

/** Subtle sunlit/sunset atmospheric god-rays drifting across the sky. */
function sunbeams(cx, cy, color = 'rgba(255,244,196,0.12)') {
  return (ctx, w, h, t) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    for (let i = 0; i < 6; i++) {
      const a = -0.35 + i * 0.28 + Math.sin(t * 0.3 + i) * 0.03;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 1400, Math.sin(a) * 1400);
      ctx.lineTo(Math.cos(a + 0.09) * 1400, Math.sin(a + 0.09) * 1400);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
}

/** Animated carnival marquee bulb glow across the top of the shooting gallery. */
function galleryLights(y = 38) {
  return (ctx, w, h, t) => {
    for (let i = 0; i < 15; i++) {
      const x = 100 + i * 100;
      const lit = Math.sin(t * 5 - i * 0.7) > -0.2;
      if (!lit) continue;
      const g = ctx.createRadialGradient(x, y, 2, x, y, 36);
      g.addColorStop(0, 'rgba(255, 240, 170, 0.55)');
      g.addColorStop(1, 'rgba(255, 200, 80, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 36, 0, Math.PI * 2);
      ctx.fill();
    }
  };
}

/** Soft contact shadow under a grounded foreground cover prop so it feels anchored into the snow. */
function groundShadow(ctx, x, y, rx, ry) {
  flat(ctx, ellipse(x, y, rx, ry), 'rgba(32, 54, 78, 0.24)');
}

const rock = (x, y, s = 1) => (ctx) => {
  groundShadow(ctx, x, y + 18 * s, 96 * s, 20 * s);
  if (drawGrounded(ctx, 'props/rock.png', x, y + 26 * s, 210 * s)) return;
  ink(ctx, (c) => { c.moveTo(x - 90 * s, y + 20); c.bezierCurveTo(x - 90 * s, y - 70 * s, x + 80 * s, y - 80 * s, x + 95 * s, y + 20); c.closePath(); }, '#8a8f96');
  flat(ctx, (c) => { c.moveTo(x - 60 * s, y - 40 * s); c.bezierCurveTo(x - 20 * s, y - 70 * s, x + 40 * s, y - 70 * s, x + 70 * s, y - 30 * s); c.bezierCurveTo(x + 20 * s, y - 50 * s, x - 20 * s, y - 50 * s, x - 60 * s, y - 40 * s); }, C.snow);
};

function pine(x, y, s = 1, colour = C.pine) {
  return (ctx) => {
    groundShadow(ctx, x, y + 12 * s, 95 * s, 18 * s);
    if (drawGrounded(ctx, 'props/pine.png', x, y + 20 * s, 250 * s)) return;
    ink(ctx, (c) => c.rect(x - 12 * s, y - 40 * s, 24 * s, 50 * s), C.wood, 4);
    for (let i = 0; i < 3; i++) {
      const top = y - (90 + i * 70) * s, half = (110 - i * 26) * s;
      ink(ctx, (c) => { c.moveTo(x, top - 60 * s); c.lineTo(x + half, top + 50 * s); c.lineTo(x - half, top + 50 * s); c.closePath(); }, colour, 5);
      flat(ctx, (c) => { c.moveTo(x, top - 60 * s); c.lineTo(x + half * 0.5, top - 10 * s); c.lineTo(x - half * 0.5, top - 10 * s); c.closePath(); }, C.snow);
    }
  };
}

const igloo = (x, y, s = 1) => (ctx) => {
  groundShadow(ctx, x, y + 16 * s, 134 * s, 22 * s);
  if (drawGrounded(ctx, 'props/igloo.png', x, y + 26 * s, 286 * s)) return;
  ink(ctx, (c) => { c.moveTo(x - 130 * s, y + 20); c.bezierCurveTo(x - 130 * s, y - 150 * s, x + 130 * s, y - 150 * s, x + 130 * s, y + 20); c.closePath(); }, C.snow);
  ctx.strokeStyle = C.snowShade; ctx.lineWidth = 3;
  for (let r = 1; r <= 3; r++) { ctx.beginPath(); ctx.moveTo(x - 128 * s, y + 20 - r * 30 * s); ctx.lineTo(x + 128 * s, y + 20 - r * 30 * s); ctx.stroke(); }
  ink(ctx, (c) => { c.moveTo(x - 38 * s, y + 20); c.bezierCurveTo(x - 38 * s, y - 50 * s, x + 38 * s, y - 50 * s, x + 38 * s, y + 20); c.closePath(); }, '#2b3440');
};

const berg = (x, y, s = 1) => (ctx) => {
  groundShadow(ctx, x, y + 16 * s, 118 * s, 20 * s);
  if (drawGrounded(ctx, 'props/berg.png', x, y + 26 * s, 255 * s)) return;
  ink(ctx, (c) => { c.moveTo(x - 120 * s, y + 20); c.lineTo(x - 80 * s, y - 90 * s); c.lineTo(x - 20 * s, y - 60 * s); c.lineTo(x + 30 * s, y - 130 * s); c.lineTo(x + 120 * s, y + 20); c.closePath(); }, C.ice);
  flat(ctx, (c) => { c.moveTo(x + 30 * s, y - 130 * s); c.lineTo(x + 120 * s, y + 20); c.lineTo(x + 40 * s, y + 20); c.closePath(); }, C.iceDeep);
};

/** Illustrated ice-fishing hole with crisp cyan ice rim and animated water ripples. */
const hole = (x, y) => (ctx, w, h, t) => {
  // Cracked icy rim
  ink(ctx, ellipse(x, y + 4, 92, 28), '#d6f4ff', 5);
  // Deep arctic water inside
  const g = ctx.createRadialGradient(x, y - 4, 10, x, y + 2, 82);
  g.addColorStop(0, '#2a7796');
  g.addColorStop(0.6, '#184b66');
  g.addColorStop(1, '#0e2f42');
  ink(ctx, ellipse(x, y, 80, 22), g, 5);
  // Animated concentric ripple
  const rp = (t * 0.9 + x * 0.01) % 1;
  ctx.save();
  ctx.strokeStyle = `rgba(190, 240, 255, ${(1 - rp) * 0.7})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 18 + rp * 54, 4 + rp * 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
};

/** Animated background penguin friend cheering from the snow (Chilly loses his hat while it's falling!). */
const buddy = (art, x, y, scale = 0.4, flip = false, phase = 0) => (ctx, w, h, t, opts = {}) => {
  groundShadow(ctx, x, y - 2, 52 * scale / 0.4, 12 * scale / 0.4);
  const anim = art.anims.wave ?? art.anims.idle;
  const look = { t: t + phase };
  if (art === chilly && opts.hatFalling) look.noHat = true;
  drawRig(ctx, art, { x, y, scale, flip }, sample(anim, t + phase), look);
};

const layer = (depth, ...draws) => ({ depth, draw: (ctx, w, h, t, opts) => draws.forEach((d) => d(ctx, w, h, t, opts)) });

export const BACKDROPS = {
  shore: {
    layers: [
      layer(8, paintedScene('shore', C.skyHigh, C.sky)),
      layer(4, sunbeams(1000, 140, 'rgba(255,244,195,0.14)'), sparkles(440, 620, 14)),
      layer(2, snowfall(20, 20, 'rgba(255,255,255,0.65)')),
      layer(1.5, buddy(flower, 185, 628, 0.42, false, 0.2), buddy(chilly, 1415, 620, 0.42, true, 0.85)),
      layer(1, rock(420, 600), rock(1150, 580, 0.9)),
    ],
    cover: [[420, 580], [1150, 560]],
  },
  fishingHole: {
    layers: [
      layer(8, paintedScene('fishingHole', C.skyHigh, '#f2d9a8')),
      layer(4, sparkles(580, 860, 18, 'rgba(255,255,255,0.9)')),
      layer(2, snowfall(26, 26, 'rgba(255,255,255,0.75)')),
      layer(1.5, buddy(flower, 185, 635, 0.4, false, 0.4), buddy(chilly, 1415, 635, 0.4, true, 1.1)),
      layer(1, hole(380, 735), hole(1220, 735), hole(800, 655)),
    ],
    cover: [],
  },
  woods: {
    layers: [
      layer(8, paintedScene('woods', '#a9c7c4', '#ecd3a0')),
      layer(4, sunbeams(480, 80, 'rgba(255,232,168,0.13)')),
      layer(2, snowfall(34, 30, 'rgba(255,252,240,0.8)')),
      layer(1.5, buddy(flower, 165, 690, 0.4, false, 0.1), buddy(chilly, 1435, 690, 0.4, true, 0.75)),
      layer(1, pine(330, 720, 0.9), pine(620, 740, 0.75), pine(980, 740, 0.75), pine(1230, 720, 0.9)),
    ],
    cover: [[330, 700], [620, 720], [980, 720], [1230, 700]],
  },
  village: {
    layers: [
      layer(8, paintedScene('village', '#c9b7d6', '#f0c98e')),
      layer(4, sparkles(40, 240, 14, 'rgba(255,246,184,0.85)')),
      layer(2, igloo(800, 620, 0.8), snowfall(28, 24, 'rgba(255,250,245,0.75)')),
      layer(1.5, buddy(flower, 155, 685, 0.4, false, 0.35), buddy(chilly, 1445, 685, 0.4, true, 0.95)),
      layer(1, igloo(360, 710), igloo(1240, 710)),
    ],
    cover: [[360, 690], [1240, 690], [800, 600]],
  },
  iceberg: {
    layers: [
      layer(8, paintedScene('iceberg', '#e3926a', '#f6d38c')),
      layer(4, sunbeams(800, 420, 'rgba(255,220,130,0.16)'), sparkles(460, 720, 16, 'rgba(255,238,180,0.9)')),
      layer(2, snowfall(24, 32, 'rgba(255,244,225,0.72)')),
      layer(1.5, buddy(flower, 180, 665, 0.4, false, 0.25), buddy(chilly, 1420, 665, 0.4, true, 0.9)),
      layer(1, berg(1200, 660, 0.9), berg(400, 660, 0.9)),
    ],
    cover: [[1200, 620], [400, 620]],
  },
  gallery: {
    layers: [
      layer(6, paintedScene('gallery', '#c99a62', '#8f5528')),
      layer(3, galleryLights(48)),
      layer(1.5, buddy(flower, 155, 835, 0.42, false, 0.15), buddy(chilly, 1445, 835, 0.42, true, 0.7)),
      layer(1, sparkles(25, 110, 10, 'rgba(255,235,140,0.8)')),
    ],
    cover: [],
  },
};

export function drawBackdrop(ctx, backdrop, camera, w, h, t, opts = {}) {
  for (const l of backdrop.layers) {
    ctx.save();
    const zoom = 1 + ((camera.zoom ?? 1) - 1) / l.depth;
    ctx.translate(w / 2, h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2 - camera.x / l.depth, -h / 2 - (camera.y ?? 0) / l.depth);
    l.draw(ctx, w, h, t, opts);
    ctx.restore();
  }
}
