# Penpen Defense — Camera and Dart Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local Python server that reads the IR tarp camera, finds where each black Nerf dart hits the tarp, and pushes each hit to the browser game over a WebSocket; plus the hardware check, calibration and recording tools for the indoor room.

**Architecture:** Copy and trim Snapshot's camera capture, lens/plane calibration and dark-blob detection from `../Snapshot/snapshot/` into `penpen/`. Replace Snapshot's hockey `TarpTracker` with a `DartTracker` built for many fast, small, bouncing impacts. An aiohttp server serves `game/` and broadcasts hits.

**Tech Stack:** Python 3.10+, numpy, opencv-python, aiohttp, pytest. macOS camera helper `maccam.m` (Objective-C, built by Snapshot's existing code).

**Spec:** `docs/superpowers/specs/2026-12-28-penpen-defense-design.md`. The game is a separate plan, `docs/superpowers/plans/2026-12-28-penpen-game.md`; this plan only owes it the interface in "Contract with the game" below.

## Global Constraints

- Tarp camera only. No side camera, stick camera, release, speed, roster, voice, players DB or bench/setup screen.
- Coordinates: metres on the tarp plane, x right of the picture's centre, y above the floor (Snapshot's convention). Config distances are in feet.
- Impacts as little as 0.1 s apart must each be reported; two darts in the air at once must not merge. No 0.8 s lockout.
- A dart sliding down the tarp after hitting, darts lying on the floor, and people walking in front of the tarp must not produce hits.
- Accuracy target on synthetic footage: impact within 2 cm of the true point.
- Everything stays on this computer. Large recorded clips live in `data/clips/` (ignored by git).
- When copying from Snapshot, keep its comments' style and its function bodies unless a step says otherwise. Do not import from `../Snapshot`.

## Contract with the game

- `GET /api/venue` → `{"imageWidth": m, "imageHeight": m, "imageBottom": m, "displayLag": s, "screen": fit|null, "source": "mouse"|"cameras"|"synthetic"|"replay"}`. `screen` is Snapshot's `{quad, size}` fit.
- `POST /api/screen` with `{quad, size}` (or `{quad: null}`) saves the picture line-up; the server answers `{"ok": true}` and broadcasts `{"type": "screen", "screen": fit|null}`.
- WebSocket `/ws`: on connect `{"type": "hello", "source": ...}`; per dart `{"type": "hit", "id": int, "x": m, "y": m, "age": s}` where `age` is seconds from impact to sending.
- `GET /api/scores` → the whole scores document; `POST /api/scores/player` `{name}` → document; `POST /api/scores/difficulty` `{name, difficulty}` → document; `POST /api/scores/result` `{name, mode: "story"|"practice", difficulty, result: {...}}` → `{"bests": [field names beaten]}`.
- `GET /api/pattern.png`, `GET /api/board.png`: calibration images, as in Snapshot. Static files from `game/`.

## Review Focus

1. **Someone walks up to collect darts** (legs and arms in front of the tarp, dark in IR): no hits. Test in Task 4.
2. **A burst of three darts within 0.3 s** at different places: exactly three hits. Test in Task 4.
3. **A dart that grazes the tarp's edge or passes outside the picture** into the netting: no hit, or one hit outside the picture, never a crash. Test in Task 4.
4. **A camera unplugged mid-game**: the server logs it and keeps serving the game (mouse still works); it does not exit. Test in Task 6.
5. **Room light switched on or off** (the whole frame jumps): no burst of false hits. Test in Task 4.

---

### Task 1: Project skeleton, config and geometry

**Files:**
- Create: `penpen/__init__.py` (empty), `penpen/config.py`, `penpen/geometry.py`, `config.json`, `requirements.txt`, `package.json`, `tests/test_config.py`
- Modify: `.gitignore` (add `.pytest_cache/`, `calibration.json` stays committed-able but `data/` already ignored)

**Interfaces:**
- Produces: `penpen.config`: `ROOT: Path`, `FT = 0.3048`, `CONFIG`, `CALIBRATION`, `load() -> dict`, `save(cfg)`, `cameras(cfg) -> {"tarp": spec}`, `venue_m(cfg) -> {"image_width", "image_height", "image_bottom", "shooter_to_tarp"}` (metres), `image_corners_m(cfg) -> [[x,y]×4]` (TL, TR, BR, BL), `load_calibration() -> dict`, `save_calibration(**entries)`.
- Produces: `penpen.geometry`: `normalise`, `fit_plane`, `PlaneMap` — copied verbatim from Snapshot's `geometry.py`.

