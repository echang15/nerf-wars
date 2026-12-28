// Shows every character playing each of its actions in turn. ?hits outlines the hit shapes. ?backdrop=<name> shows a backdrop.
import { ALL } from './art/index.js';
import { draw, sample, worldHits } from './rig.js';
import { PALETTE } from './style.js';

const params = new URLSearchParams(location.search), showHits = params.has('hits');
const ctx = document.getElementById('c').getContext('2d');
const HOLD = 1.6;
let backdrop = null;
if (params.get('backdrop')) {
  const { BACKDROPS, drawBackdrop } = await import('./backdrops.js');
  backdrop = { b: BACKDROPS[params.get('backdrop')], drawBackdrop };
}

function frame(now) {
  const t = now / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.paper; ctx.fillRect(0, 0, 1600, 900);
  if (backdrop) backdrop.drawBackdrop(ctx, backdrop.b, { x: Math.sin(t * 0.3) * 200, y: 0, zoom: 1 }, 1600, 900, t);
  const cols = Math.min(ALL.length, 4), w = 1600 / cols;
  ALL.forEach((art, i) => {
    const actions = Object.keys(art.anims), action = actions[Math.floor(t / HOLD) % actions.length];
    const place = { x: w * (i % cols) + w / 2, y: 400 + 430 * Math.floor(i / cols), scale: Math.min(1, 300 / art.rig.height), flip: false };
    const pose = sample(art.anims[action], t % HOLD);
    draw(ctx, art, place, pose, { t, worried: action === 'worried', carrying: action === 'flee-carrying', hp: 1 });
    if (showHits) {
      ctx.strokeStyle = '#ff00aa'; ctx.lineWidth = 3;
      for (const h of worldHits(art, place, pose, art.name)) {
        ctx.beginPath();
        if (h.kind === 'circle') ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
        else { ctx.lineWidth = h.r * 2; ctx.moveTo(h.x1, h.y1); ctx.lineTo(h.x2, h.y2); ctx.globalAlpha = 0.4; }
        ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 3;
      }
    }
    ctx.fillStyle = PALETTE.ink; ctx.font = '700 28px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${art.name}: ${action}`, place.x, place.y + 60);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
