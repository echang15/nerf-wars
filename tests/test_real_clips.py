"""The tracker on real recorded dart clips. Each labelled clip in data/clips/<name>/ must give exactly its labelled hits.

labels.json: {"hits": [[x_m, y_m], ...] in firing order, "tolerance_m": 0.05}
"""
import json

import numpy as np
import pytest

from penpen import capture, config
from penpen.tracking import DartTracker

LABELLED = sorted(p.parent.name for p in capture.CLIPS.glob("*/labels.json")) if capture.CLIPS.exists() else []


def track_clip(name, calibration, cfg):
    tracker = DartTracker(calibration, config.venue_m(cfg), cfg["tracking"])
    return [h for _, gray, t in capture.replay_frames(name) for h in tracker.process(gray, t)]


@pytest.mark.skipif(not LABELLED, reason="no labelled clips in data/clips/ yet: see docs/recording-clips.md")
@pytest.mark.parametrize("name", LABELLED)
def test_clip(name):
    cfg, cal = config.load(), config.load_calibration()
    if "tarp" not in cal:
        pytest.skip("the tarp camera isn't calibrated: run `python -m penpen calibrate`")
    labels = json.loads((capture.CLIPS / name / "labels.json").read_text())
    hits = track_clip(name, cal["tarp"], cfg)
    assert len(hits) == len(labels["hits"]), f"{name}: found {[(round(h.x, 2), round(h.y, 2)) for h in hits]}"
    for h, (x, y) in zip(hits, labels["hits"]):
        assert np.hypot(h.x - x, h.y - y) < labels.get("tolerance_m", 0.05)
