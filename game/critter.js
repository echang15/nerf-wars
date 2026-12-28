// A critter after Penpen's fish: it comes in, sneaks from cover to cover, grabs a fish and runs. A dart bonks it.
import { sample, worldHits, draw } from './rig.js';
import { POINTS } from './score.js';

export const BASE_SPEED = { gull: 300, fox: 260, seal: 160, puffin: 240, pelican: 140 }; // stage units a second
const HP = { pelican: 5 };
const HIDE = 1.2, GRAB = 0.4, BONKED = 1.0, FLINCH = 0.3, FLEE_SPEEDUP = 1.3;
const HITTABLE = new Set(['enter', 'approach', 'peek', 'grab', 'flee']);

export class Critter {
  /** plan: { from: [x, y], cover: [[x, y], ...], hp? }. art: the character module. id: its hit shapes' id. */
  constructor(kind, plan, difficulty, art, id) {
    this.kind = kind; this.plan = plan; this.difficulty = difficulty; this.art = art; this.id = id;
    [this.x, this.y] = plan.from;
    this.route = [...(plan.cover ?? [])];
    this.hp = plan.hp ?? HP[kind] ?? 1;
    this.speed = (BASE_SPEED[kind] ?? 220) * difficulty.critterSpeed;
    this.carrying = false; this.flip = false; this.flinchUntil = -Infinity;
    this.now = 0; this.shownAt = 0;
    this.set('enter');
  }

  get done() { return this.state === 'gone'; }
  get hittable() { return HITTABLE.has(this.state); }

  set(state) {
    const wasHittable = this.state !== undefined && this.hittable;
    this.state = state; this.stateTime = 0;
    if (this.hittable && !wasHittable) this.shownAt = this.now;
  }

  moveTo([tx, ty], dt, speed) {
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy), step = speed * dt;
    if (Math.abs(dx) > 1) this.flip = dx < 0;
    if (d <= step) { this.x = tx; this.y = ty; return true; }
    this.x += (dx / d) * step; this.y += (dy / d) * step;
    return false;
  }

  /** world: { pile: { x, y, fish }, penpenDucked, now }. The critter that grabs takes the fish off the pile. */
  update(dt, world) {
    this.now = world.now; this.stateTime += dt;
    const pile = [world.pile.x, world.pile.y];
    switch (this.state) {
      case 'enter': case 'approach':
        if (this.moveTo(this.route[0] ?? pile, dt, this.speed)) {
          if (this.route.length) { this.route.shift(); this.set('peek'); } else this.set('grab');
        }
        break;
      case 'peek':
        if (this.stateTime >= this.difficulty.exposed) this.set('hide');
        break;
      case 'hide':
        if (this.stateTime >= HIDE) this.set('approach');
        break;
      case 'grab':
        if (world.penpenDucked) { this.stateTime = 0; break; } // Penpen is guarding it behind the snowbank
        if (!this.carrying && this.stateTime >= GRAB / 2 && world.pile.fish > 0) { world.pile.fish--; this.carrying = true; }
        if (this.stateTime >= GRAB) this.set('flee');
        break;
      case 'flee':
        if (this.moveTo(this.plan.from, dt, this.speed * FLEE_SPEEDUP)) this.set('gone');
        break;
      case 'bonked':
        this.y -= 120 * dt; this.x += (this.flip ? 1 : -1) * 200 * dt;
        if (this.stateTime >= BONKED) this.set('gone');
        break;
    }
  }

  /** A dart at time t. Returns { points, recovered } or null if the critter can't be hit now.
   * seen: the dart was aimed at the critter while it showed (it may have ducked behind cover since). */
  hit(t, seen = false) {
    if (!this.hittable && !(seen && this.state === 'hide')) return null;
    this.hp--;
    if (this.hp > 0) { this.flinchUntil = this.now + FLINCH; return { points: POINTS.flinch, recovered: false }; }
    let points = POINTS.bonk;
    if (t - this.shownAt <= POINTS.quickWindow) points += POINTS.quick;
    const recovered = this.carrying;
    if (recovered) { points += POINTS.recover; this.carrying = false; }
    this.set('bonked');
    return { points, recovered };
  }

  action() {
    if (this.now < this.flinchUntil && this.art.anims.flinch) return 'flinch';
    if (this.state === 'flee' && this.carrying) return 'flee-carrying';
    if (this.state === 'approach') return 'sneak';
    return this.state === 'gone' ? 'idle' : this.state;
  }

  pose() { return sample(this.art.anims[this.action()], this.stateTime); }
  place() { return { x: this.x, y: this.y, scale: 1, flip: this.flip }; }

  shapes() { return this.hittable ? worldHits(this.art, this.place(), this.pose(), this.id) : []; }

  draw(ctx, t) {
    if (this.state === 'gone' || this.state === 'hide') return;
    draw(ctx, this.art, this.place(), this.pose(), { t, carrying: this.carrying, hp: this.hp, bonked: this.state === 'bonked' });
  }
}
