// Choreographed animated intro starring crocheted Penpen moving around his snowy world,
// built entirely from the real game rigs, crocheted sprites, and painted backdrops.
import { BACKDROPS, drawBackdrop } from './backdrops.js';
import { draw as drawRig, sample } from './rig.js';
import { PALETTE as C, flat, ellipse, ink } from './style.js';
import { fish } from './artkit.js';
import penpen from './art/penpen.js';
import flower from './art/flower.js';
import chilly from './art/chilly.js';
import gull from './art/gull.js';
import seal from './art/seal.js';
import fox from './art/fox.js';
import puffin from './art/puffin.js';
import pelican from './art/pelican.js';
import fishpile from './art/fishpile.js';

export const INTRO_DURATION = 16.0;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, s) => a + (b - a) * s;
const ease = (s) => { const c = clamp(s); return c * c * (3 - 2 * c); };
const easeOut = (s) => { const c = clamp(s); return 1 - (1 - c) * (1 - c); };

/** Custom energetic waddle-hop pose for Penpen walking/sliding across his world. */
function waddlePose(t, speed = 10, lean = 0) {
  const s = Math.sin(t * speed);
  const hop = Math.abs(Math.cos(t * speed));
  return {
    body: { y: -hop * 16, rot: s * 0.12 + lean, sx: 1 + (1 - hop) * 0.05, sy: 1 - (1 - hop) * 0.05 },
    head: { rot: -s * 0.07 + lean * 0.4, y: -hop * 3 },
    flipperL: { rot: 0.35 + s * 0.45 },
    flipperR: { rot: -0.35 + s * 0.45 },
    footL: { y: Math.max(0, -s) * -14, rot: s * 0.25 },
    footR: { y: Math.max(0, s) * -14, rot: -s * 0.25 },
  };
}

/** Playful snow-slide pose for Penpen zooming across the village plaza! */
function slidePose(t) {
  const bob = Math.sin(t * 14);
  return {
    body: { y: -8 + bob * 5, rot: -0.22, sx: 1.08, sy: 0.94 },
    head: { rot: 0.16 },
    flipperL: { rot: 1.3 + bob * 0.25 },
    flipperR: { rot: -1.3 - bob * 0.25 },
    footL: { rot: 0.4 },
    footR: { rot: -0.4 },
  };
}

function groundShadow(ctx, x, y, rx, ry = rx * 0.24) {
  flat(ctx, ellipse(x, y, rx, ry), 'rgba(20, 34, 52, 0.26)');
}

