# Penpen Defense — design

Date: 2026-12-28. Status: draft for approval.

## Intent

An arcade-style, on-rails shooter in the spirit of House of the Dead and Time Crisis, played indoors with **real Nerf
blasters firing black darts** at a picture projected on a **white tarp**. An IR camera sees where each dart hits, and the
game decides what it hit.

It is for a parent and their kids. One person shoots at a time; a turn lasts a few minutes, then the blaster is handed over.
Success: the kids ask to play again, and taking turns is quick and fair (everyone sees their own score).

The player is **Penpen**, a cartoon penguin guarding a pile of fish. Cartoon birds and other critters try to steal the fish.
The look is **1950s theatrical cartoon** (the era of Walter Lantz's Chilly Willy shorts): flat painted backgrounds, bold ink
outlines, squash-and-stretch, limited palette, slapstick. Penpen and every critter are **original designs**; nothing is
copied from Chilly Willy or any other existing cartoon (no names, character designs, or music).

## Goals

- **Story mode, on rails**: a journey of 4–5 scenes, about 3 minutes in all. The camera moves between scenes and stops for a wave of critters at each.
- **Practice mode**: static and moving targets, to learn to aim without the story.
- Uses the IR camera rig and calibration approach designed in `../Snapshot`, adapted for darts. That rig has **not yet run end to end on real hardware**: only the camera itself has been tried.
- Fully playable without hardware (mouse clicks as shots), so it can be developed and tested anywhere.
- Art is **drawn in code** now and can be **replaced later by another agent** with custom-rendered art, without touching gameplay.

## Non-goals (for this version)

- Two shooters at once, or telling blasters apart.
- Measuring dart speed (Snapshot's release/speed/side camera/stick camera machinery is dropped).
- A guided setup screen like Snapshot's `setup.html`; setup is command-line steps plus the in-game picture line-up.
- Online anything: scores, accounts, telemetry. Everything stays on this computer.
- Music. Sound effects only for now.

## Anti-goals (would make it a failure even if it works)

- Scary or violent: no gore, no death, no guns pointed at Penpen. Critters get bonked, see stars and tumble away.
- Frustrating for a small kid: a young player must be able to save most of the fish. Hits that the kid clearly made but the game doesn't count.
- Long waits between turns or fiddly setup each time it's played.
- Recreating Chilly Willy (or any existing show) under another name.

## Constraints

- **Hardware:** a **second, dedicated** camera of Snapshot's model (mono global-shutter OV9281 USB, 120 fps) with an 850 nm IR-pass filter and 850 nm IR floodlight(s).
  It stays set up in this room, so calibration is done once and redone only when something moves; all placements differ from Snapshot's.
  Projector: either the Optoma HD70 (lamp DLP) or an Anker Nebula Prism 1080p. Whichever is used, its picture must be invisible (or nearly) to the IR camera; this is checked first (see Order of work).
  macOS reads the camera through Snapshot's `maccam.m` helper.
- **Darts are black foam**, so they show up dark against the white tarp under IR, as the puck does in Snapshot.
- Darts are slow (roughly 15–30 m/s) and blasters can fire several per second; darts bounce off the tarp and fall to the floor.
- Indoors, different room from Snapshot: its own measurements and calibration. Tarp/picture size is whatever the room allows (set in config).
- **Players:** 8 and up, so reading on screens is fine. Shooters stand **at least 4 ft** from the tarp (closer than Snapshot's 15 ft): the camera and floods must be placed out of the line of fire and out of a kid's reach, and darts arrive fast and close.
- Python 3.10+ and Chrome/Edge, as Snapshot.

## Approaches considered

1. **Own project, copying Snapshot's camera code — chosen.** Copy camera capture (incl. Mac helper), lens correction, plane calibration,
   projector line-up and the dark-blob detector into `nerf-wars`; strip hockey specifics. Free to tune for darts and the room; a later fix to the shared code must be made twice.
2. A second game inside Snapshot — least new code, but couples a kids' Nerf game to a hockey project full of hockey assumptions.
3. Snapshot as a library — shares fixes, but its tracker emits hockey shots; adapting it means changing Snapshot anyway.

Your human partner chose 1.

## Decisions made with the owner

- Black Nerf darts; one shooter at a time; sessions of a few minutes; played with the kids.
- Theme: Penpen the cartoon penguin defends fish from cartoon birds and critters; 1950s Lantz-era cartoon style.
- Story mode is **on rails**. Plus a generic **practice mode** with **static and moving targets**.
- Name: **Penpen Defense**.
- Its own project in `nerf-wars`, reusing Snapshot's camera setup.
- Art **drawn in code** first; another agent will produce custom art later.

## Design

### Architecture

Same shape as Snapshot: a local Python server reads the camera, finds dart impacts, and pushes them over a WebSocket to a browser
game that runs full screen on the projector.

```
camera (120 fps IR) -> capture -> DartTracker -> {"type":"hit", x, y (metres on tarp), age} -> WebSocket -> browser game
```

**Python side** (`penpen/`), copied from Snapshot and trimmed:

| From Snapshot | Becomes |
|---|---|
| `capture.py`, `maccam.m` | as is: camera reading, recording and replaying clips |
| `geometry.py`, `calibrate.py` (lens, tarp auto + click, screen fit) | as is, tarp camera only |
| `config.py` | trimmed: venue (image size and position, shooter distance), tarp camera, tracking, `display_lag_ms`, port |
| `tracking.py` `FrameClock`, `PuckDetector` | kept (detector renamed `DartDetector`) |
| `tracking.py` `TarpTracker` | rewritten as `DartTracker`, below |
| `server.py` | trimmed: static files, WebSocket hub, tracking on/off, replay, synthetic; plus a small scores store |
| `synthetic.py` | adapted to render darts (small dark capsules, bouncing off and falling) |
| everything else (side/stick cameras, release, speed, players DB, voice, roster, bench) | dropped |

**DartTracker** must differ from `TarpTracker` in these ways:
- **No 0.8 s lockout.** Blasters fire several darts a second; impacts as little as ~0.1 s apart must each be reported, and two darts in the air at once must not be merged.
- **Impact = where the dart's path turns.** A dart flying at the tarp moves one way in the picture, then bounces back and falls. Use the kink (sharp change of direction/speed) as the impact, falling back to "where it vanished" as Snapshot does.
- **Ignore darts on the floor and darts that stay stuck to the tarp** (static dark blobs are absorbed by the background model; a dart dropping down the tarp after a hit must not count again).
- Report `{"type": "hit", "id", "x", "y", "age"}`: position in metres on the tarp plane (Snapshot's coordinates: x right of the picture's centre, y above the floor) and seconds since impact.

**Browser side** (`game/`): plain ES modules, no build step, Canvas 2D for drawing (vendor nothing unless needed). Reuse Snapshot's
`screen.js` (picture warped onto four tape marks, the `L` line-up) and `clicker.js` (presentation clicker). Mouse clicks act as hits
everywhere, so the whole game works without a camera.

### Hit testing and lag

- Tarp metres -> picture coordinates via the venue config (same mapping as Snapshot).
- A dart hit is tested against **what was on screen when it landed**: `now - age - display_lag_ms`. The game keeps ~0.5 s of history of every hittable thing's hit shapes so it can look back.
- Each character has **hit shapes separate from its art** (circles/capsules per body part, in the character's own units). Hits are generous for kids: shapes are a little larger than the drawing (padding set per difficulty).
- Every dart that reaches the tarp shows a brief impact puff where it landed, so the kids can see where they hit even on a miss.

### Story mode

- **Rail:** a level is data (a JS module): an ordered list of scenes. Each scene has a painted backdrop of parallax layers, a camera move into it
  (pan/dolly between layers, ~2–3 s, a cartoon "whoosh"), then one or more waves, then the move to the next scene. Total about 3 minutes.
- **Scenes** (builder may adjust): ice floe at the shore, the fishing hole, the snowy pine woods, the igloo village, the big iceberg (finale with a boss).
- **Fish pile:** Penpen's fish sit at the bottom centre of the screen in a bucket/pile, visible count, about 10 to start.
- **Critters** (each an original design; builder may add more): gulls that swoop in from the sky, a walrus or seal that pops up from the ice, a fox that sneaks from cover to cover,
  puffins that come in a flock, and a big boss (e.g. a pelican with a huge bill) that takes several hits.
  Each has an entry, a sneak/approach, a grab, and an escape. Some pop out of cover and duck back (Time Crisis style), so timing matters.
- **Stealing:** a critter that reaches the pile grabs a fish and runs. Shooting it before it leaves the screen drops the fish back on the pile.
- **Hits:** a hit critter is bonked (stars, feathers, squash, tumble off). Points for each bonk, a bonus for quick hits and for recovering a fish.
- **End:** no lives and no game over; the run always reaches the end. Score = fish kept x a big multiplier + bonks + bonuses. Results screen shows fish saved,
  critters bonked, accuracy (hits / darts seen) and the player's best.

### Ammo and reload (Time Crisis style cover)

- Settings hold the blaster's **magazine size** (e.g. 6, 10, 12) or **unlimited** (ammo display off).
- Each dart the camera sees (hit or miss) uses one round; a counter of dart icons shows what's left.
- At zero, Penpen **ducks behind a snowbank**: critters can't steal while Penpen hides, but the wave keeps going. Penpen pops back up when the clicker's Next is pressed,
  or by itself after a reload time (setting, default 8 s). Next also refills at any time, in case the count drifted (a dart the camera missed).

### Practice mode

- A plain shooting-gallery backdrop in the same art style.
- **Static targets:** bullseye boards and critter cut-outs on posts, in **preset layouts** that scale with difficulty (no layout editor; builder's call).
- **Moving targets:** cut-outs that slide side to side, pop up and down, and swing; speed from the difficulty.
- Runs as a timed round (e.g. 60 s) or free play. Shows each dart's impact mark and running accuracy. Also serves as the check that calibration and lag are right
  (a dart at a bullseye's centre should mark at its centre).

### Difficulty

Presets with sliders behind them: **Little kid** (tuned so an 8-year-old at 4–8 ft saves most of the fish), **Big kid**, **Grown-up**. They set critter speed, how long they stay exposed, how many come at once,
hit-shape padding, and target size and speed in practice. Each player keeps their own difficulty.

### Players and scores

- Before a turn, pick who's shooting from a short list (add a name in a couple of clicks). A guest option.
- Kept per player and difficulty: best story score, most fish saved, best practice score and accuracy. Stored locally (SQLite or a JSON file in `data/`, builder's choice).
- After a turn, the results screen offers **Next player** (clicker Next) so hand-over is one press.

### Art contract (so art can be replaced later)

- Every character (Penpen, each critter, targets) is a module exposing: a **rig** (named parts, their pivot points and draw order), **hit shapes** per part,
  and **animations** as keyframed part transforms (offset, rotation, squash/stretch) for named actions (idle, enter, sneak, grab, flee, bonked).
- The drawing of each part is one function `drawPart(ctx, name, style)`; the code-drawn version uses Canvas paths with thick ink outlines and flat fills.
  A later art pass replaces those functions (or swaps in images per part) while rig, hit shapes and animations stay the same.
- Backdrops are layers with a declared depth for parallax, drawn by a function per layer; same replace-later rule.
- Palette and outline width live in one style module, so the whole look can be tuned in one place.
- A short `ART.md` describes this contract for the future art agent.

### Sound

Synthesized with Web Audio, cartoon style: bonk, slide whistle, boing, splat, a fish "plop", a cheer at the end. A mute key. No music in this version.

### Controls

- Clicker: Next = get on with it (start, skip, reload, next player); Back = menu. Keyboard has matching keys; `F` full screen, `L` line up the picture, `M` mute.
- Menu: Story, Practice, Who's shooting, Difficulty, Settings (magazine, reload time, picture line-up, camera on/off).

### Running and setup

- `python -m penpen` plays with the mouse; `python -m penpen play` with the camera; `python -m penpen synthetic` feeds simulated dart footage through the real tracker.
- `python -m penpen cameras`, `lens`, `calibrate` (auto pattern or `--click` on taped corners), `record <name>`, `replay <name>`: same steps as Snapshot, tarp camera only.
- README covers hardware placement for the indoor room, darts, and safety (eye protection for everyone in the room; nothing breakable near the tarp).

### Order of work

Because the rig has never run end to end, the plan starts with hardware, before game code depends on it:

1. **IR check:** with the camera, filter and floods in place, confirm (a) black darts show clearly dark against the white tarp, and (b) the projector's moving picture (HD70 or Nebula) doesn't show in the camera. If either fails, stop and rethink detection (e.g. other darts, tape on the darts, a different projector) before going further.
2. Copy and trim the camera, lens and calibration code; calibrate in the room; record real dart clips: single shots, rapid fire, misses, darts falling down the tarp.
3. Build `DartTracker` against those clips and the synthetic footage.
4. The game, which can be built in parallel with the mouse as input from the start.

### Testing

- Python: `DartTracker` on synthetic footage — single darts, rapid fire (two impacts 0.1 s apart), two darts in the air at once, darts falling down the tarp,
  darts lying on the floor — asserting impact count and position error (aim: within 2 cm).
- JS (`node --test`): hit testing against past positions with lag, ammo/reload rules, steal/recover rules, scoring, level data validity.
- Python: the same cases on the **recorded real clips** from step 2, kept in the repo's data folder (not committed if large).
- Manual: practice mode bullseye check on the real rig.

## Left to the builder

- Exact critter roster, scene list and wave scripts within the ~3 minute target.
- Character designs, within the style and the "original" rule.
- Scoring numbers, difficulty values, default fish count.
- Score storage format; file layout inside `penpen/` and `game/`.
- Whether to use any small vendored library (none expected).
