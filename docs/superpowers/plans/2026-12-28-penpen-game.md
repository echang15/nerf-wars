# Penpen Defense — Game Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The browser game: an on-rails story where Penpen the penguin defends a fish pile from cartoon critters, and a practice mode with static and moving targets, all drawn in code in a 1950s cartoon style, taking hits from the mouse or the dart tracker.

**Architecture:** Plain ES modules in `game/`, no build step, Canvas 2D. Game rules (hit testing, critters, story run, ammo, practice, scoring) are pure modules tested with `node --test`; drawing is separated behind an art contract so art can be replaced later. Hits arrive from the server's WebSocket as tarp metres plus age, and are tested against what was on screen when the dart landed.

**Tech Stack:** JavaScript (ES2022 modules), Canvas 2D, Web Audio, Node 20+ `node --test`. Python server from the tracker plan.

**Spec:** `docs/superpowers/specs/2026-12-28-penpen-defense-design.md`. Server contract: "Contract with the game" in `docs/superpowers/plans/2026-12-28-penpen-tracker.md`. This plan needs only the tracker plan's Task 6 (server), and runs fully with the mouse before any camera works; `python -m penpen synthetic` gives camera-style hits.

## Global Constraints

- Name on screen: **Penpen Defense**. Hero: **Penpen**, an original cartoon penguin. Nothing copied from Chilly Willy or any existing cartoon: no names, designs or music.
- Look: 1950s theatrical cartoon: flat fills, bold ink outlines, squash-and-stretch, limited palette, slapstick. No gore, no death, nothing aimed at Penpen. Critters are bonked: stars, feathers, squash, tumble off.
- No lives, no game over: a story run always reaches the end.
- Players are 8 and up and stand at least 4 ft from the tarp; screens may use words.
- Stage units: the picture is `1600` wide and `1600 * imageHeight / imageWidth` high (900 at 16:9), origin top-left, y down. All rules work in stage units.
- Time: seconds, `performance.now() / 1000`. A camera hit landed at `now - age - displayLag`.
- Copy Snapshot's `game/screen.js` and `game/clicker.js` (from `../Snapshot/game/`) verbatim; don't import from `../Snapshot`.
- No libraries. Sound synthesized with Web Audio. No music.
- Tests: `npm test` runs `node --test tests/js/`.

## Review Focus

1. **Two darts hit the same critter 0.1 s apart:** one bonk and one set of points; the second dart counts as a dart, scores nothing, and doesn't crash. Test in Task 4.
2. **Every fish is stolen early:** the run carries on to the end; critters still come, reach the empty pile and leave empty-handed, and can still be bonked. Test in Task 5.
3. **A hit older than the history window** (slow computer, lag set high): tested against the oldest snapshot, not dropped. Test in Task 1.
4. **The server restarts mid-game:** the game keeps running with the mouse, shows "Camera offline — reconnecting", and reconnects every 2 s. Test in Task 8.
5. **A dart lands while a menu, results screen or scene travel is showing:** no score and no crash. During story waves and practice it uses one round; in menus it is ignored. Test in Task 5 (travel) and Task 8 (menus).

---

### Task 1: Picture coordinates, hit shapes and history

**Files:**
- Create: `game/picture.js`, `game/hit.js`, `game/history.js`, `tests/js/picture.test.js`, `tests/js/hit.test.js`, `tests/js/history.test.js`

**Interfaces:**
- Produces `picture.js`: `stageSize(venue) -> {w: 1600, h}`; `tarpToStage(venue, x, y) -> {x, y}` (tarp metres → stage units; x = 0 is the centre, y = imageBottom + imageHeight is the top edge); `inside(venue, p) -> boolean`.
- Produces `hit.js`: shapes `{id, kind: 'circle', x, y, r}` or `{id, kind: 'capsule', x1, y1, x2, y2, r}` in stage units; `contains(shape, p, pad) -> boolean` (radius grows by `pad * r`); `hitTest(shapes, p, pad) -> id | null` — the **last** containing shape wins (drawn on top).
- Produces `history.js`: `class History { constructor(seconds = 0.5); push(t, shapes); at(t) -> shapes }`: latest snapshot with time ≤ t; older than everything → oldest; empty → `[]`. Drops snapshots older than `seconds` behind the newest.

