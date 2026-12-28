// Painted backdrops in layers. A backdrop is { layers: [{ depth, draw(ctx, w, h, t) }], cover: [[x, y], ...] }.
// Layers go far to near. depth 1 is the picture plane; farther layers slide less as the camera moves (camera.x / depth).
// Layers paint 600 units past each side of the stage, so the camera can travel in from x = -400.
import { PALETTE as C, ink, flat, ellipse } from './style.js';

const X0 = -600, X1 = 2200;

function sky(top, bottom) {
  return (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.7);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(X0, -200, X1 - X0, h + 400);
  };
}

function clouds(seed) {
  return (ctx, w, h, t) => {
    for (let i = 0; i < 5; i++) {
      const x = ((i * 520 + seed * 130 + t * 6) % (X1 - X0)) + X0, y = 70 + ((i * 53 + seed * 17) % 120);
      const puff = (c) => { c.moveTo(x + 70, y); c.ellipse(x, y, 70, 26, 0, 0, Math.PI * 2); c.moveTo(x + 74, y - 12); c.ellipse(x + 30, y - 12, 44, 30, 0, 0, Math.PI * 2); c.moveTo(x + 8, y - 10); c.ellipse(x - 30, y - 10, 38, 24, 0, 0, Math.PI * 2); };
      ink(ctx, puff, null, 8); // outline every puff, then fill over the inner lines so the cloud is one shape
      flat(ctx, puff, C.snow);
    }
  };
}

function ridge(y, amp, colour, seed, snowcap = false) {
  return (ctx, w) => {
    const pts = [];
    for (let x = X0, i = 0; x <= X1; x += 160, i++) pts.push([x, y - amp * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7 + seed)))]);
    ink(ctx, (c) => { c.moveTo(X0, 1100); pts.forEach(([x, yy], i) => (i ? c.lineTo(x, yy) : c.lineTo(x, yy))); c.lineTo(X1, 1100); c.closePath(); }, colour, 5);
    if (snowcap) for (const [x, yy] of pts) if (yy < y - amp * 0.6) flat(ctx, (c) => { c.moveTo(x - 34, yy + 30); c.lineTo(x, yy + 3); c.lineTo(x + 34, yy + 30); c.lineTo(x + 12, yy + 22); c.lineTo(x, yy + 34); c.lineTo(x - 14, yy + 22); c.closePath(); }, C.snow);
  };
}

function ground(y, colour = C.snow, shade = C.snowShade) {
  return (ctx) => {
    ink(ctx, (c) => { c.moveTo(X0, y + 30); c.bezierCurveTo(200, y - 20, 900, y + 30, X1, y - 10); c.lineTo(X1, 1100); c.lineTo(X0, 1100); c.closePath(); }, colour, 6);
    flat(ctx, (c) => { c.moveTo(X0, y + 160); c.bezierCurveTo(300, y + 120, 1200, y + 170, X1, y + 130); c.lineTo(X1, 1100); c.lineTo(X0, 1100); c.closePath(); }, shade);
  };
}

function sea(y) {
  return (ctx, w, h, t) => {
    ink(ctx, (c) => c.rect(X0, y, X1 - X0, 400), C.sea, 5);
    ctx.strokeStyle = C.snow; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) { const x = X0 + ((i * 230 + t * 20) % (X1 - X0)), yy = y + 20 + (i % 4) * 22; ctx.beginPath(); ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + 15, yy - 8, x + 30, yy); ctx.stroke(); }
  };
}

const rock = (x, y, s = 1) => (ctx) => { ink(ctx, (c) => { c.moveTo(x - 90 * s, y + 20); c.bezierCurveTo(x - 90 * s, y - 70 * s, x + 80 * s, y - 80 * s, x + 95 * s, y + 20); c.closePath(); }, '#8a8f96'); flat(ctx, (c) => { c.moveTo(x - 60 * s, y - 40 * s); c.bezierCurveTo(x - 20 * s, y - 70 * s, x + 40 * s, y - 70 * s, x + 70 * s, y - 30 * s); c.bezierCurveTo(x + 20 * s, y - 50 * s, x - 20 * s, y - 50 * s, x - 60 * s, y - 40 * s); }, C.snow); };

function pine(x, y, s = 1, colour = C.pine) {
  return (ctx) => {
    ink(ctx, (c) => c.rect(x - 12 * s, y - 40 * s, 24 * s, 50 * s), C.wood, 4);
    for (let i = 0; i < 3; i++) {
      const top = y - (90 + i * 70) * s, half = (110 - i * 26) * s;
      ink(ctx, (c) => { c.moveTo(x, top - 60 * s); c.lineTo(x + half, top + 50 * s); c.lineTo(x - half, top + 50 * s); c.closePath(); }, colour, 5);
      flat(ctx, (c) => { c.moveTo(x, top - 60 * s); c.lineTo(x + half * 0.5, top - 10 * s); c.lineTo(x - half * 0.5, top - 10 * s); c.closePath(); }, C.snow);
    }
  };
}

const igloo = (x, y, s = 1) => (ctx) => {
  ink(ctx, (c) => { c.moveTo(x - 130 * s, y + 20); c.bezierCurveTo(x - 130 * s, y - 150 * s, x + 130 * s, y - 150 * s, x + 130 * s, y + 20); c.closePath(); }, C.snow);
  ctx.strokeStyle = C.snowShade; ctx.lineWidth = 3;
  for (let r = 1; r <= 3; r++) { ctx.beginPath(); ctx.moveTo(x - 128 * s, y + 20 - r * 30 * s); ctx.lineTo(x + 128 * s, y + 20 - r * 30 * s); ctx.stroke(); }
  ink(ctx, (c) => { c.moveTo(x - 38 * s, y + 20); c.bezierCurveTo(x - 38 * s, y - 50 * s, x + 38 * s, y - 50 * s, x + 38 * s, y + 20); c.closePath(); }, '#2b3440');
};

