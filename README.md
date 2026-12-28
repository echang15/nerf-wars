# Penpen Defense

An arcade shooter for the family. Penpen the penguin guards a pile of fish from cartoon critters, projected on a white tarp.
You shoot real Nerf blasters with **black darts** at the picture, and an infrared camera sees where each dart hits.

There's a story (a trip through five snowy scenes, about three minutes) and a practice mode with still and moving targets.
One person shoots at a time.

## Try it now (no camera)

Needs Python 3.10+ and Chrome or Edge.

    pip install -r requirements.txt
    python -m penpen              # click to shoot
    python -m penpen synthetic    # simulated darts through the real tracker

## Playing

Pick who's shooting, then choose **Story** or a **Practice** round from the menu.

- **Story:** Penpen travels through five scenes: the shore, the fishing hole, the snowy woods, the igloo village and the big iceberg.
  Gulls, seals, foxes and puffins sneak in from cover to steal fish from Penpen's bucket, and a pelican shows up at the end. Bonk them
  before they get away, and a stolen fish goes back in the bucket. There's no game over: your score is the fish you kept plus the critters you bonked.
- **Practice:** still targets, moving targets or a mix, for 60 seconds. The results show how far your darts land from the bullseye's centre,
  which also tells you whether the camera is lined up.
- **Darts per magazine** (Settings): set it to your blaster's size. When it's empty, Penpen ducks behind a snowbank, and the critters can't steal.
  Press Next on the clicker (or Space) when you've reloaded.
- **Difficulty:** Little kid, Big kid or Grown-up. Each player keeps their own, and their bests are kept for each one.

| Key | Clicker | |
|---|---|---|
| Arrows / Tab, Enter / Space | Next moves, Back chooses | Menus |
| Space | Next | Reload (during play) |
| Esc | Back | Menu (pauses) |
| `F` | | Full screen |
| `L` | | Line up the picture with the tape marks |
| `M` | | Sound on/off |

Click to shoot when there's no camera. Scores are kept on this computer in `data/scores.json`.

## What you need

- **Camera:** a mono global-shutter USB camera, 120 fps, without an IR-cut filter (OV9281, the same model as Snapshot's),
  with an **850 nm IR-pass filter**, plus one or two **850 nm IR floodlights**.
- **Projector:** the Optoma HD70 or an Anker Nebula Prism. Its picture must not show up in the IR camera: the first check below tests that.
- A white tarp, netting around it, and black Nerf darts.

## Where things go

- **Shooters stand at least 4 ft from the tarp.** Mark the line on the floor.
- **Camera:** high up and to one side, out of the line of fire and out of a kid's reach, seeing the whole picture.
  Not directly behind the shooters, or they block it.
- **IR floods:** next to the camera.
- **Projector:** out of the line of fire, high enough that nobody's shadow falls on the picture.
- Measure the picture and the shooting line into `config.json` (feet): `image_width_ft`, `image_height_ft`, `image_bottom_ft`
  (height of the picture's bottom edge above the floor), `shooter_to_tarp_ft`.

**Safety:** everyone in the room wears eye protection. Keep anything breakable away from the tarp.

## Setting up, in order

1. `python -m penpen cameras` lists the cameras. Put the right `index` under `tarp` in `config.json`.
   On a Mac the camera is read by a small helper built the first time with Apple's command line tools (`xcode-select --install`).
2. `python -m penpen ircheck`: hold a black dart against the tarp, then play a moving video on the projector.
   You need "darts OK" and "projector invisible to the camera". Write the result in `docs/hardware-check.md`. **If either fails, stop here.**
3. **Lens, once, before mounting:** with the IR filter off, run `python -m penpen --no-browser`, open
   `http://localhost:8000/lens.html` full screen on a laptop, and in a second terminal run `python -m penpen lens`.
4. **Tarp camera:** mount it, filter still off. Open `http://localhost:8000/calibration.html` full screen on the projector
   and run `python -m penpen calibrate`. Refit the filter without moving the camera. (With the filter on: tape the picture's four corners
   and use `python -m penpen calibrate --click`.)
5. Put tape at the picture's four corners and leave it there.
6. `python -m penpen play`, press `F` for full screen and `L` to line the picture up with the tape.
7. Optional but worth it: record real dart clips and check the tracker against them (`docs/recording-clips.md`).

`display_lag_ms` in `config.json` is the delay from the computer to the tarp (60 is a guess). Practice mode's moving targets show
whether it's right: if darts land consistently behind a moving target, raise it.

## Commands

| Command | |
|---|---|
| `python -m penpen` | Play with the mouse |
| `python -m penpen play` | Play with the tarp camera |
| `python -m penpen synthetic` | Simulated darts through the real tracker |
| `python -m penpen cameras` | List cameras |
| `python -m penpen ircheck` | Check darts and projector in infrared |
| `python -m penpen lens` | Measure the camera's lens |
| `python -m penpen calibrate [--click]` | Calibrate the tarp camera |
| `python -m penpen record <name> [--seconds 20]` | Record the camera to `data/clips/<name>/` |
| `python -m penpen replay <name>` | Run a recorded clip through the tracker and game |

Add `--no-browser` to any of the first three to not open the game.

## Art

Everything is drawn in code, in a 1950s cartoon style. `ART.md` explains how to replace it with custom art, and
`http://localhost:8000/art.html` shows every character (add `?hits` to see what counts as a hit).

## Tests

    python -m pytest
    npm test

The camera code (capture, lens, calibration) comes from the Snapshot project.