- [ ] **Step 1: Write failing tests:**
  - `tarpToStage` with venue `{imageWidth: 2.4384, imageHeight: 1.3716, imageBottom: 0.3048}`: (0, 1.0058) → (800, 450); (−1.2192, 1.6764) → (0, 0); (1.2192, 0.3048) → (1600, 900). `inside` false for x = 1601.
  - `contains`: circle r 10 at origin contains (12, 0) with pad 0.25, not with pad 0; capsule (0,0)-(100,0) r 5 contains (50, 4), not (50, 6), contains (−4, 0).
  - `hitTest` with two overlapping circles returns the second's id; no shape → `null`.
  - History: push at 1.0, 1.1, 1.2; `at(1.15)` is the 1.1 snapshot; `at(0.5)` the 1.0 one; after pushing 1.8, the 1.0–1.2 snapshots are gone and `at(0.5)` is the oldest remaining.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `git add game tests/js && git commit -m "Add picture coordinates, hit shapes and history"`.

### Task 2: Rig, animation, style, Penpen and the art contract

**Files:**
- Create: `game/rig.js`, `game/style.js`, `game/art/penpen.js`, `ART.md`, `tests/js/rig.test.js`, `tests/js/art.test.js`

**Interfaces:**
- Produces `rig.js`:
  - Character module shape (every file in `game/art/` exports this as `default`): `{ name, rig: { parts: [{name, parent: string|null, pivot: [x, y], z}], height }, hits: [{part, kind, ...shape in part space}], anims: { [action]: {duration, loop: boolean, keys: [{t, pose}]} }, drawPart(ctx, partName, look) }`. A pose is `{ [part]: {x, y, rot, sx, sy} }`; missing fields mean 0 (x, y, rot) or 1 (sx, sy).
  - `sample(anim, t) -> pose`: linear between keys, wrapping when `loop`, holding the last key otherwise.
  - `partMatrices(character, place, pose) -> Map<part, DOMMatrix-like [a,b,c,d,e,f]>` where `place = {x, y, scale, flip}` (stage units; `flip` mirrors left–right); parents before children.
  - `worldHits(character, place, pose, idPrefix) -> shapes` in stage units with ids `${idPrefix}`.
  - `draw(ctx, character, place, pose, look)`: draws parts in ascending `z` with their matrices.
- Produces `style.js`: `PALETTE` (ink `#1b1410`, paper `#f3e6c8`, snow `#f7f4ec`, ice `#a9d3e0`, sky `#e9c78f`, sea `#3d7f99`, penguin black `#22252b`, belly `#fbf6e9`, beak `#f0a02c`, scarf `#c8372d`, fish `#8fb3b8`, plus critter colours), `OUTLINE = 6` stage units, `ink(ctx, pathFn, fill)` (fill then stroke with round joins), `wobble(seed, t)` for the small boiling-line jitter of cel animation (≤ 1 stage unit).
- Produces `art/penpen.js`: Penpen with parts `body, belly, head, beak, eyeL, eyeR, flipperL, flipperR, footL, footR, scarf`; actions `idle, cheer, duck, popUp, worried`. Original design: round body, oversized head, a red knit scarf (not a hat), big oval eyes.
- `ART.md`: the contract above, the palette, the "replace `drawPart` or return an image per part; keep `rig`, `hits` and `anims`" rule, and the backdrop contract from Task 7.

- [ ] **Step 1: Write failing tests:**
  - `rig.test.js`: `sample` at t = 0.25 between keys {t:0, pose:{a:{x:0}}} and {t:0.5, pose:{a:{x:10}}} → x 5; loop wraps at t = 0.75 → 5; non-loop holds at t = 2 → 10. `partMatrices`: child of a parent rotated 90° with pivot offset lands where expected; `flip` mirrors x about `place.x`. `worldHits` of a circle r 10 at scale 2 has r 20.
  - `art.test.js` (runs over every module in `game/art/`, so later characters are checked too): every `hits[].part` and every part named in any `anims` key exists in `rig.parts`; every parent exists; `drawPart` for every part runs without throwing on a recording stub `ctx` (an object whose methods are no-ops and whose `canvas` is `{width: 1600, height: 900}`); every character has `idle`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `rig.js`, `style.js`, `penpen.js`, `ART.md`. Add `game/art.html` + `game/art-viewer.js`: a page that shows every character in `game/art/` playing each action in turn, with its hit shapes outlined when `?hits` is in the URL.
