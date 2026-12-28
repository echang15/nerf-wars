"""Camera reading, the Mac helper's pipe, recording and the IR check."""
import struct
import sys
import textwrap
import time

import numpy as np
import pytest

from penpen import capture, config
from penpen.ircheck import measure
from penpen.tracking import FrameClock
from tests.fake_camera import FakeCapture


def test_frame_clock_regular():
    clock = FrameClock(120)
    stamps = [clock.stamp(10 + i / 120 + (0.003 if i % 3 == 0 else 0)) for i in range(240)]
    gaps = np.diff(stamps[100:])
    assert gaps == pytest.approx(1 / 120, abs=0.001)


def test_frame_clock_dropped_frame():
    clock = FrameClock(120)
    for i in range(50):
        last = clock.stamp(i / 120)
    assert clock.stamp(52 / 120) - last == pytest.approx(3 / 120, abs=0.001)  # frames 50 and 51 were dropped


def test_exposure_units():
    assert capture.uvc_exposure(None) == 0
    assert capture.uvc_exposure(-10) == 10
    assert capture.uvc_exposure(-14) == 1
    assert capture.uvc_exposure(25) == 25


def fake_helper(tmp_path, body):
    script = tmp_path / "helper.py"
    script.write_text("import struct, sys, time\nout = sys.stdout.buffer\n" + textwrap.dedent(body))
    return [sys.executable, str(script)]


def test_reads_frames_from_the_pipe(tmp_path):
    cmd = fake_helper(tmp_path, """
        for i in range(3):
            out.write(struct.pack("<IId", 4, 2, i / 120) + bytes([i]) * 8)
            out.flush()
        sys.stdin.read()
    """)
    cam = capture.MacCamera(cmd)
    frames = [cam.read() for _ in range(3)]
    assert all(ok for ok, _ in frames)
    assert (frames[2][1] == 2).all()
    cam.release()
    assert cam.proc.poll() is not None


def test_measure_dark_dart():
    frames = []
    for _ in range(10):
        f = np.full((720, 1280), 170, np.uint8)
        f[300:306, 600:630] = 40
        frames.append(f)
    m = measure(frames, None)
    assert m["dart_contrast"] >= 100
    assert m["picture_flicker"] < 1


def test_measure_flicker():
    frames = [np.full((720, 1280), 170 if i % 2 else 190, np.uint8) for i in range(10)]
    assert measure(frames, None)["picture_flicker"] == pytest.approx(20, abs=1)


def test_record_and_replay(tmp_path, monkeypatch):
    monkeypatch.setattr(capture, "CLIPS", tmp_path)
    monkeypatch.setattr(capture, "open_camera", lambda spec: FakeCapture(size=(64, 48)))
    cfg = config.load()
    capture.record(cfg, "test", 0.2)
    out = list(capture.replay_frames("test"))
    assert len(out) > 3
    times = [t for _, _, t in out]
    assert times == sorted(times)
    assert out[0][1].shape == (48, 64)
