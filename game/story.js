// One run through a level: travel to a scene, fight its waves, move on. No lives: it always reaches the end.
import { Critter } from './critter.js';
import { Ammo } from './ammo.js';
import { History } from './history.js';
import { hitTest } from './hit.js';
import { POINTS, storyTotal, accuracy } from './score.js';
import { PILE } from './level.js';
import { critterArt } from './critter-art.js';
import { FallingHat, HAT_ID } from './hat.js';

const lerp = (a, b, s) => a + (b - a) * s;
const ease = (s) => s * s * (3 - 2 * s);

export class StoryRun {
  /** artFor(kind) gives each critter's art module (tests pass a stub). */
  constructor(level, difficulty, { capacity = null, reloadSeconds = 8 } = {}, artFor = critterArt) {
    this.level = level; this.difficulty = difficulty; this.artFor = artFor;
    this.ammo = new Ammo({ capacity, reloadSeconds });
    this.pile = { x: PILE[0], y: PILE[1], fish: level.fish };
    this.history = new History(0.5);
    this.hat = new FallingHat({ firstAt: 5.5, interval: 14, speed: 100 * (difficulty.critterSpeed ?? 1), scale: difficulty.targetScale ?? 1 });
    this.points = 0; this.darts = 0; this.hits = 0;
    this.critters = []; this.byId = new Map(); this.made = 0;
    this.events = []; // what just happened, for sounds and Penpen's reactions: { type, ... }
    this.sceneIndex = 0; this.startTravel();
  }

  get scene() { return this.level.scenes[this.sceneIndex]; }
  get fish() { return this.pile.fish; }
  get hatFalling() { return this.hat.active; }

  startTravel() { this.phase = 'travel'; this.phaseTime = 0; this.hat.reset(5.5); this.events.push({ type: 'travel' }); }

  startWave(i) {
    this.phase = 'wave'; this.waveIndex = i; this.phaseTime = 0;
    this.pending = [...this.scene.waves[i].spawns].sort((a, b) => a.at - b.at);
    this.critters = []; this.byId.clear();
  }

  get camera() {
    const tr = this.scene.travel;
    if (this.phase !== 'travel') return tr.to;
    const s = ease(Math.min(1, this.phaseTime / tr.seconds));
    return { x: lerp(tr.from.x, tr.to.x, s), y: lerp(tr.from.y, tr.to.y, s), zoom: lerp(tr.from.zoom, tr.to.zoom, s) };
  }

  update(dt, now) {
    this.now = now; this.phaseTime += dt;
    this.ammo.update(dt);
    if (this.phase === 'travel') {
      if (this.phaseTime >= this.scene.travel.seconds) this.startWave(0);
    } else if (this.phase === 'wave') {
      const alive = () => this.critters.filter((c) => !c.done).length;
      while (this.pending.length && this.pending[0].at <= this.phaseTime && alive() < this.difficulty.atOnce) {
        const s = this.pending.shift(), id = `c${++this.made}`;
        const c = new Critter(s.kind, s.plan, this.difficulty, this.artFor(s.kind), id);
        c.now = now; c.shownAt = now;
        this.critters.push(c); this.byId.set(id, c);
        if (s.kind === 'pelican') this.events.push({ type: 'bossEnter', kind: s.kind, x: c.x });
      }
      const world = { pile: this.pile, penpenDucked: this.ammo.ducked, now };
      for (const c of this.critters) {
        const before = this.pile.fish;
        c.update(dt, world);
        if (this.pile.fish < before) this.events.push({ type: 'stolen', kind: c.kind });
      }
      if (this.hat.update(dt)) this.events.push({ type: 'hatSpawn', x: this.hat.x });
      this.history.push(now, [...this.critters.flatMap((c) => c.shapes()), ...this.hat.shape()]);
      if (!this.pending.length && this.critters.every((c) => c.done)) {
        if (this.waveIndex + 1 < this.scene.waves.length) this.startWave(this.waveIndex + 1);
        else if (this.sceneIndex + 1 < this.level.scenes.length) { this.sceneIndex++; this.critters = []; this.startTravel(); }
        else { this.phase = 'done'; this.hat.reset(); this.events.push({ type: 'done' }); }
      }
    }
  }

  /** A dart landed at point (stage units) at time t. */
  shoot(point, t) {
    if (this.phase !== 'wave' || !this.ammo.fire()) return { kind: 'ignored', points: 0 };
    this.darts++;
    if (this.ammo.ducked) this.events.push({ type: 'empty' });
    const id = hitTest(this.history.at(t), point, this.difficulty.pad);
    if (id === HAT_ID) {
      const hr = this.hat.hit();
      if (hr) {
        this.hits++; this.points += hr.points;
        this.events.push({ type: 'hat', points: hr.points, x: hr.x, y: hr.y });
        return { kind: 'hat', points: hr.points };
      }
    }
    const c = id && this.byId.get(id);
    const r = c ? c.hit(t, true) : null;
    if (!r) return { kind: 'miss', points: 0 };
    this.hits++; this.points += r.points;
    if (r.recovered) { this.pile.fish++; this.events.push({ type: 'recovered' }); }
    this.events.push({ type: c.state === 'bonked' ? 'bonk' : 'flinch', kind: c.kind, x: c.x, y: c.y });
    return { kind: 'bonk', points: r.points };
  }

  takeEvents() { const e = this.events; this.events = []; return e; }

  results() {
    return { fish: this.fish, points: this.points, total: storyTotal({ fish: this.fish, points: this.points }), darts: this.darts, hits: this.hits, accuracy: accuracy(this.hits, this.darts) };
  }

  draw(ctx, t) {
    for (const c of [...this.critters].sort((a, b) => a.y - b.y)) c.draw(ctx, t);
    this.hat.draw(ctx, t);
  }
}

export { POINTS };