- [ ] **Step 4:** Run `npm test`. Expected: PASS. Open `http://localhost:8000/art.html` (`python -m penpen --no-browser`) and check Penpen reads as an original 1950s-style cartoon penguin.
- [ ] **Step 5:** Commit: `git commit -m "Add the rig, cartoon style and Penpen"`.

### Task 3: Difficulty, ammo and scoring

**Files:**
- Create: `game/difficulty.js`, `game/ammo.js`, `game/score.js`, `tests/js/ammo.test.js`, `tests/js/score.test.js`

**Interfaces:**
- Produces `difficulty.js`: `PRESETS` and `preset(name) -> object`, with these starting values:

  | | little | big | grownup |
  |---|---|---|---|
  | `critterSpeed` (× base) | 0.6 | 1.0 | 1.4 |
  | `exposed` (s a critter stays hittable at cover before hiding) | 2.5 | 1.6 | 1.0 |
  | `atOnce` (max critters on screen) | 2 | 3 | 5 |
  | `pad` (hit-shape growth) | 0.35 | 0.2 | 0.1 |
  | `targetScale` (practice) | 1.4 | 1.0 | 0.75 |
  | `targetSpeed` (practice) | 0.5 | 1.0 | 1.6 |

  Labels: "Little kid", "Big kid", "Grown-up". `little` must let an 8-year-old at 4–8 ft save most of the fish; Task 9 checks this with real play.
- Produces `ammo.js`: `class Ammo { constructor({capacity: number|null, reloadSeconds = 8}); fire() -> boolean; reload(); update(dt); get left; get ducked }`. `capacity: null` = unlimited (never ducks, `left` is `Infinity`). `fire()` while ducked returns false and changes nothing. Reaching 0 ducks. After `reloadSeconds` ducked, or on `reload()`, refill and pop up. `reload()` while not ducked also refills.
- Produces `score.js`: `POINTS = {bonk: 100, quick: 50, recover: 150, fishKept: 500, quickWindow: 0.75, bullseye: [100, 50, 25], cutout: 75}`; `storyTotal({fish, points}) -> number` = `fish * 500 + points`; `accuracy(hits, darts) -> number|null` (null when darts = 0).

- [ ] **Step 1: Write failing tests:** capacity 6: six `fire()` → true, then ducked and seventh → false; `update(8)` → `left` 6 and not ducked; `reload()` mid-magazine refills; unlimited never ducks after 100 shots. `storyTotal({fish: 7, points: 1200}) == 4700`; `accuracy(0, 0) === null`; `accuracy(3, 4) == 0.75`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add difficulty presets, ammo with reload, and scoring"`.

### Task 4: Critters

**Files:**
- Create: `game/critter.js`, `tests/js/critter.test.js`

**Interfaces:**
- Consumes: `rig.worldHits`, `rig.sample`, `difficulty`, `score.POINTS`.
- Produces `critter.js`: `class Critter { constructor(kind, plan, difficulty, art); update(dt, world); shapes() -> stage shapes (empty when not hittable); hit(t) -> {points, recovered: boolean} | null; get state; get done; draw(ctx) }`.
  - `kind`: `'gull' | 'seal' | 'fox' | 'puffin' | 'pelican'`. `plan` (from level data): `{from: [x, y], cover: [[x, y], ...], to: 'pile', hp = 1}`.
  - `world = {pile: {x, y, fish}, penpenDucked: boolean, now}`; `world.pile.fish` is decremented by the critter that grabs.
  - States: `enter → approach → (peek ⇄ hide at each cover point) → grab → flee → gone`; any hittable state → `bonked` (1.0 s tumble) → `gone`. Hittable: `enter, approach, peek, grab, flee`. `peek` lasts `difficulty.exposed`, `hide` 1.2 s. Movement speed `critterSpeed × base` where base is 220 stage units/s (gull 300, fox 260, seal 160, puffin 240, pelican 140).
  - At the pile: if `penpenDucked`, wait; else if `fish > 0`, take one (`carrying = true`) and flee; else flee empty-handed.
  - `hit(t)`: in a hittable state, hp −1; at 0 → bonked, points = bonk + (quick if `t - becameHittable <= quickWindow`) + (recover if carrying; `recovered: true` and the caller returns the fish). Not hittable (hidden, bonked, gone) → `null`. Pelican hp 5: each non-final hit gives 25 points and a flinch.
