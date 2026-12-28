# Recording real dart clips

The tracker was tuned on simulated darts. These clips check it against real ones, in your room, with your camera.
Do this after `ircheck` passes and the tarp camera is calibrated (`python -m penpen lens`, then `python -m penpen calibrate`).

## 1. Mark nine crosses

Tape nine crosses on the tarp, inside the picture, in a 3 × 3 grid. For each, measure:

- **x:** how far right of the picture's centre it is (negative if left).
- **y:** how high above the floor it is.

Measure in metres. Write them down as you go.

## 2. Record

Stand where the kids will stand, at least 4 ft away. Each command records 15 s into `data/clips/<name>/`:

| Clip | What to do |
|---|---|
| `python -m penpen record single --seconds 30` | One dart at each cross, slowly, in order |
| `python -m penpen record burst` | Three quick darts at the top-left, centre and bottom-right crosses, twice |
| `python -m penpen record misses` | Darts into the netting beside and above the tarp, not on it |
| `python -m penpen record collect` | Walk up and pick the darts off the floor. No shooting |
| `python -m penpen record lights` | Switch the room light off and on a few times. No shooting |

## 3. Label

In each clip's folder, write `labels.json` with the crosses you hit, in the order you fired:

```json
{"hits": [[-0.8, 1.4], [0.0, 1.4], [0.8, 1.4]], "tolerance_m": 0.05}
```

`misses`, `collect` and `lights` get `{"hits": []}`. If a dart missed its cross, leave the clip out or measure where it really hit.

## 4. Check

    python -m pytest tests/test_real_clips.py -v

If a clip fails, try changing `threshold` (lower if darts are missed, higher if there are false hits) and `min_area_px`
in `config.json` first. Write what you changed, and the results, in `docs/hardware-check.md`.