`config.json` (all feet except where named):
```json
{
  "venue": { "shooter_to_tarp_ft": 6.0, "image_width_ft": 8.0, "image_height_ft": 4.5, "image_bottom_ft": 1.0 },
  "display_lag_ms": 60,
  "cameras": { "tarp": { "index": 0, "width": 1280, "height": 720, "fps": 120, "exposure": -10 } },
  "tracking": { "threshold": 45, "min_area_px": 8, "max_area_px": 900, "min_travel_ft": 0.5 },
  "port": 8000
}
```
`requirements.txt`: `numpy>=1.26`, `opencv-python>=4.8`, `aiohttp>=3.9`, `pytest>=8`. `package.json`: `{ "name": "penpen", "private": true, "type": "module", "scripts": { "test": "node --test tests/js/" } }`.

- [ ] **Step 1: Write failing tests** in `tests/test_config.py`:
  - `test_venue_in_metres`: `venue_m(load())["image_width"] == pytest.approx(8 * 0.3048)` and `"shooter_to_tarp"` in it.
  - `test_image_corners`: for the default config, corners are `[[-1.2192, 2.3622], [1.2192, 2.3622], [1.2192, 0.3048], [-1.2192, 0.3048]]` (approx).
  - `test_only_tarp_camera`: `list(cameras(load())) == ["tarp"]`.
  - `test_plane_roundtrip`: `fit_plane` of 4 pixel points to 4 metre points, then `PlaneMap(entry)(pixels)` returns the metres within 1e-6.
- [ ] **Step 2:** Run `python -m pytest tests/test_config.py -v`. Expected: FAIL (module not found).
- [ ] **Step 3:** Write `penpen/config.py` from Snapshot's `config.py`, dropping `MPH`, `pad_corners`, side/stick handling; `cameras` returns only `tarp`. Copy `geometry.py` verbatim.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `git add penpen config.json requirements.txt package.json tests .gitignore && git commit -m "Add config and geometry from Snapshot"`.

### Task 2: Camera capture, recording and the IR check

The first real-hardware milestone. It must work before anything else relies on the rig.

**Files:**
- Create: `penpen/capture.py`, `penpen/maccam.m`, `penpen/tracking.py` (only `FrameClock` and `DartDetector` in this task), `penpen/ircheck.py`, `penpen/__main__.py`, `tests/test_capture.py`, `tests/fake_camera.py`

**Interfaces:**
- Consumes: `config.ROOT`, `config.cameras`.
- Produces: `penpen.capture`: `open_camera(spec)`, `to_gray(frame)`, `list_cameras()`, `CameraThread(name, spec, on_frame(name, gray, t))` with `.stop` event, `record(cfg, name, seconds)` (writes `data/clips/<name>/`), `replay_frames(name) -> iter[(camera, gray, t)]` — copied from Snapshot's `capture.py`, with clip paths moved under `data/clips/`.
- Produces: `penpen.tracking.FrameClock` (verbatim); `DartDetector(calibration_entry, tracking_cfg)` — Snapshot's `PuckDetector` renamed, `__call__(gray) -> list[(x, y)]` in tarp metres.
- Produces: `penpen.ircheck.measure(gray_frames: list[np.ndarray], dart_box: tuple|None) -> {"dart_contrast": float|None, "picture_flicker": float}` and CLI `python -m penpen ircheck`.
- Produces: `penpen.__main__` with subcommands `cameras`, `ircheck`, `record <name> [--seconds 20]` now; later tasks add the rest.

`ircheck` shows the live tarp camera image in an OpenCV window with an overlay: the darkest blob's contrast against the median tarp brightness, and frame-to-frame change across the picture (`picture_flicker`: mean absolute difference between consecutive frames over the image area, in grey levels). The user holds a dart against the tarp, then plays moving video on the projector. The window prints a verdict line:
- Dart: `contrast >= 45` (the default `threshold`) → "darts OK", else "darts too pale in IR".
- Picture: `picture_flicker <= 4` → "projector invisible to the camera", else "projector shows in IR".