- Each kind's art lives in `game/art/<kind>.js` (Task 7); until then tests use a stub art with one circle hit on part `body`.

- [ ] **Step 1: Write failing tests** (stub art, `preset('big')`): walks from `from` to the pile and grabs one fish (pile 10 → 9, `carrying`); flees off-screen and becomes `done`; hit while fleeing returns `{points: 250 or 300, recovered: true}`; two hits 0.1 s apart → first scores, second `null`; hit while `hide` → `null`; Penpen ducked → critter waits at the pile without taking fish, then grabs after duck ends; pile empty → flees with `carrying === false`; pelican needs 5 hits; quick bonus only within 0.75 s of becoming hittable.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add critters that sneak, grab fish and get bonked"`.

### Task 5: The journey and the story run

**Files:**
- Create: `game/level.js`, `game/levels/journey.js`, `game/story.js`, `tests/js/story.test.js`, `tests/js/level.test.js`

**Interfaces:**
- Consumes: `Critter`, `Ammo`, `History`, `hitTest`, `score`, `difficulty`.
- Produces `level.js`: level data shape `{title, fish: 10, scenes: [{id, backdrop, travel: {seconds, from: {x, y, zoom}, to: {x, y, zoom}}, waves: [{spawns: [{kind, at, plan}]}]}]}` (`at` seconds from wave start); `validateLevel(level) -> string[]` (errors: unknown backdrop or kind, `at` < 0, spawn points outside stage + 300, a scene with no waves); `levelLength(level, difficulty) -> seconds` estimate.
- Produces `levels/journey.js`: five scenes, in order `shore` (gulls), `fishingHole` (seals popping up from holes, gulls), `woods` (fox from tree to tree, puffins), `village` (everything, between igloos), `iceberg` (pelican boss with puffin helpers). Travel 2.5 s each. `levelLength` with `big` between 150 and 210 s.
- Produces `story.js`: `class StoryRun { constructor(level, difficulty, {capacity, reloadSeconds}); update(dt, now); shoot(point, t) -> {kind: 'bonk'|'miss'|'ignored', points}; get phase ('travel'|'wave'|'done'); get fish; get points; get darts; get hits; get camera; results() -> {fish, points, total, darts, hits, accuracy} ; draw(ctx) }`.
  - Waves spawn on schedule, holding spawns while `atOnce` critters are alive. A wave ends when all its critters are done; then the next scene's travel starts.
  - Each update pushes all critters' `shapes()` (padded later at test time) into a `History`; `shoot` tests `history.at(t)` with `difficulty.pad`, then calls that critter's `hit`. A recovered fish goes back on the pile.
  - `shoot` during `wave`: uses one round via `Ammo.fire()`; if that returns false (ducked) → `ignored`. During `travel` or `done` → `ignored`, no round used.
  - `penpenDucked` comes from the `Ammo`.

- [ ] **Step 1: Write failing tests:** `validateLevel(journey)` is `[]`; a level with an unknown kind gives one error; `levelLength(journey, preset('big'))` within 150–210 s. StoryRun with a tiny two-scene test level: starts in `travel`, enters `wave` after 2.5 s; a shot at a critter's position bonks it, at empty sky misses, both count as darts; a shot during travel is `ignored` and uses no round; a shot whose `t` is 0.3 s in the past hits where the critter **was**; fish never go below 0 and a run with every fish stolen still reaches `done`; `results()` totals match `storyTotal`; capacity 2 → third shot `ignored` while ducked.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add the five-scene journey and the story run"`.

