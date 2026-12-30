# Penpen Defense

A family-friendly cartoon arcade shooter built for real Nerf blasters — and playable right in your browser.

Penpen the penguin guards a bucket of fish from mischievous arctic critters across five snowy stages, projected onto a white tarp. Shoot real Nerf blasters loaded with **black darts**, and an infrared camera tracks every dart hit in real time — or click and tap to play directly in the browser!

<p align="center">
  <a href="https://echang15.github.io/nerf-wars/"><strong>▶ Play Live Browser Demo</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="https://echang15.github.io/nerf-wars/intro.html"><strong>Watch Animated Intro</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="https://echang15.github.io/nerf-wars/art.html"><strong>View Character &amp; Art Showcase</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="https://echang15.github.io/nerf-wars/art.html?hits"><strong>Inspect Hitboxes</strong></a>
</p>

![Penpen Defense title screen](docs/screenshots/title.png)

## Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/story.png" alt="Story mode on The Shore with gull bonk VFX"><br><sub><b>Story Mode</b> — Five snowy stages culminating in the King Pelican boss</sub></td>
    <td><img src="docs/screenshots/practice.png" alt="Practice carnival shooting gallery with bullseyes and cutouts"><br><sub><b>Practice Mode</b> — Carnival shooting gallery with still, moving, and mixed targets</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/cast.png" alt="Full cast of Penpen Defense characters and props" width="85%"><br>
  <sub><b>The Cast</b> — Original hand-crocheted amigurumi cartoon arcade sprites with articulated puppet rigs</sub>
</p>

## Play Right Now

