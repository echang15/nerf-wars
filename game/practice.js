// Practice: bullseyes and critter cut-outs, still or moving. Timed (60 s) or free play.
import { LAYOUTS } from './layouts.js';
import { Ammo } from './ammo.js';
import { History } from './history.js';
import { hitTest } from './hit.js';
import { POINTS, accuracy } from './score.js';
import { draw, sample } from './rig.js';
import bullseye, { RADIUS as BULL_R } from './art/bullseye.js';
import cutout, { RADIUS as CUT_R } from './art/cutout.js';
import { FallingHat, HAT_ID } from './hat.js';

const ROPE = 200; // a swinging target hangs this far below its pivot

/** Where target i is at round time tau, and whether it is up. */
export function placeTarget(target, tau, difficulty) {
  const m = target.motion, speed = difficulty.targetSpeed, r = target.size * difficulty.targetScale;
  if (!m) return { x: target.x, y: target.y, r, up: true, angle: 0 };
  if (m.type === 'slide') return { x: target.x + (m.span / 2) * Math.sin((2 * Math.PI * tau * speed) / m.period), y: target.y, r, up: true, angle: 0 };
  if (m.type === 'pop') {
    const up = m.up / speed, down = m.down / speed, phase = tau % (up + down);
    return { x: target.x, y: target.y, r, up: phase < up, angle: 0 };
  }
  const angle = m.angle * Math.sin((2 * Math.PI * tau * speed) / m.period); // swing
  return { x: target.x + ROPE * Math.sin(angle), y: target.y - ROPE + ROPE * Math.cos(angle), r, up: true, angle };
}

export class PracticeRound {
  constructor(layoutName, difficulty, { seconds = 60, capacity = null, reloadSeconds = 8 } = {}) {
    this.layout = LAYOUTS[layoutName]; this.layoutName = layoutName; this.difficulty = difficulty; this.seconds = seconds;
    this.ammo = new Ammo({ capacity, reloadSeconds });
    this.history = new History(0.5);
    this.hat = new FallingHat({ firstAt: 9.0, interval: 15, speed: 105 * difficulty.targetSpeed, scale: difficulty.targetScale });
    this.tau = 0; this.points = 0; this.darts = 0; this.hits = 0;
    this.marks = []; this.offsets = []; this.events = [];
  }

  get done() { return this.seconds !== null && this.tau >= this.seconds; }
  get timeLeft() { return this.seconds === null ? null : Math.max(0, this.seconds - this.tau); }
  get hatFalling() { return this.hat.active; }

  placed() { return this.layout.map((t, i) => ({ ...placeTarget(t, this.tau, this.difficulty), target: t, id: `t${i}` })); }

  shapes() { return this.placed().filter((p) => p.up).map((p) => ({ id: p.id, kind: 'circle', x: p.x, y: p.y, r: p.r })); }

  update(dt, now) {
    if (this.done) return;
    this.now = now; this.tau += dt;
    this.ammo.update(dt);
    if (this.hat.update(dt)) this.events.push({ type: 'hatSpawn', x: this.hat.x });
    this.history.push(now, [...this.shapes(), ...this.hat.shape()]);
    if (this.done) { this.hat.reset(); this.events.push({ type: 'done' }); }
  }

  shoot(point, t) {
    if (this.done || !this.ammo.fire()) return { kind: 'ignored', points: 0 };
    this.darts++;
    if (this.ammo.ducked) this.events.push({ type: 'empty' });
    const snapshot = this.history.at(t), id = hitTest(snapshot, point, this.difficulty.pad);
    if (!id) { this.marks.push({ ...point, t, kind: 'miss' }); return { kind: 'miss', points: 0 }; }
    if (id === HAT_ID) {
      const hr = this.hat.hit();
      if (hr) {
        this.hits++; this.points += hr.points;
        this.marks.push({ ...point, t, kind: 'hat' });
        this.events.push({ type: 'hat', points: hr.points, x: hr.x, y: hr.y });
        return { kind: 'hat', points: hr.points };
      }
      this.marks.push({ ...point, t, kind: 'miss' });
      return { kind: 'miss', points: 0 };
    }
    const shape = snapshot.find((s) => s.id === id), target = this.layout[Number(id.slice(1))];
    this.hits++;
    if (target.kind === 'cutout') {
      this.points += POINTS.cutout; this.marks.push({ ...point, t, kind: 'cutout' }); this.events.push({ type: 'cutout' });
      return { kind: 'cutout', points: POINTS.cutout };
    }
    const d = Math.hypot(point.x - shape.x, point.y - shape.y) / shape.r, ring = d <= 1 / 3 ? 0 : d <= 2 / 3 ? 1 : 2;
    const points = POINTS.bullseye[ring];
    this.points += points;
    this.offsets.push({ dx: point.x - shape.x, dy: point.y - shape.y });
    this.marks.push({ ...point, t, kind: 'ring' }); this.events.push({ type: 'ring', ring });
    return { kind: 'ring', points, ring };
  }

  draw(ctx, t) {
    for (const p of this.placed()) {
      if (!p.up) continue;
      const art = p.target.kind === 'bullseye' ? bullseye : cutout, scale = p.r / (art === bullseye ? BULL_R : CUT_R);
      ctx.save();
      if (p.angle) { ctx.translate(p.x, p.y); ctx.rotate(-p.angle); ctx.translate(-p.x, -p.y); }
      draw(ctx, art, { x: p.x, y: p.y, scale, flip: false }, sample(art.anims.idle, t), { t, critter: p.target.critter });
      ctx.restore();
    }
    this.hat.draw(ctx, t);
  }

  takeEvents() { const e = this.events; this.events = []; return e; }

  results() {
    const n = this.offsets.length, avg = n ? { dx: this.offsets.reduce((a, o) => a + o.dx, 0) / n, dy: this.offsets.reduce((a, o) => a + o.dy, 0) / n } : null;
    return { points: this.points, darts: this.darts, hits: this.hits, accuracy: accuracy(this.hits, this.darts), offsets: this.offsets, averageOffset: avg };
  }
}
