// End-of-game celebration scene: Penpen, Flower, and Chilly sharing the fish together!
import { PALETTE as C, ink, flat, ellipse } from './style.js';
import { sprite } from './assets.js';
import { draw as drawRig, sample } from './rig.js';
import { fish as drawFish } from './artkit.js';
import penpen from './art/penpen.js';
import flower from './art/flower.js';
import chilly from './art/chilly.js';
import fishpile from './art/fishpile.js';

const lerp = (a, b, s) => a + (b - a) * s;

function drawHeart(ctx, x, y, size, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = fill;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.2 / Math.max(0.4, size);
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.bezierCurveTo(-14, -2, -16, -16, -6, -16);
  ctx.bezierCurveTo(-1, -16, 0, -10, 0, -8);
  ctx.bezierCurveTo(0, -10, 1, -16, 6, -16);
  ctx.bezierCurveTo(16, -16, 14, -2, 0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSparkle(ctx, x, y, r, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.5); ctx.lineTo(r * 0.35, -r * 0.35);
  ctx.lineTo(r * 1.5, 0); ctx.lineTo(r * 0.35, r * 0.35);
  ctx.lineTo(0, r * 1.5); ctx.lineTo(-r * 0.35, r * 0.35);
  ctx.lineTo(-r * 1.5, 0); ctx.lineTo(-r * 0.35, -r * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPicnicBlanket(ctx, cx, cy) {
  ctx.save();
  // Cozy warm quilted picnic blanket on the snow
  ink(ctx, ellipse(cx, cy, 420, 62), '#fff5de', 6);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, 412, 55, 0, 0, Math.PI * 2);
  ctx.clip();
  // Warm crimson-coral gingham weave stripes
  ctx.fillStyle = 'rgba(224, 82, 74, 0.28)';
  for (let x = cx - 440; x <= cx + 440; x += 48) {
    ctx.fillRect(x, cy - 70, 22, 140);
  }
  ctx.fillStyle = 'rgba(224, 82, 74, 0.22)';
  for (let y = cy - 64; y <= cy + 64; y += 26) {
    ctx.fillRect(cx - 440, y, 880, 11);
  }
  ctx.restore();
  // Stitched golden blanket trim
  ctx.strokeStyle = '#f2b838';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 396, 48, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawBanner(ctx, w, t) {
  const enter = Math.min(1, t / 0.35);
  const sc = 0.72 + 0.28 * (1 - (1 - enter) * (1 - enter));
  ctx.save();
  ctx.translate(w / 2, 168);
  ctx.scale(sc, sc);
  const bw = 720, bh = 132;
  ctx.fillStyle = 'rgba(27, 20, 16, 0.9)';
  ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2 + 8, bw, bh, 30); ctx.fill();
  const g = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
  g.addColorStop(0, '#d93829');
  g.addColorStop(1, '#8c1d18');
  ctx.fillStyle = g;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 30); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ffd84a';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-bw / 2 + 10, -bh / 2 + 10, bw - 20, bh - 20, 22); ctx.stroke();

  ctx.font = '900 54px "Fredoka", "Cooper Black", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = C.ink;
  ctx.strokeText('★ SHARING THE CATCH! ★', 0, -10);
  const tg = ctx.createLinearGradient(0, -34, 0, 18);
  tg.addColorStop(0, '#fff9b8');
  tg.addColorStop(1, '#ffc433');
  ctx.fillStyle = tg;
  ctx.fillText('★ SHARING THE CATCH! ★', 0, -10);

  ctx.font = '800 26px "Fredoka", "Cooper Black", "Trebuchet MS", sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeText('Flower, Penpen & Chilly enjoy the fish together!', 0, 38);
  ctx.fillStyle = '#e8f8ff';
  ctx.fillText('Flower, Penpen & Chilly enjoy the fish together!', 0, 38);
  ctx.restore();
}

/**
 * Renders the cozy 3-penguin fish-sharing end scene (Penpen, Flower, and Chilly).
 * Positioned in the lower half of the 1600x900 stage so it stays fully visible beneath #results!
 */
export function drawEndScene(ctx, t, w = 1600, h = 900, { fish = 10, showBanner = true } = {}) {
  const tt = Math.max(0, t);
  ctx.save();

  // 1. Warm sunset snowy vista background
  const bg = sprite('backdrops/shore.webp') || sprite('backdrops/iceberg.webp');
  if (bg) {
    ctx.drawImage(bg, -40, -20, w + 80, h + 40);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#f3b778');
    sky.addColorStop(0.55, '#fce5b8');
    sky.addColorStop(1, '#e8f4fc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
  }
  // Golden celebratory sunset glow overlay
  const glow = ctx.createRadialGradient(w / 2, h * 0.42, 60, w / 2, h * 0.5, w * 0.68);
  glow.addColorStop(0, 'rgba(255, 224, 130, 0.24)');
  glow.addColorStop(0.65, 'rgba(255, 165, 95, 0.14)');
  glow.addColorStop(1, 'rgba(30, 20, 42, 0.28)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Gentle celebratory snowfall
  ctx.fillStyle = 'rgba(255, 252, 240, 0.78)';
  for (let i = 0; i < 24; i++) {
    const sx = ((i * 173 + tt * (18 + (i % 4) * 5) + Math.sin(tt * 1.3 + i) * 26) % (w + 120)) - 60;
    const sy = ((i * 97 + tt * (24 + (i % 3) * 8)) % (h + 60)) - 30;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.2 + (i % 3) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Cozy crocheted picnic blanket in the lower snowy foreground
  const blanketY = h - 78;
  drawPicnicBlanket(ctx, w / 2, blanketY);

  // 3. The 3 penguins gathered warmly around the fish bucket!
  const bucketX = w / 2;
  const bucketY = blanketY + 18;
  const flowerX = w / 2 - 285;
  const flowerY = blanketY + 12;
  const penpenX = w / 2 - 125;
  const penpenY = blanketY - 6;
  const chillyX = w / 2 + 255;
  const chillyY = blanketY + 12;

  // Soft contact shadows on the blanket
  flat(ctx, ellipse(flowerX, flowerY - 2, 62, 15), 'rgba(30, 38, 52, 0.24)');
  flat(ctx, ellipse(penpenX, penpenY - 2, 62, 15), 'rgba(30, 38, 52, 0.24)');
  flat(ctx, ellipse(chillyX, chillyY - 2, 64, 15), 'rgba(30, 38, 52, 0.24)');
  flat(ctx, ellipse(bucketX, bucketY - 4, 72, 18), 'rgba(30, 38, 52, 0.28)');

  // Penpen (back-center-left) happily cheering/tossing fish to his friends
  const penAnim = tt % 2.4 < 0.8 ? penpen.anims.cheer : penpen.anims.idle;
  drawRig(ctx, penpen, { x: penpenX, y: penpenY, scale: 0.76, flip: false }, sample(penAnim, tt), { t: tt });

  // Flower (left) happily waving & munching shared fish
  drawRig(ctx, flower, { x: flowerX, y: flowerY, scale: 0.78, flip: false }, sample(flower.anims.eat, tt), { t: tt });

  // Chilly (right) wearing his iconic pom-pom cap, beaming & sharing fish!
  drawRig(ctx, chilly, { x: chillyX, y: chillyY, scale: 0.78, flip: true }, sample(chilly.anims.eat, tt + 0.35), { t: tt });

  // Wooden fish bucket right in front-center (always at least 3 snack fish so they always share happily!)
  const shownFish = Math.max(3, Math.min(10, fish));
  const jostlePhase = tt % 2.4;
  const bAnim = jostlePhase < 0.35 ? fishpile.anims.jostle : fishpile.anims.idle;
  drawRig(ctx, fishpile, { x: bucketX, y: bucketY, scale: 0.76, flip: false }, sample(bAnim, jostlePhase), { fish: shownFish });

  // 4. Shared crocheted fish held by Flower & Chilly + playful arcing fish tossed from the bucket!
  const nibF = Math.sin(tt * 7) * 5;
  const nibC = Math.sin(tt * 7 + 1.5) * 5;
  drawFish(ctx, flowerX + 64, flowerY - 110 + nibF, 52, -0.35 + Math.sin(tt * 6) * 0.14);
  drawFish(ctx, chillyX - 66, chillyY - 110 + nibC, 52, Math.PI + 0.35 - Math.sin(tt * 6 + 1.5) * 0.14);

  // Playful fish arcing from bucket to Flower (0..1.2s) and to Chilly (1.2..2.4s)
  const cyc = tt % 2.4;
  if (cyc < 1.1) {
    const u = cyc / 1.1;
    const fx = lerp(bucketX - 18, flowerX + 58, u);
    const fy = lerp(bucketY - 105, flowerY - 115, u) - Math.sin(u * Math.PI) * 115;
    drawFish(ctx, fx, fy, 50, -0.8 - u * Math.PI * 1.4);
  } else if (cyc >= 1.2 && cyc < 2.3) {
    const u = (cyc - 1.2) / 1.1;
    const fx = lerp(bucketX + 18, chillyX - 58, u);
    const fy = lerp(bucketY - 105, chillyY - 115, u) - Math.sin(u * Math.PI) * 115;
    drawFish(ctx, fx, fy, 50, -2.3 + u * Math.PI * 1.4);
  }

  // 5. Floating happy hearts & golden sparkles rising above the 3 penguins!
  const hearts = [
    { x: flowerX - 10, baseY: flowerY - 220, phase: 0.0, col: '#ff8fb1' },
    { x: penpenX + 8, baseY: penpenY - 225, phase: 0.35, col: '#ffd24d' },
    { x: chillyX + 8, baseY: chillyY - 230, phase: 0.68, col: '#ff6e6e' },
  ];
  for (const hr of hearts) {
    const p = (tt * 0.55 + hr.phase) % 1;
    ctx.save();
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.92;
    drawHeart(ctx, hr.x + Math.sin(p * Math.PI * 2) * 14, hr.baseY - p * 68, 0.85 + Math.sin(p * Math.PI) * 0.25, hr.col);
    ctx.restore();
  }
  for (let i = 0; i < 8; i++) {
    const pulse = Math.max(0, Math.sin(tt * 4 + i * 1.4));
    if (pulse < 0.25) continue;
    const sx = w / 2 - 360 + i * 102;
    const sy = blanketY - 210 + (i % 3) * 32;
    drawSparkle(ctx, sx, sy, 6 * pulse, i % 2 === 0 ? '#fff6a8' : '#ffb8d0');
  }

  if (showBanner) drawBanner(ctx, w, tt);

  ctx.restore();
}