### Task 6: Practice mode

**Files:**
- Create: `game/practice.js`, `game/layouts.js`, `tests/js/practice.test.js`

**Interfaces:**
- Consumes: `History`, `hitTest`, `score.POINTS`, `difficulty`, `Ammo`.
- Produces `layouts.js`: `LAYOUTS = {still, moving, mixed}`, each a list of targets `{kind: 'bullseye'|'cutout', critter?: kind, x, y, size, motion: null | {type: 'slide', span, period} | {type: 'pop', up, down} | {type: 'swing', angle, period}}` in stage units; `still`: 5 bullseyes spread over the picture (one at the exact centre, for the calibration check); `moving`: 2 slide, 2 pop, 1 swing; `mixed`: 3 still + 3 moving.
- Produces `practice.js`: `class PracticeRound { constructor(layoutName, difficulty, {seconds: 60|null, capacity, reloadSeconds}); update(dt, now); shoot(point, t) -> {kind: 'ring'|'cutout'|'miss'|'ignored', points, ring?}; marks -> [{x, y, t, kind}]; results() -> {points, darts, hits, accuracy, offsets} ; get done; draw(ctx) }`. Size scales by `targetScale`, motion speed by `targetSpeed`. Bullseye rings at 1/3, 2/3 and full radius score 100/50/25. A popped-down target isn't hittable. `offsets`: each bullseye hit's (dx, dy) from the target centre in stage units, so a consistent offset shows a calibration or lag problem; the results screen shows their average.

- [ ] **Step 1: Write failing tests:** a centre shot on the centre bullseye scores 100 with offset (0, 0); a shot at 0.8 r scores 25; a moving target is hit where it was at `t` (history); a popped-down target → miss; timed round is `done` after 60 s and further shots are `ignored`; free play (`seconds: null`) never ends by itself; `little` makes targets 1.4× the `big` size.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add practice mode with still and moving targets"`.

### Task 7: Critters, targets and backdrops drawn in code

**Files:**
- Create: `game/art/gull.js`, `seal.js`, `fox.js`, `puffin.js`, `pelican.js`, `bullseye.js`, `cutout.js`, `fishpile.js`, `snowbank.js`, `game/backdrops.js`, `tests/js/backdrops.test.js`
- Modify: `ART.md` (backdrop contract), `game/critter.js` and `game/practice.js` (use the real art instead of stubs)