function arcadeText(ctx, text, x, y, size, align = 'center', topCol = '#fff6cf', botCol = '#ffd038') {
  ctx.save();
  ctx.font = `900 ${size}px "Fredoka", "Cooper Black", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.fillStyle = C.ink;
  ctx.fillText(text, x, y + Math.max(3, size * 0.08));
  ctx.lineWidth = Math.max(5, size * 0.2);
  ctx.strokeStyle = C.ink;
  ctx.strokeText(text, x, y);
  const g = ctx.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
  g.addColorStop(0, topCol);
  g.addColorStop(1, botCol);
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawCaption(ctx, text, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const w = Math.min(960, Math.max(460, text.length * 19 + 80)), h = 62, x = 800 - w / 2, y = 34;
  ctx.fillStyle = 'rgba(27, 20, 16, 0.88)';
  ctx.beginPath(); ctx.roundRect(x, y + 5, w, h, 22); ctx.fill();
  ctx.fillStyle = 'rgba(34, 24, 20, 0.88)';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 22); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 232, 150, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 18); ctx.stroke();
  arcadeText(ctx, text, 800, y + h / 2 + 1, 28, 'center', '#fff8d6', '#ffd24d');
  ctx.restore();
}

function drawStarburst(ctx, x, y, rOuter, rInner, spikes, fill) {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.ink;
  ctx.stroke();
}

/** Crisp flying black-tipped orange Nerf dart streaking toward a critter. */
function drawFlyingDart(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Speed trail streaks
  ctx.strokeStyle = 'rgba(255, 245, 190, 0.85)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-40, -10); ctx.lineTo(-105, -10);
  ctx.moveTo(-36, 0); ctx.lineTo(-130, 0);
  ctx.moveTo(-40, 10); ctx.lineTo(-105, 10);
  ctx.stroke();
  // Foam body
  ink(ctx, (c) => c.roundRect(-34, -12, 48, 24, 8), '#ff9d24', 4.5);
  // Gloss highlight
  flat(ctx, (c) => c.roundRect(-28, -8, 34, 6, 3), 'rgba(255,244,190,0.65)');
  // Black dart nose tip
  ink(ctx, (c) => c.roundRect(8, -12, 22, 24, 9), '#221c1a', 4.5);
  ctx.restore();
}

/** Snow puff footprints trailing behind Penpen as he waddles or slides. */
function drawSnowPuffs(ctx, baseX, y, t, dir = 1) {
  for (let i = 0; i < 4; i++) {
    const p = (t * 2.2 + i * 0.25) % 1;
    const x = baseX - dir * (28 + p * 95);
    const yy = y - 6 - Math.sin(p * Math.PI) * 24;
    const r = (12 - p * 8) * (0.8 + 0.3 * Math.sin(i * 3));
    if (r <= 1) continue;
    ctx.save();
    ctx.globalAlpha = (1 - p) * 0.8;
    ink(ctx, ellipse(x, yy, r, r * 0.85), '#ffffff', 3);
    ctx.restore();
  }
}

/** Deterministic confetti + comic stars radiating from a point at age dt. */
function drawBurstParticles(ctx, cx, cy, dt, count = 16) {
  if (dt < 0 || dt > 1.0) return;
  const cols = ['#ffe14d', '#ff7b29', '#ff3b30', '#4dd8ff', '#ffffff'];
  const u = dt / 1.0;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (i % 3) * 0.12;
    const spd = 170 + ((i * 67) % 180);
    const x = cx + Math.cos(a) * spd * dt;
    const y = cy + Math.sin(a) * spd * dt - 80 * dt + 220 * dt * dt;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - u * u);
    ctx.translate(x, y);
    ctx.rotate(dt * (i % 2 ? 7 : -7) + i);
    const r = (11 + (i % 3) * 3) * (1.1 - u * 0.45);
    if (i % 2 === 0) {
      drawStarburst(ctx, 0, 0, r, r * 0.45, 5, cols[i % cols.length]);
    } else {
      ctx.fillStyle = cols[i % cols.length];
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.rect(-r * 0.65, -r * 0.4, r * 1.3, r * 0.8); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
}

/** Cartoon radial iris-wipe / soft snow-flash transition between acts. */
function drawSceneWipe(ctx, w, h, t, cutT) {
  const d = Math.abs(t - cutT);
  if (d > 0.24) return;
  const a = 1 - d / 0.24;
  ctx.save();
  ctx.fillStyle = `rgba(255, 250, 236, ${a * a * 0.92})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Renders the complete 16-second animated intro at exact timestamp t (0..16s). */
export function drawIntro(ctx, t, w = 1600, h = 900) {
  const tt = clamp(t, 0, INTRO_DURATION);
  ctx.save();

  // ---- ACT 1 (0.0 – 4.2s): Sunny morning on The Shore — Penpen waddles in with his bucket!
  if (tt < 4.2) {
    const camX = lerp(-340, 20, ease(tt / 3.8));
    drawBackdrop(ctx, BACKDROPS.shore, { x: camX, y: 0, zoom: 1 + 0.04 * ease(tt / 4.2) }, w, h, tt);

    const walkU = ease(tt / 2.65);
    const px = lerp(-120, 610, walkU);
    const py = 832;
    const bx = lerp(40, 820, walkU);
    const by = 824;

    // Bucket & Penpen ground shadows
    groundShadow(ctx, bx, by - 4, 88);
    groundShadow(ctx, px, py - 4, 72);

    // Snow puffs while Penpen waddles in
    if (tt < 2.65) drawSnowPuffs(ctx, px, py, tt, 1);

    // Fish bucket jostles cheerfully as Penpen nudges it along
    const bPose = tt < 2.65
      ? { bucket: { rot: Math.sin(tt * 10) * 0.07, y: -Math.abs(Math.sin(tt * 10)) * 8 } }
      : sample(fishpile.anims.idle, tt);
    drawRig(ctx, fishpile, { x: bx, y: by, scale: 0.92, flip: false }, bPose, { fish: 10 });

    // Penpen waddles in, then jumps into a joyful cheer while Flower & Chilly wave alongside!
    const pPose = tt < 2.65 ? waddlePose(tt, 11, 0.06) : sample(penpen.anims.cheer, (tt - 2.65) % 0.85);
    drawRig(ctx, penpen, { x: px, y: py, scale: 0.92, flip: false }, pPose, { t: tt });

    // Flower & Chilly cheering from the snowy banks
    const fx = lerp(240, 390, walkU), cx = lerp(1380, 1180, walkU);
    groundShadow(ctx, fx, 818, 62);
    groundShadow(ctx, cx, 818, 64);
    drawRig(ctx, flower, { x: fx, y: 822, scale: 0.82, flip: false }, sample(flower.anims.wave, tt), { t: tt });
    drawRig(ctx, chilly, { x: cx, y: 822, scale: 0.82, flip: true }, sample(chilly.anims.wave, tt + 0.3), { t: tt });

    // Cheer sparkles at 2.75s above Penpen's head
    if (tt > 2.75 && tt < 3.8) drawBurstParticles(ctx, px, py - 335, tt - 2.75, 10);

    const capA = tt < 0.35 ? tt / 0.35 : tt > 3.6 ? (4.2 - tt) / 0.6 : 1;
    drawCaption(ctx, 'A sunny morning with Penpen, Flower & Chilly...', clamp(capA));
  }

  // ---- ACT 2A (4.2 – 6.2s): The Snowy Woods — Penpen explores, Fox & Puffin sneak behind!
  else if (tt < 6.2) {
    const lt = tt - 4.2;
    drawBackdrop(ctx, BACKDROPS.woods, { x: lerp(-180, 120, ease(lt / 2.0)), y: 0, zoom: 1.03 }, w, h, tt);

    // Sneaky crocheted Fox peeking out from behind the left pine (330, 700)
    const foxX = lerp(240, 415, ease(clamp((lt - 0.15) / 0.9)));
    groundShadow(ctx, foxX, 745, 70);
    drawRig(ctx, fox, { x: foxX, y: 745, scale: 1.0, flip: false }, sample(fox.anims.sneak, lt), { t: tt });

    // Zippy crocheted Puffin darting in from the right!
    const pufX = lerp(1680, 1060, ease(clamp((lt - 0.35) / 1.4)));
    groundShadow(ctx, pufX, 775, 48);
    drawRig(ctx, puffin, { x: pufX, y: 775, scale: 1.05, flip: true }, sample(puffin.anims.enter, lt), { t: tt });

    // Penpen waddling right, then noticing the critters and reacting worried!
    const stopAt = 1.15;
    const px = lerp(520, 790, ease(clamp(lt / stopAt)));
    const py = 842;
    const spotted = lt > stopAt;
    groundShadow(ctx, px, py - 4, 70);
    if (!spotted) drawSnowPuffs(ctx, px, py, lt, 1);
    const pPose = spotted ? sample(penpen.anims.worried, lt - stopAt) : waddlePose(lt, 12, 0.05);
    drawRig(ctx, penpen, { x: px, y: py, scale: 0.92, flip: spotted }, pPose, { t: tt, worried: spotted });

    drawCaption(ctx, 'Uh-oh! Sneaky critters are after his fish!', 1);
  }

  // ---- ACT 2B (6.2 – 8.2s): The Igloo Village — Penpen zooms past Seal & glowing igloos!
  else if (tt < 8.2) {
    const lt = tt - 6.2;
    drawBackdrop(ctx, BACKDROPS.village, { x: lerp(160, -160, ease(lt / 2.0)), y: 0, zoom: 1.04 }, w, h, tt);

    // Goofy crocheted Seal bouncing across the snowy plaza
    const sealX = lerp(240, 620, ease(lt / 2.0));
    groundShadow(ctx, sealX, 760, 78);
    drawRig(ctx, seal, { x: sealX, y: 760, scale: 1.05, flip: false }, sample(seal.anims.enter, lt), { t: tt });

    // Penpen zooming/sliding energetically from right to left back toward his bucket!
    const px = lerp(1460, 760, easeOut(lt / 1.9));
    const py = 838;
    groundShadow(ctx, px, py - 4, 76);
    drawSnowPuffs(ctx, px, py, lt, -1);
    drawRig(ctx, penpen, { x: px, y: py, scale: 0.94, flip: true }, slidePose(lt), { t: tt });

    // Puffin hopping behind an igloo on the right
    drawRig(ctx, puffin, { x: 1290, y: 735, scale: 0.95, flip: true }, sample(puffin.anims.peek, lt), { t: tt });

    drawCaption(ctx, 'Race back to guard the bucket!', 1);
  }

  // ---- ACT 3 (8.2 – 12.6s): The Shore Showdown — Gull snatches a fish, gets BONKED by a Nerf dart!
  else if (tt < 12.6) {
    const lt = tt - 8.2;
    const bonkAt = 2.15;
    const hitAge = lt - bonkAt;

    // Punchy camera shake right at BONK!
    ctx.save();
    if (hitAge >= 0 && hitAge < 0.28) {
      const dec = (1 - hitAge / 0.28) * 14;
      ctx.translate(Math.sin(hitAge * 95) * dec, Math.cos(hitAge * 110) * dec);
    }

    const zoom = 1.0 + 0.06 * ease(clamp(lt / 1.8));
    drawBackdrop(ctx, BACKDROPS.shore, { x: 0, y: 0, zoom }, w, h, tt);

    const bucketX = 820, bucketY = 822;
    const fishCount = lt < 1.15 ? 10 : lt < 3.15 ? 9 : 10;
    const jostling = (lt >= 1.12 && lt < 1.52) || (lt >= 3.12 && lt < 3.55);
    const bPose = jostling
      ? sample(fishpile.anims.jostle, lt < 2 ? lt - 1.12 : lt - 3.12)
      : sample(fishpile.anims.idle, lt);
    groundShadow(ctx, bucketX, bucketY - 4, 88);
    drawRig(ctx, fishpile, { x: bucketX, y: bucketY, scale: 0.95, flip: false }, bPose, { fish: fishCount });

    // Penpen on the left: worried when gull steals, cheering once rescued!
    const px = 560, py = 832;
    groundShadow(ctx, px, py - 4, 72);
    const isWorried = lt >= 0.9 && lt < bonkAt + 0.1;
    const isCheering = lt >= bonkAt + 0.1;
    const pPose = isCheering
      ? sample(penpen.anims.cheer, (lt - bonkAt - 0.1) % 0.85)
      : isWorried
        ? sample(penpen.anims.worried, lt)
        : waddlePose(lt, 8);
    drawRig(ctx, penpen, { x: px, y: py, scale: 0.92, flip: false }, pPose, { t: tt, worried: isWorried });

    // Gull swoops in from top-right (0..1.15s), grabs fish (1.15..1.45s), flees up-right (1.45..2.15s), gets BONKED!
    let gx, gy, gAction, gFlip = true, gCarrying = false, gBonked = false, gAnimT = lt;
    if (lt < 1.15) {
      const u = ease(lt / 1.15);
      gx = lerp(1680, 860, u);
      gy = lerp(60, 745, u);
      gAction = 'enter';
    } else if (lt < 1.45) {
      gx = 860; gy = 745; gAction = 'grab'; gAnimT = lt - 1.15;
    } else if (lt < bonkAt) {
      const u = ease((lt - 1.45) / (bonkAt - 1.45));
      gx = lerp(860, 1140, u);
      gy = lerp(745, 390, u);
      gFlip = false; gCarrying = true; gAction = 'flee-carrying'; gAnimT = lt - 1.45;
    } else {
      const u = clamp((lt - bonkAt) / 1.3);
      gx = 1140 + u * 340;
      gy = 390 - u * 160 + u * u * 110;
      gFlip = false; gBonked = true; gAction = 'bonked'; gAnimT = lt - bonkAt;
    }
    if (lt < bonkAt + 1.35) {
      drawRig(ctx, gull, { x: gx, y: gy, scale: 1.08, flip: gFlip }, sample(gull.anims[gAction], gAnimT), { t: tt, carrying: gCarrying, bonked: gBonked });
    }

    // Flying Nerf dart streaking in from bottom-left right into the fleeing gull (1.82..2.15s)!
    if (lt >= 1.82 && lt < bonkAt) {
      const u = (lt - 1.82) / (bonkAt - 1.82);
      const dx = lerp(240, 1135, u);
      const dy = lerp(780, 345, u);
      drawFlyingDart(ctx, dx, dy, Math.atan2(345 - 780, 1135 - 240));
    }

    // Comic BONK starburst, particles, feathers & bouncing callout!
    if (hitAge >= 0 && hitAge < 1.15) {
      if (hitAge < 0.45) {
        const fs = hitAge / 0.45;
        ctx.save();
        ctx.globalAlpha = 1 - fs;
        ctx.translate(1140, 340);
        ctx.rotate(fs * 0.5);
        ctx.scale(0.5 + fs * 1.1, 0.5 + fs * 1.1);
        drawStarburst(ctx, 0, 0, 82, 38, 10, '#ff5722');
        drawStarburst(ctx, 0, 0, 48, 22, 10, '#fff9b0');
        ctx.restore();
      }
      drawBurstParticles(ctx, 1140, 340, hitAge, 18);
      if (hitAge < 0.95) {
        const pop = hitAge < 0.15 ? 0.5 + (hitAge / 0.15) * 0.65 : 1.15 - (hitAge - 0.15) * 0.2;
        ctx.save();
        ctx.globalAlpha = hitAge > 0.7 ? (0.95 - hitAge) / 0.25 : 1;
        arcadeText(ctx, 'BONK! +100', 1140, 260 - hitAge * 70, Math.round(58 * pop), 'center', '#fff9a6', '#ff881a');
        ctx.restore();
      }
    }

    // Rescued crocheted fish arcs gracefully right back into Penpen's bucket (2.15..3.15s)!
    if (lt >= bonkAt && lt < 3.15) {
      const u = (lt - bonkAt) / (3.15 - bonkAt);
      const fx = lerp(1140, bucketX, u);
      const fy = lerp(350, bucketY - 115, u) - Math.sin(u * Math.PI) * 190;
      fish(ctx, fx, fy, 74, -0.5 + u * Math.PI * 2);
    }

    // Sparkle burst when fish lands safely back in bucket!
    if (lt >= 3.15 && lt < 4.1) {
      drawBurstParticles(ctx, bucketX, bucketY - 115, lt - 3.15, 12);
      if (lt < 3.95) arcadeText(ctx, 'FISH SAVED!', bucketX, bucketY - 190 - (lt - 3.15) * 45, 42, 'center', '#e6ffff', '#5cd6ff');
    }

    ctx.restore();
    drawCaption(ctx, lt < bonkAt ? 'Bonk the thieves before they escape!' : 'Every bonk saves a fish!', 1);
  }

  // ---- ACT 4 (12.6 – 16.0s): The Big Iceberg — King Pelican boss tease & PENPEN DEFENSE title slam!
  else {
    const lt = tt - 12.6;
    drawBackdrop(ctx, BACKDROPS.iceberg, { x: lerp(220, 0, ease(lt / 1.8)), y: 0, zoom: 1.0 + 0.05 * ease(lt / 3.4) }, w, h, tt);

    // King Pelican swooping grandly across the blazing sunset sky!
    const pelX = lerp(1820, 1140, easeOut(lt / 1.7));
    const pelY = 560 + Math.sin(lt * 4.5) * 18;
    drawRig(ctx, pelican, { x: pelX, y: pelY, scale: 1.08, flip: true }, sample(pelican.anims.enter, lt), { t: tt, hp: 5 });

    // Penpen, Flower, and Chilly standing heroically beside the full fish bucket!
    const bx = 590, by = 825;
    const fx = 185, fy = 838;
    const px = 385, py = 835;
    const cx = 805, cy = 838;
    groundShadow(ctx, bx, by - 4, 86);
    groundShadow(ctx, fx, fy - 4, 68);
    groundShadow(ctx, px, py - 4, 74);
    groundShadow(ctx, cx, cy - 4, 70);
    drawRig(ctx, fishpile, { x: bx, y: by, scale: 0.9, flip: false }, sample(fishpile.anims.idle, lt), { fish: 10 });
    drawRig(ctx, flower, { x: fx, y: fy, scale: 0.88, flip: false }, sample(lt < 1.0 ? flower.anims.wave : flower.anims.cheer, lt), { t: tt });
    const heroPose = lt < 1.0 ? waddlePose(lt, 9) : sample(penpen.anims.cheer, (lt - 1.0) % 0.9);
    drawRig(ctx, penpen, { x: px, y: py, scale: 0.96, flip: false }, heroPose, { t: tt });
    drawRig(ctx, chilly, { x: cx, y: cy, scale: 0.88, flip: true }, sample(lt < 1.0 ? chilly.anims.wave : chilly.anims.cheer, lt + 0.25), { t: tt });

    // Dramatic Arcade Title Slam at lt = 1.05s!
    if (lt >= 1.05) {
      const st = lt - 1.05;
      const slam = st < 0.24 ? lerp(2.2, 0.95, easeOut(st / 0.24)) : st < 0.38 ? lerp(0.95, 1.03, (st - 0.24) / 0.14) : 1 + Math.sin(st * 3.5) * 0.015;
      if (st < 1.0) drawBurstParticles(ctx, 800, 220, st, 20);
      ctx.save();
      ctx.translate(800, 205);
      ctx.scale(slam, slam);
      // Warm glow behind title
      const g = ctx.createRadialGradient(0, 0, 20, 0, 0, 380);
      g.addColorStop(0, 'rgba(255, 220, 80, 0.45)');
      g.addColorStop(1, 'rgba(255, 120, 20, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(-420, -160, 840, 320);
      arcadeText(ctx, 'PENPEN DEFENSE', 0, 0, 108, 'center', '#fff8ad', '#ff7b1c');
      arcadeText(ctx, '★ DEFEND THE FISH! ★', 0, 86, 40, 'center', '#ffffff', '#8ce8ff');
      ctx.restore();
    }
  }

  // Soft snow-flash transitions at act cuts + gentle fade-in/out
  for (const cut of [4.2, 6.2, 8.2, 12.6]) drawSceneWipe(ctx, w, h, tt, cut);

  if (tt < 0.35) {
    ctx.fillStyle = `rgba(18, 14, 22, ${1 - tt / 0.35})`;
    ctx.fillRect(0, 0, w, h);
  } else if (tt > INTRO_DURATION - 0.45) {
    ctx.fillStyle = `rgba(18, 14, 22, ${(tt - (INTRO_DURATION - 0.45)) / 0.45})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Warm arcade cinema vignette
  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(18,12,24,0.24)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();
}

/** Sound cues synchronized with the storyboard timestamps (for live Web Audio playback). */
export const INTRO_CUES = [
  { at: 0.15, sound: 'introFanfare' },
  { at: 2.68, sound: 'cheer' },
  { at: 4.18, sound: 'whoosh' },
  { at: 5.35, sound: 'boing' },
  { at: 6.18, sound: 'whoosh' },
  { at: 8.18, sound: 'whoosh' },
  { at: 9.35, sound: 'stolen' },
  { at: 10.35, sound: 'bonk' },
  { at: 11.35, sound: 'slide' },
  { at: 12.58, sound: 'whoosh' },
  { at: 13.65, sound: 'introTitle' },
];
