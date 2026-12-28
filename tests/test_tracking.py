"""The dart tracker, on simulated tarp-camera footage."""
import numpy as np
import pytest

from penpen import config
from penpen.synthetic import SyntheticRoom, frames
from penpen.tracking import DartTracker, Hit, hit_message

CFG = config.load()
VENUE = config.venue_m(CFG)


def run(things, end=1.5, seed=0, light_at=None):
    room = SyntheticRoom(VENUE, seed)
    made = [t(room) for t in things]
    tracker = DartTracker(room.calibration()["tarp"], VENUE, CFG["tracking"])
    hits = []
    for gray, t in frames(room, made, 0.0, end, light_at=light_at):
        hits += tracker.process(gray, t)
    return hits, made


def dart(x, y, **kw):
    return lambda room: room.dart(x, y, **{"t0": 0.2, **kw})


@pytest.mark.parametrize("x,y", [(0, 1.2), (-1.0, 0.5), (1.1, 1.6)])
def test_single_dart_position(x, y):
    hits, (path,) = run([dart(x, y)])
    assert len(hits) == 1
    assert np.hypot(hits[0].x - x, hits[0].y - y) < 0.02
    assert abs(hits[0].t - path.impact) < 1 / 120


def test_rapid_fire():
    hits, _ = run([dart(-0.8, 1.0, t0=0.2), dart(0, 1.0, t0=0.3), dart(0.8, 1.0, t0=0.4)])
    assert len(hits) == 3
    assert [round(h.x, 1) for h in hits] == [-0.8, 0.0, 0.8]


def test_two_in_air():
    hits, _ = run([dart(-0.5, 1.0), dart(0.5, 1.4)])
    assert sorted((round(h.x, 1), round(h.y, 1)) for h in hits) == [(-0.5, 1.0), (0.5, 1.4)]


def test_falling_down_tarp():
    hits, _ = run([dart(0.2, 1.6)], end=2.0)
    assert len(hits) == 1


def test_dart_on_floor():
    hits, _ = run([lambda room: room.lying(0.3, 0.5)], end=1.0)
    assert hits == []


def test_person_walks_past():
    hits, _ = run([lambda room: room.person(0.0, 2.0)], end=2.0)
    assert hits == []


def test_light_change():
    hits, _ = run([], end=1.0, light_at=(0.5, -40))
    assert hits == []


def test_outside_picture():
    far = VENUE["image_width"] / 2 + 1.0
    assert run([dart(far, 1.0)])[0] == []
    near = VENUE["image_width"] / 2 + 0.1
    hits, _ = run([dart(near, 1.0)])
    assert len(hits) == 1 and hits[0].x > VENUE["image_width"] / 2


@pytest.mark.parametrize("speed", [12.0, 30.0])
def test_speed_range(speed):
    hits, _ = run([dart(0.3, 1.1, speed=speed)])
    assert len(hits) == 1
    assert np.hypot(hits[0].x - 0.3, hits[0].y - 1.1) < 0.02


def test_hit_message():
    assert hit_message(Hit(1.0, 0.123456, 1.0), 1.05, 7) == {"type": "hit", "id": 7, "x": 0.1235, "y": 1.0, "age": 0.05}


def test_random_darts():
    """Regression sweep: darts anywhere on the picture, at any speed, are each found once within 2 cm."""
    rng = np.random.default_rng(1)
    for seed in range(10):
        x, y = rng.uniform(-1.15, 1.15), rng.uniform(0.35, 1.62)
        hits, _ = run([dart(x, y, speed=rng.uniform(12, 30), t0=0.1 + rng.random() / 120)], end=0.9, seed=seed)
        assert len(hits) == 1
        assert np.hypot(hits[0].x - x, hits[0].y - y) < 0.02