**Interfaces:**
- Each character file follows Task 2's contract. Actions every critter needs: `idle, enter, sneak, peek, hide, grab, flee, flee-carrying, bonked`. Pelican adds `flinch`. Bonked shows stars or feathers and a squash, never injury. Each is an original design in the Task 2 style module's palette.
- `fishpile.js`: draws `n` fish (0–10) in a bucket; `snowbank.js`: the cover Penpen ducks behind (actions `rise`, `fall`).
- Produces `backdrops.js`: `BACKDROPS = {shore, fishingHole, woods, village, iceberg, gallery}`, each `{layers: [{depth, draw(ctx, w, h, t)}], cover: [[x, y], ...]}` (depth 1 = at the picture plane, larger = farther; a layer's offset is `camera.x / depth`). `drawBackdrop(ctx, backdrop, camera, w, h, t)`.

- [ ] **Step 1: Write failing tests:** `backdrops.test.js`: every backdrop has ≥ 3 layers sorted far to near, every layer draws on the stub ctx without throwing, every level spawn's `plan.cover` point lies within its scene's stage bounds; `art.test.js` from Task 2 now covers all new characters (also assert every critter has all nine actions).
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Draw them. Painted look: soft flat gradients for sky, simple shapes, thick ink outlines, limited palette. Swap the stubs in `critter.js` and `practice.js` for the real art.
- [ ] **Step 4:** `npm test` → PASS. Open `art.html` and a new `art.html?backdrop=<name>` view; check each reads clearly from 6 ft on the tarp (big shapes, strong silhouettes).
- [ ] **Step 5:** Commit: `git commit -m "Draw the critters, targets and backdrops"`.

### Task 8: The game shell

**Files:**
- Create: `game/index.html` (replaces the tracker plan's placeholder), `game/style.css`, `game/main.js`, `game/net.js`, `game/menu.js`, `game/players.js`, `game/align.js`, `game/audio.js`, `game/screen.js` and `game/clicker.js` (copied), `tests/js/net.test.js`, `tests/js/menu.test.js`

**Interfaces:**
- Consumes: everything above; the server contract.
- Produces `net.js`: `connect({url, WebSocketImpl = WebSocket, onHit, onScreen, onStatus}) -> {close()}`. Calls `onStatus('online'|'offline')`, reconnects every 2 s after a drop, and passes `{x, y, age}` to `onHit` for `type: 'hit'` messages.
- Produces `menu.js`: pure menu state `menuModel(state) -> [{id, label, enabled}]` and `route(state, event) -> state`, with screens `main` (Story, Practice: Still / Moving / Mixed, Who's shooting, Difficulty, Settings), `players`, `difficulty`, `settings` (magazine: Unlimited / 6 / 10 / 12 / 18 / 30; reload time 5–15 s; line up the picture; mute), `playing`, `results` (Play again, Next player, Menu). Clicker: Next moves the highlight, Back chooses (Snapshot's `steer`); during play Next = reload/skip, Back = menu. Keys: `Space`/`Enter` = Next, `Esc` = menu, `F` full screen, `L` line up, `M` mute.
- `main.js`: fetches `/api/venue`, lays the canvas with `screen.lay`, runs the loop (`requestAnimationFrame`, dt capped at 0.05 s), renders the current mode, HUD (dart icons for rounds left, fish count, score, player name) and impact puffs at every dart's landing point. A camera hit → `tarpToStage` → `run.shoot(point, now - age - displayLag)`; a mouse click → `run.shoot(point, now)`. Hits while a menu or results screen is up are ignored. Shows "Camera offline — reconnecting" when `net` is offline and the source is `cameras`; shows "Press F for full screen" when the saved fit doesn't match the window.
- `align.js`: Snapshot's picture line-up: gold frame, choose a corner, move it with arrow keys / mouse / clicker, save via `POST /api/screen` 0.4 s after the last change.
- `players.js`: who's shooting (from `GET /api/scores`, add a name, Guest), per-player difficulty, results posted to `/api/scores/result`; the results screen shows new bests.
- `audio.js`: `play(name)` for `bonk, boing, slide, plop, whoosh, cheer, empty, reload, ring`, synthesized; `setMuted(bool)`.

- [ ] **Step 1: Write failing tests:** `net.test.js` with a fake WebSocket: a `hit` message reaches `onHit`; closing the socket reports `offline` and a new socket is made after 2 s (use `mock.timers`). `menu.test.js`: Next cycles enabled items; Back on "Story" routes to `playing`; on `results` "Next player" routes to `players`; a hit event in `main` or `results` doesn't change state.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS. Run `python -m penpen`: play a full story run and a practice round with the mouse, with magazine 6, checking ducking and reload; then `python -m penpen synthetic` and confirm camera-style hits show puffs and bonk critters; stop the server mid-run and restart it, and confirm the game reconnects.
- [ ] **Step 5:** Commit: `git commit -m "Add menus, players, picture line-up, sound and the game loop"`.

### Task 9: On the real rig

Needs your human partner, and the tracker plan finished.

- [ ] **Step 1:** Run `python -m penpen play`, press `F`, then `L`, and line the picture up to the tape marks.
- [ ] **Step 2:** Practice → Still: shoot the centre bullseye ten times. If the average offset is over 3 cm on the tarp, recalibrate; if hits on *moving* targets land consistently behind them, raise `display_lag_ms` in steps of 20 until they don't. Record the final value in `docs/hardware-check.md`.
- [ ] **Step 3:** An 8-year-old plays the story on Little kid from 4–8 ft. They should save most of the fish (≥ 6 of 10). If not, adjust `little` in `difficulty.js` (`exposed`, `pad`, `atOnce` first) and repeat. Record the run in `docs/hardware-check.md`.
- [ ] **Step 4:** Commit: `git commit -m "Tune lag and difficulty on the real rig"`.
