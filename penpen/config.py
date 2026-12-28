import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FT = 0.3048
CONFIG = ROOT / "config.json"
CALIBRATION = ROOT / "calibration.json"


def load():
    return json.loads(CONFIG.read_text())


def _write(path, data):
    """Replaces the file in one go, so a crash can't leave half of it."""
    new = path.with_suffix(".tmp")
    new.write_text(json.dumps(data, indent=2) + "\n")
    new.replace(path)


def save(cfg):
    _write(CONFIG, cfg)


def cameras(cfg):
    """The cameras in use: only the tarp camera."""
    return {"tarp": cfg["cameras"]["tarp"]}


def venue_m(cfg):
    """Venue measurements in metres."""
    return {k.removesuffix("_ft"): v * FT for k, v in cfg["venue"].items()}


def image_corners_m(cfg):
    """Projected image corners on the tarp: top-left, top-right, bottom-right, bottom-left."""
    v = venue_m(cfg)
    w, b, t = v["image_width"] / 2, v["image_bottom"], v["image_bottom"] + v["image_height"]
    return [[-w, t], [w, t], [w, b], [-w, b]]


def load_calibration():
    return json.loads(CALIBRATION.read_text()) if CALIBRATION.exists() else {}


def save_calibration(**entries):
    data = load_calibration()
    data.update(entries)
    _write(CALIBRATION, data)