- **In your browser (GitHub Pages):** Open **[echang15.github.io/nerf-wars](https://echang15.github.io/nerf-wars/)** and click or tap to shoot. Players, difficulties, and personal bests are saved locally in your browser.
- **Locally with Python (no camera needed):**
  ```bash
  pip install -r requirements.txt
  python -m penpen              # click to shoot
  python -m penpen synthetic    # simulated darts through the real IR tracker
  ```
  Needs Python 3.10+ and Chrome or Edge.

## Game Modes

Pick who's shooting, then choose **Story** or a **Practice** layout from the main menu:

- **Story Mode:** Travel with Penpen across five painted winter stages — *The Shore*, *The Fishing Hole*, *The Snowy Woods*, *The Igloo Village*, and *The Big Iceberg*. Gulls, seals, foxes, and puffins sneak between cover to swipe fish from Penpen's bucket, leading up to a multi-hit showdown with **King Pelican**. Bonk a critter carrying a fish and it hops right back into the bucket! There's no game over: your final score combines the fish you kept and the critters you bonked.
- **Practice Mode:** Classic carnival shooting gallery with still bullseyes, swinging/sliding targets, and pop-up critter cutouts for 60 seconds or free play. Results report your average dart offset from bullseye center (handy for verifying projector/camera alignment).
- **Darts per magazine** (*Settings*): Match your Nerf blaster's magazine size. When empty, Penpen ducks behind a snowbank so critters can't steal while you reload; press **Space** (or **Next** on a presentation clicker) once reloaded.
- **Animated Intro:** Choose **Watch intro** from the main menu, open [intro.html](https://echang15.github.io/nerf-wars/intro.html), or play [`docs/penpen-intro.mp4`](docs/penpen-intro.mp4) to watch the 15-second AI-animated intro (generated with Gemini Omni 1.2 Flash from the game's crocheted assets) starring Penpen pushing his fish sled across his snowy world and bonking a fish-thief gull.
- **Difficulty presets:** *Little kid*, *Big kid*, or *Grown-up*. Each player keeps their own difficulty and personal bests per mode.

## Controls

| Keyboard / Mouse / Touch | Presentation Clicker | Action |
|---|---|---|
| Arrows / `Tab` | Next | Move menu highlight |
| `Enter` / `Space` | Back | Choose menu item |
| Click / Tap | *(real Nerf darts)* | Shoot |
| `Space` / `Enter` / Tap screen (touch) | Next | Reload during play |
| `Esc` / **Menu** button | Back | Pause, end run, or quit to menu |
| `F` | | Toggle full screen |
| `L` | | Line up the picture with tarp tape marks |
| `M` | | Sound on / off |

When running locally with `python -m penpen`, scores are stored in `data/scores.json`. In the static GitHub Pages demo, scores are stored in `localStorage`.

---

## Real-World Nerf Blaster & IR Camera Setup

### Hardware

- **Camera:** Mono global-shutter USB camera, 120 fps, without an IR-cut filter (OV9281, the same model used by Snapshot), fitted with an **850 nm IR-pass filter**, plus one or two **850 nm IR floodlights**.
- **Projector:** Optoma HD70, Anker Nebula Prism, or any projector whose light is invisible in 850 nm infrared (`ircheck` verifies this first).
- **Target area:** A white tarp, catch netting around it, and **black Nerf darts**.

### Room Layout

- **Shooting line:** Shooters stand at least **4 ft** from the tarp (mark the line on the floor).
- **Camera:** Mounted high and off to one side, out of the line of fire and out of reach, seeing the entire projected image without shooters blocking its view.
- **IR floodlights:** Placed next to the camera.
- **Projector:** Out of the line of fire, high enough that shooters don't cast shadows onto the tarp.
- Record your physical measurements (in feet) in `config.json`: `image_width_ft`, `image_height_ft`, `image_bottom_ft` (bottom edge of the image above the floor), and `shooter_to_tarp_ft`.

> **Safety:** Everyone in the room should wear eye protection. Keep breakable items well clear of the tarp.

### Calibration Steps (in order)

1. Run `python -m penpen cameras` to list attached cameras and put the right `index` under `tarp` in `config.json`. *(On macOS, a small camera helper builds automatically on first run via `xcode-select --install`.)*
2. Run `python -m penpen ircheck`: hold a black dart against the tarp, then play moving video on the projector. You need **"darts OK"** and **"projector invisible to the camera"**. Log results in `docs/hardware-check.md` — **stop here if either fails.**
3. **Lens calibration (once, before mounting):** With the IR filter off, run `python -m penpen --no-browser`, open `http://localhost:8000/lens.html` full screen on a laptop, and run `python -m penpen lens` in a second terminal.
4. **Tarp camera calibration:** Mount the camera with the filter still off. Open `http://localhost:8000/calibration.html` full screen on the projector and run `python -m penpen calibrate`. Refit the IR filter without shifting the camera. *(With the filter already on: tape the four corners and use `python -m penpen calibrate --click`.)*
5. Leave tape markers at the four corners of the projected picture.
6. Run `python -m penpen play`, press `F` for full screen, and press `L` to align the projected corners to the tape.
7. *(Optional)* Record real dart clips and test tracker tuning against them (see [docs/recording-clips.md](docs/recording-clips.md)).

`display_lag_ms` in `config.json` compensates for projector latency (default `60`). Moving targets in Practice mode make it easy to tune: if hits consistently register behind a moving target, raise `display_lag_ms`.

## CLI Commands

| Command | Description |
|---|---|
| `python -m penpen` | Play locally with the mouse |
| `python -m penpen play` | Play with the calibrated IR tarp camera |
| `python -m penpen synthetic` | Demo with simulated darts through the real tracker |
| `python -m penpen cameras` | List connected cameras |
| `python -m penpen ircheck` | Verify dart visibility & projector invisibility in IR |
| `python -m penpen lens` | Calibrate camera lens intrinsics |
| `python -m penpen calibrate [--click]` | Calibrate the tarp camera homography |
| `python -m penpen record <name> [--seconds 20]` | Record raw camera frames to `data/clips/<name>/` |
| `python -m penpen replay <name>` | Replay a recorded clip through the tracker & game |

Add `--no-browser` to any of the first three commands to skip auto-opening a browser tab.

## Art & Customization

Characters, props, and painted backdrops use classic cartoon arcade PNG/WebP artwork in `game/assets/` rigged onto articulated animation skeletons in `game/art/*.js` (with procedural Canvas fallbacks). See [ART.md](ART.md) for the rig/hitbox contract and how to swap in custom sprites or backdrops, and explore the live viewer at [art.html](https://echang15.github.io/nerf-wars/art.html) (append `?hits` for hitboxes or `?backdrop=iceberg` for a scene preview).

## Tests & Deployment

```bash
npm test            # JavaScript game, rig, art, and backdrop tests
python -m pytest    # Python tracker, geometry, calibration, and server tests
```

Pushing to `main` automatically deploys the `game/` directory to GitHub Pages via [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

---

*The camera capture, lens, and calibration modules come from the Snapshot project.*
