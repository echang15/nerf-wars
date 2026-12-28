// Level data: { title, fish, scenes: [{ id, backdrop, travel: { seconds, from: camera, to: camera }, waves: [{ spawns: [{ kind, at, plan }] }] }] }
// A camera is { x, y, zoom }. A spawn's `at` is seconds from the start of its wave; `plan` is { from: [x, y], cover: [[x, y], ...], hp? } in stage units.
import { BASE_SPEED } from './critter.js';

export const BACKDROP_NAMES = ['shore', 'fishingHole', 'woods', 'village', 'iceberg', 'gallery'];
export const KINDS = Object.keys(BASE_SPEED);
export const PILE = [800, 860];
const BOUNDS = { x0: -300, x1: 1900, y0: -300, y1: 1200 };
const HIDE = 1.2, GRAB = 0.4, FLEE_SPEEDUP = 1.3;

const offStage = ([x, y]) => x < BOUNDS.x0 || x > BOUNDS.x1 || y < BOUNDS.y0 || y > BOUNDS.y1;

export function validateLevel(level) {
  const errors = [];
  level.scenes.forEach((scene, i) => {
    const where = `scene ${i + 1} (${scene.id})`;
    if (!BACKDROP_NAMES.includes(scene.backdrop)) errors.push(`${where}: unknown backdrop ${scene.backdrop}`);
    if (!scene.waves?.length) errors.push(`${where}: no waves`);
    for (const [w, wave] of (scene.waves ?? []).entries()) {
      for (const s of wave.spawns) {
        const what = `${where}, wave ${w + 1}, ${s.kind} at ${s.at} s`;
        if (!KINDS.includes(s.kind)) errors.push(`${what}: unknown critter`);
        if (!(s.at >= 0)) errors.push(`${what}: starts before the wave`);
        if ([s.plan.from, ...(s.plan.cover ?? [])].some(offStage)) errors.push(`${what}: a point is far off the stage`);
      }
    }
  });
  return errors;
}

/** How long one critter takes, if nobody hits it. */
function critterTime(spawn, difficulty) {
  const speed = (BASE_SPEED[spawn.kind] ?? 220) * difficulty.critterSpeed, route = [spawn.plan.from, ...(spawn.plan.cover ?? []), PILE];
  let d = 0;
  for (let i = 1; i < route.length; i++) d += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);
  const back = Math.hypot(PILE[0] - spawn.plan.from[0], PILE[1] - spawn.plan.from[1]);
  return d / speed + (spawn.plan.cover?.length ?? 0) * (difficulty.exposed + HIDE) + GRAB + back / (speed * FLEE_SPEEDUP);
}

/** Estimated seconds for the whole level if no critter is ever hit (the longest it can take). */
export function levelLength(level, difficulty) {
  let total = 0;
  for (const scene of level.scenes) {
    total += scene.travel.seconds;
    for (const wave of scene.waves) {
      const times = wave.spawns.map((s) => critterTime(s, difficulty)), avg = times.reduce((a, b) => a + b, 0) / times.length;
      const last = Math.max(...wave.spawns.map((s, i) => s.at + times[i]));
      total += Math.max(last, Math.ceil(wave.spawns.length / difficulty.atOnce) * avg);
    }
  }
  return total;
}
