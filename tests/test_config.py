import pytest

from penpen.config import cameras, image_corners_m, load, venue_m
from penpen.geometry import PlaneMap, fit_plane


def test_venue_in_metres():
    v = venue_m(load())
    assert v["image_width"] == pytest.approx(8 * 0.3048)
    assert "shooter_to_tarp" in v


def test_image_corners():
    expected = [[-1.2192, 1.6764], [1.2192, 1.6764], [1.2192, 0.3048], [-1.2192, 0.3048]]
    assert image_corners_m(load()) == [pytest.approx(c) for c in expected]


def test_only_tarp_camera():
    assert list(cameras(load())) == ["tarp"]


def test_plane_roundtrip():
    pixels = [[100, 80], [1180, 90], [1150, 650], [130, 640]]
    metres = [[-1.2, 2.4], [1.2, 2.4], [1.2, 0.3], [-1.2, 0.3]]
    entry, error = fit_plane(pixels, metres)
    assert error < 1e-6
    assert PlaneMap(entry)(pixels).ravel() == pytest.approx(sum(metres, []), abs=1e-6)