const berg = (x, y, s = 1) => (ctx) => {
  ink(ctx, (c) => { c.moveTo(x - 120 * s, y + 20); c.lineTo(x - 80 * s, y - 90 * s); c.lineTo(x - 20 * s, y - 60 * s); c.lineTo(x + 30 * s, y - 130 * s); c.lineTo(x + 120 * s, y + 20); c.closePath(); }, C.ice);
  flat(ctx, (c) => { c.moveTo(x + 30 * s, y - 130 * s); c.lineTo(x + 120 * s, y + 20); c.lineTo(x + 40 * s, y + 20); c.closePath(); }, C.iceDeep);
};

const hole = (x, y) => (ctx) => { ink(ctx, ellipse(x, y, 80, 22), C.seaDeep, 5); flat(ctx, ellipse(x, y - 6, 60, 10), C.sea); };

const sun = (x, y) => (ctx) => ink(ctx, ellipse(x, y, 70, 70), C.gold, 5);

const bunting = (y) => (ctx) => {
  ink(ctx, (c) => { c.moveTo(X0, y); for (let x = X0; x < X1; x += 200) c.quadraticCurveTo(x + 100, y + 40, x + 200, y); }, null, 4);
  for (let x = X0 + 30, i = 0; x < X1; x += 66, i++) { const yy = y + 18 * Math.sin(((x - X0) % 200) / 200 * Math.PI); ink(ctx, (c) => { c.moveTo(x - 18, yy); c.lineTo(x + 18, yy); c.lineTo(x, yy + 40); c.closePath(); }, [C.red, C.gold, C.ice][i % 3], 3); }
};

const planks = (ctx, w, h) => {
  for (let x = X0, i = 0; x < X1; x += 120, i++) ink(ctx, (c) => c.rect(x, -200, 120, h + 400), i % 2 ? '#c99a62' : '#b98952', 4);
};

const counter = (y) => (ctx) => { ink(ctx, (c) => c.rect(X0, y, X1 - X0, 400), C.red, 6); flat(ctx, (c) => c.rect(X0, y, X1 - X0, 24), C.gold); };

const layer = (depth, ...draws) => ({ depth, draw: (ctx, w, h, t) => draws.forEach((d) => d(ctx, w, h, t)) });

export const BACKDROPS = {
  shore: {
    layers: [layer(8, sky(C.skyHigh, C.sky), sun(1250, 150), clouds(1)), layer(4, sea(430), berg(300, 430, 0.8), berg(1450, 430, 0.6)), layer(2, ridge(520, 40, C.snowShade, 2)), layer(1, ground(560), rock(420, 600), rock(1150, 580, 0.9))],
    cover: [[420, 580], [1150, 560]],
  },
  fishingHole: {
    layers: [layer(8, sky(C.skyHigh, '#f2d9a8'), clouds(2)), layer(4, ridge(470, 120, '#b7cbd3', 3, true)), layer(2, ridge(560, 30, C.snowShade, 4)), layer(1, ground(600, C.ice, C.iceDeep), hole(380, 735), hole(1220, 735), hole(800, 655))],
    cover: [],
  },
  woods: {
    layers: [layer(8, sky('#a9c7c4', '#ecd3a0'), clouds(3)), layer(4, ridge(430, 60, '#8fb0a3', 5), pine(100, 470, 0.6, '#4d7a68'), pine(500, 460, 0.5, '#4d7a68'), pine(900, 470, 0.6, '#4d7a68'), pine(1300, 460, 0.55, '#4d7a68'), pine(1700, 470, 0.6, '#4d7a68')),
      layer(2, ground(540), pine(-150, 600, 0.8), pine(1800, 600, 0.8)), layer(1, pine(330, 720, 0.9), pine(620, 740, 0.75), pine(980, 740, 0.75), pine(1230, 720, 0.9))],
    cover: [[330, 700], [620, 720], [980, 720], [1230, 700]],
  },
  village: {
    layers: [layer(8, sky('#c9b7d6', '#f0c98e'), clouds(4)), layer(4, ridge(420, 160, '#a8b9c9', 6, true)), layer(2, ground(530), igloo(800, 620, 0.8)), layer(1, igloo(360, 710), igloo(1240, 710))],
    cover: [[360, 690], [1240, 690], [800, 600]],
  },
  iceberg: {
    layers: [layer(8, sky('#e3926a', '#f6d38c'), sun(800, 360)), layer(4, sea(420), berg(150, 420, 0.7), berg(1500, 420, 0.9)), layer(2, berg(800, 520, 1.6)), layer(1, ground(620, C.ice, C.iceDeep), berg(1200, 660, 0.9), berg(400, 660, 0.9))],
    cover: [[1200, 620], [400, 620]],
  },
  gallery: {
    layers: [layer(6, planks), layer(3, bunting(40)), layer(1, counter(790))],
    cover: [],
  },
};

export function drawBackdrop(ctx, backdrop, camera, w, h, t) {
  for (const l of backdrop.layers) {
    ctx.save();
    const zoom = 1 + ((camera.zoom ?? 1) - 1) / l.depth;
    ctx.translate(w / 2, h / 2); ctx.scale(zoom, zoom); ctx.translate(-w / 2 - camera.x / l.depth, -h / 2 - (camera.y ?? 0) / l.depth);
    l.draw(ctx, w, h, t);
    ctx.restore();
  }
}
