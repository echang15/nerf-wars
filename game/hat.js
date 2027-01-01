// Chilly's falling hat: a drifting high-value bonus target that floats down across the stage.
import { draw as drawRig, sample } from './rig.js';
import { POINTS } from './score.js';
import chillyhat, { RADIUS } from './art/chillyhat.js';

export const HAT_ID = 'chillyhat';

export class FallingHat {
  constructor({ firstAt = 6.0, interval = 15.0, speed = 105, scale = 1, rng = Math.random } = {}) {
    this.firstAt = firstAt;
    this.interval = interval;
    this.speed = speed;
    this.scale = scale;
    this.rng = rng;
    this.state = 'idle'; // 'idle' | 'falling' | 'hit'
    this.timer = firstAt;
    this.baseX = 800;
    this.x = 800;
    this.y = -80;
    this.age = 0;
    this.hitAge = 0;
    this.phase = 0;
  }

  /** True while Chilly's hat is actively drifting down the screen (so Chilly appears hatless!). */
  get active() { return this.state === 'falling'; }

  reset(delay = this.firstAt) {
    this.state = 'idle';
    this.timer = delay;
    this.age = 0;
    this.hitAge = 0;
  }

  spawn(x = null) {
    this.state = 'falling';
    this.baseX = x ?? (300 + this.rng() * 1000);
    this.phase = this.rng() * Math.PI * 2;
    this.x = this.baseX;
    this.y = -64;
    this.age = 0;
  }

  update(dt) {
    if (this.state === 'idle') {
      this.timer -= dt;
      if (this.timer <= 0) { this.spawn(); return true; }
    } else if (this.state === 'falling') {
      this.age += dt;
      this.y += this.speed * dt;
      this.x = this.baseX + Math.sin(this.age * 2.3 + this.phase) * 78;
      if (this.y > 965) {
        this.state = 'idle';
        this.timer = this.interval * (0.85 + this.rng() * 0.3);
      }
    } else if (this.state === 'hit') {
      this.hitAge += dt;
      if (this.hitAge >= 0.45) {
        this.state = 'idle';
        this.timer = this.interval * (0.85 + this.rng() * 0.3);
      }
    }
    return false;
  }

  shape() {
    if (this.state !== 'falling') return [];
    return [{ id: HAT_ID, kind: 'circle', x: this.x, y: this.y, r: RADIUS * this.scale }];
  }

  hit() {
    if (this.state !== 'falling') return null;
    this.state = 'hit';
    this.hitAge = 0;
    return { points: POINTS.chillyHat, x: this.x, y: this.y };
  }

  draw(ctx, now) {
    if (this.state === 'idle') return;
    // Sparkling golden trail drifting behind the falling hat so players spot it easily
    if (this.state === 'falling') {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const back = (i + 1) * 0.14;
        const t = Math.max(0, this.age - back);
        const sx = this.baseX + Math.sin(t * 2.3 + this.phase) * 78 + Math.cos(now * 6 + i * 2) * 14;
        const sy = this.y - (i + 1) * 26;
        const r = (7 - i * 1.2) * (0.7 + 0.3 * Math.sin(now * 10 + i * 1.7));
        ctx.globalAlpha = 0.78 - i * 0.16;
        ctx.fillStyle = i % 2 === 0 ? '#fff5a6' : '#ffd038';
        ctx.beginPath();
        ctx.moveTo(sx, sy - r * 1.5); ctx.lineTo(sx + r * 0.4, sy - r * 0.4);
        ctx.lineTo(sx + r * 1.5, sy); ctx.lineTo(sx + r * 0.4, sy + r * 0.4);
        ctx.lineTo(sx, sy + r * 1.5); ctx.lineTo(sx - r * 0.4, sy + r * 0.4);
        ctx.lineTo(sx - r * 1.5, sy); ctx.lineTo(sx - r * 0.4, sy - r * 0.4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    const anim = this.state === 'hit' ? chillyhat.anims.bonked : chillyhat.anims.fall;
    const animT = this.state === 'hit' ? this.hitAge : this.age;
    drawRig(ctx, chillyhat, { x: this.x, y: this.y, scale: this.scale, flip: false }, sample(anim, animT), { t: now });
  }
}
