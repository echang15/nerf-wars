import cv2
import numpy as np
import pytest

from penpen import calibrate, config
from penpen.geometry import PlaneMap


@pytest.fixture
def tmp_calibration(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "CALIBRATION", tmp_path / "calibration.json")


def test_solve_pattern_synthetic():
    cfg = config.load()
    w, h = calibrate.PATTERN
    seen_corners = np.float32([[180, 90], [1100, 130], [1060, 640], [210, 600]])  # where the camera sees the picture's corners
    M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), seen_corners)
    gray = cv2.warpPerspective(calibrate.pattern_image(), M, (1280, 720), borderValue=90)
    entry, err = calibrate.solve_pattern(gray, cfg)
    assert err < 0.01
    found = PlaneMap(entry)(seen_corners)
    assert np.abs(found - np.array(config.image_corners_m(cfg))).max() < 0.01


def test_screen_roundtrip(tmp_calibration):
    cfg = config.load()
    quad = [[0.01, 0.02], [0.98, 0.0], [1.0, 0.97], [0.0, 1.0]]
    calibrate.save_screen(cfg, quad, [1920, 1080])
    assert calibrate.screen(cfg) == {"quad": quad, "size": [1920, 1080]}


def test_screen_forgotten_when_picture_changes(tmp_calibration):
    cfg = config.load()
    calibrate.save_screen(cfg, [[0, 0], [1, 0], [1, 1], [0, 1]], [1920, 1080])
    cfg["venue"]["image_width_ft"] = 7.0
    assert calibrate.screen(cfg) is None


def test_click_targets_are_picture_corners():
    cfg = config.load()
    points, labels = calibrate.click_targets(cfg)
    assert points == config.image_corners_m(cfg) and len(labels) == 4