- [ ] **Step 1: Write failing tests** in `tests/test_capture.py` (copy Snapshot's `tests/fake_camera.py` and the relevant parts of `tests/test_maccam.py`):
  - `test_frame_clock_regular`: copy Snapshot's FrameClock tests.
  - `test_measure_dark_dart`: 10 frames of flat 170 grey with a 6×30 px patch of 40 → `dart_contrast >= 100`, `picture_flicker < 1`.
  - `test_measure_flicker`: alternating frames 170 and 190 → `picture_flicker == pytest.approx(20, abs=1)`.
  - `test_record_and_replay`: with the fake camera, `record` 0.2 s then `replay_frames` yields frames in time order.
- [ ] **Step 2:** Run `python -m pytest tests/test_capture.py -v`. Expected: FAIL.
- [ ] **Step 3:** Copy `capture.py`, `maccam.m`, `FrameClock`, `PuckDetector`→`DartDetector`; write `ircheck.py` and the three subcommands.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5: Hardware check (needs your human partner).** Ask them to mount the camera, IR filter and floods, and run `python -m penpen ircheck` with a black dart on the tarp and a moving video on the projector they will use (HD70 or Nebula Prism). Record both verdicts in `docs/hardware-check.md`. **If either fails, stop and report to your human partner**: the dark-blob approach needs rethinking before Tasks 4 onward.
- [ ] **Step 6:** Commit: `git commit -am "Read the tarp camera, record clips, check darts and projector in IR"` (add new files first).

### Task 3: Lens and tarp calibration

**Files:**
- Create: `penpen/calibrate.py`, `game/calibration.html`, `game/lens.html`, `tests/test_calibrate.py`
- Modify: `penpen/__main__.py` (add `lens`, `calibrate [--click]`)

**Interfaces:**
- Consumes: `capture.open_camera`, `to_gray`; `config.image_corners_m`, `load_calibration`, `save_calibration`; `geometry.fit_plane`, `PlaneMap`.
- Produces: `penpen.calibrate`: `pattern_image() -> np.ndarray`, `board_image()`, `solve_pattern(gray, cfg, lens=None)`, `calibrate_lens(cfg)`, `calibrate_tarp_auto(cfg)`, `calibrate_by_clicking(cfg)`, `screen(cfg) -> fit|None`, `save_screen(cfg, quad, size)`. Calibration entry stored as `calibration.json["tarp"] = {"H", "lens"}` and lens as `["lens_tarp"]`, as Snapshot.

Copy Snapshot's `calibrate.py`, removing every `side`/`stick` branch (`_basis`, `click_targets` only need the tarp's image corners). Copy `game/calibration.html` and `game/lens.html`; remove anything in `lens.html` that calls `/api/setup` (replace with a static instruction line).

- [ ] **Step 1: Write failing tests** in `tests/test_calibrate.py`: `test_solve_pattern_synthetic` — render `pattern_image()` through a synthetic camera (use Task 4's `SyntheticRoom.camera` once it exists; until then a homography warp with `cv2.warpPerspective`) and check `solve_pattern` recovers the image corners within 1 cm. `test_screen_roundtrip`: `save_screen(cfg, quad, [1920,1080])` then `screen(cfg)["quad"] == quad`.
- [ ] **Step 2:** Run `python -m pytest tests/test_calibrate.py -v`. Expected: FAIL.
- [ ] **Step 3:** Copy and trim.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `git commit -m "Calibrate the tarp camera's lens and plane"`.

### Task 4: Synthetic darts and the DartTracker

**Files:**
- Create: `penpen/synthetic.py`, `tests/test_tracking.py`
- Modify: `penpen/tracking.py` (add `Hit`, `DartTracker`, `hit_message`)

**Interfaces:**
- Consumes: `DartDetector`, `geometry.fit_plane`, `config.venue_m`.
- Produces: `penpen.synthetic`:
  - `SyntheticRoom(venue, seed=0)` with `.camera` at `(1.2, 2.4, 3.0)` m looking at `(0, 1.2, 0)`, 60° hfov, k1 = -0.12 (reuse Snapshot's `Camera` class), `.calibration() -> {"tarp": entry}`.
  - `room.dart(x, y, speed=20.0, t0=0.0, start=(0.0, 1.0, venue["shooter_to_tarp"])) -> path` where `path(t) -> (3,) position or None` and `path.impact` is the impact time. Path: straight line with gravity from `start` to `(x, y, 0)`; after impact it bounces back with velocity `(0.1·vx, +0.5, +2.0)` m/s plus gravity until the floor, then lies still at `z = 0.3`.
  - `room.person(t0, t1) -> path` of a dark 0.4 × 1.5 m box walking across in front of the tarp at z = 1 m.
  - `room.frame(t, things: list[path], light=0) -> gray` (uint8, 1280×720); a dart is a 7 cm × 1.3 cm dark capsule (grey 30) with motion blur over 0.6 ms; `light` adds a constant to every pixel.
  - `frames(room, things, start, end, fps=120, light_at=None) -> iter[(gray, t)]`; `light_at=(t, delta)` steps the brightness at time `t`.
- Produces: `penpen.tracking`:
  - `@dataclass Hit: t: float; x: float; y: float`.
  - `DartTracker(calibration_entry, venue, tracking_cfg)`, `.process(gray, t) -> list[Hit]`.
  - `hit_message(hit, now, id) -> {"type": "hit", "id", "x", "y", "age"}` (floats rounded to 4 places).

**Algorithm (what the tests don't determine):**
- Track blobs frame to frame by nearest neighbour as Snapshot's `TarpTracker` does, but with up to 8 live tracks, matching gate `60 m/s · dt` in plane coordinates, and a track lost after 0.03 s unseen.
- A blob's plane position is where its ray meets the tarp plane, so a dart in flight converges on its impact point and moves away again after bouncing. **Impact** = the turn in the track: the first frame `k` where the plane-velocity direction changes by more than 100°, or the speed falls below 30% of the median in-flight speed. Fit lines to the 3 points before and after `k` and take their closest approach, as Snapshot's `_kink` does. Fallback: a track with ≥ 4 points and plane speed > 3 m/s that vanishes → impact at its last point.
- After a hit, the track is retired, and for 0.6 s any new track that starts within 0.25 m of that impact is marked spent and never emits (dart sliding down the tarp, then dropping).
- A track must have travelled at least `min_travel_ft` in the plane before it can emit (blocks jitter and darts on the floor).
- Blobs larger than `max_area_px` are ignored (people). If more than 40 blobs appear in one frame (light change), skip the frame and reset the background, as Snapshot's detector does.
- Only emit hits whose point lies within the picture extended by 0.3 m on every side.

- [ ] **Step 1: Write failing tests** in `tests/test_tracking.py`, each building a `SyntheticRoom(venue_m(load()))`, a `DartTracker(room.calibration()["tarp"], ...)`, and feeding `frames(...)`:
  - `test_single_dart_position`: darts at (0, 1.2), (-1.0, 0.5), (1.1, 2.2) separately → one hit each, within 0.02 m, and `abs(hit.t - path.impact) < 1/120`.
  - `test_rapid_fire`: three darts at t0 = 0, 0.1, 0.2 at x = -0.8, 0, 0.8 → exactly 3 hits, in order.
  - `test_two_in_air`: two darts with the same t0 at (−0.5, 1.0) and (0.5, 1.4) → 2 hits.
  - `test_falling_down_tarp`: one dart → exactly 1 hit over 2 s of footage.
  - `test_dart_on_floor`: a dart already lying on the floor from t = 0 → 0 hits.
  - `test_person_walks_past`: `room.person(0, 2)` → 0 hits.
  - `test_light_change`: no darts, `light_at=(0.5, 40)` → 0 hits.
  - `test_outside_picture`: a dart aimed at x = image_width/2 + 1.0 m → 0 hits; at x = image_width/2 + 0.1 → 1 hit with x beyond the edge.
  - `test_speed_range`: darts at 12 m/s and 30 m/s → 1 hit each within 0.02 m.
  - `test_hit_message`: `hit_message(Hit(1.0, 0.123456, 1.0), 1.05, 7) == {"type": "hit", "id": 7, "x": 0.1235, "y": 1.0, "age": 0.05}`.
- [ ] **Step 2:** Run `python -m pytest tests/test_tracking.py -v`. Expected: FAIL.
- [ ] **Step 3:** Implement `synthetic.py` and `DartTracker`.
- [ ] **Step 4:** Run the tests. Expected: PASS. Tune constants in the algorithm only within the ranges above unless a test proves them wrong; note any change in the commit message.
- [ ] **Step 5:** Commit: `git commit -m "Find dart impacts, with simulated darts for testing"`.

### Task 5: Real dart clips

Needs your human partner and the rig from Task 2–3.

**Files:**
- Create: `tests/test_real_clips.py`, `docs/recording-clips.md`

**Interfaces:**
- Consumes: `capture.record`, `capture.replay_frames`, `DartTracker`, `config.load_calibration`.
- Produces: clip labels format `data/clips/<name>/labels.json`: `{"hits": [[x_m, y_m], ...], "tolerance_m": 0.05}` (positions measured from tape marks or a target sheet on the tarp; order of firing).

- [ ] **Step 1:** Write `docs/recording-clips.md`: tape a printed grid of 9 crosses on the tarp, measure each cross's (x, y) from the picture's centre and floor, and record these clips with `python -m penpen record <name> --seconds 15`: `single` (one dart at each cross, slowly), `burst` (3-dart bursts), `misses` (darts into the netting beside the tarp), `collect` (walking up and picking darts off the floor), `lights` (room light on and off). Write `labels.json` for each.
- [ ] **Step 2:** Write `tests/test_real_clips.py`: for every folder in `data/clips/` with a `labels.json`, run its frames through `DartTracker` and assert the number of hits equals `len(labels["hits"])` and each matches its labelled point (in order) within `tolerance_m`. Skip with a clear message when `data/clips/` has no labelled clips.
- [ ] **Step 3:** Ask your human partner to record the clips. Run `python -m pytest tests/test_real_clips.py -v`.
- [ ] **Step 4:** If clips fail, tune `tracking` values in `config.json` first, then the tracker's constants; re-run Task 4's tests after any code change. Record the final values and results in `docs/hardware-check.md`.
- [ ] **Step 5:** Commit: `git commit -m "Check the tracker against real dart clips"` (clips themselves stay out of git).

### Task 6: Server, scores and the CLI

**Files:**
- Create: `penpen/server.py`, `penpen/scores.py`, `tests/test_server.py`, `tests/test_scores.py`, `game/index.html` (placeholder: "Penpen Defense — game coming", shows the last hit as text; the game plan replaces it), `README.md`
- Modify: `penpen/__main__.py` (default `mouse`, `play`, `synthetic`, `replay <name>`, `--no-browser`)

**Interfaces:**
- Consumes: everything above.
- Produces: the HTTP/WebSocket contract in "Contract with the game"; `penpen.server.serve(cfg, source, clip=None, open_browser=True)`.
- Produces: `penpen.scores.Store(path=ROOT/"data"/"scores.json")`: `document() -> dict`, `add_player(name) -> dict`, `set_difficulty(name, difficulty) -> dict`, `record(name, mode, difficulty, result) -> list[str]`. Document: `{"players": {name: {"difficulty": "little"|"big"|"grownup", "bests": {mode: {difficulty: {field: value}}}}}}`. A result field counts as a best when higher than the stored one; `accuracy` only counts for results with `darts >= 10`. Name `"Guest"` is never stored (`record` returns `[]`). Writes are atomic (`config._write` pattern). Names: trimmed, 1–20 characters, otherwise `ValueError`.

Server, from Snapshot's `server.py`: keep `Hub` (without the monitor/on-air parts), `Tracking` (tarp only, `DartTracker`, sends `hit_message` per hit), `run_replay`, `run_synthetic` (random darts every 0.4–1.5 s at random points inside the picture, through the real tracker). Add the scores routes. A `CameraThread` that loses its camera logs "Tarp camera lost; still serving the game" and stops; the server keeps running.

- [ ] **Step 1: Write failing tests**:
  - `tests/test_scores.py`: `test_add_and_best` (record story `{"score": 500, "fish": 7}` then `{"score": 400, "fish": 9}` → second returns `["fish"]`), `test_guest_not_saved`, `test_accuracy_needs_ten_darts`, `test_bad_name`, `test_atomic_file` (file is valid JSON after each call).
  - `tests/test_server.py` (aiohttp test client, `pytest-aiohttp` not needed: use `aiohttp.test_utils.TestServer` in an `asyncio.run`): `test_venue` (fields and `displayLag == 0.06`), `test_screen_saved_and_broadcast`, `test_hit_reaches_websocket` (call `hub.send(hit_message(...))`, client receives it), `test_scores_routes`, `test_camera_lost_keeps_serving` (a `CameraThread` whose fake camera raises after 3 frames; `/api/venue` still answers).
- [ ] **Step 2:** Run `python -m pytest -v`. Expected: new tests FAIL.
- [ ] **Step 3:** Implement `scores.py`, `server.py`, the CLI and the placeholder page. README: what it is, `pip install -r requirements.txt`, commands (`python -m penpen` mouse, `play`, `synthetic`, `cameras`, `ircheck`, `lens`, `calibrate [--click]`, `record`, `replay`), indoor placement (camera high and to one side, out of the line of fire and out of a kid's reach; shooters at least 4 ft away; IR floods beside the camera), safety (eye protection for everyone in the room), and the setup order: ircheck → lens → calibrate → tape the corners → line up the picture.
- [ ] **Step 4:** Run `python -m pytest -v`. Expected: all PASS. Run `python -m penpen synthetic --no-browser` for 10 s: it prints a line per hit.
- [ ] **Step 5:** Commit: `git commit -m "Serve hits and scores to the game"`.
