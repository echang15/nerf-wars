"""Finds black darts in the tarp camera's frames and works out where each one hit the tarp.

All positions are metres on the tarp plane: x right of the picture's centre, y above the floor.
"""
from dataclasses import dataclass, field
from math import hypot

import cv2
import numpy as np

from .geometry import PlaneMap


@dataclass
class Blob:
    at: tuple      # plane metres: where the ray through it meets the tarp
    pixel: tuple
    area: int


@dataclass
class Hit:
    t: float
    x: float
    y: float


def line_fit(t, p):
    """Least-squares p = a + b*t for each column. Returns (value at t=0, slope, rms residual)."""
    A = np.stack([np.ones_like(t), t], 1)
    coef, *_ = np.linalg.lstsq(A, p, rcond=None)
    return coef[0], coef[1], float(np.sqrt(np.mean((A @ coef - p) ** 2)))


class FrameClock:
    """Removes USB delivery jitter from frame times, and notices dropped frames."""

    def __init__(self, fps):
        self.period, self.t = 1 / fps, None

    def stamp(self, arrival):
        if self.t is None or arrival - self.t > 0.5:
            self.t = arrival
            return self.t
        steps = max(1, round((arrival - self.t) / self.period))
        predicted = self.t + steps * self.period
        error = arrival - predicted
        self.period += 0.002 * error / steps  # learns the camera's true rate
        self.t = predicted + 0.05 * error
        return self.t


class DartDetector:
    """Dark blobs (darts) that were not there a moment ago, in calibrated plane coordinates."""

    def __init__(self, calibration, cfg):
        self.to_plane = PlaneMap(calibration)
        self.threshold = cfg["threshold"]
        self.areas = cfg["min_area_px"], cfg["max_area_px"]
        self.background = None
        self.n = 0

    def __call__(self, gray):
        return [b.at for b in self.blobs(gray)]

    def blobs(self, gray):
        """Dark blobs as Blob(at: plane metres, pixel, area). Blobs touching the picture's edge are left out:
        only part of whatever it is can be seen there."""
        if self.background is None or self.background.shape != gray.shape:
            self._reset(gray)
            return []
        darker = cv2.subtract(self.bg8, gray)
        self.n += 1
        if self.n % 4 == 0:
            cv2.accumulateWeighted(gray, self.background, 0.04)
            self.bg8 = cv2.convertScaleAbs(self.background)
        _, mask = cv2.threshold(darker, self.threshold, 255, cv2.THRESH_BINARY)
        if not cv2.countNonZero(mask):
            return []
        count, _, stats, centers = cv2.connectedComponentsWithStats(mask, connectivity=8)
        if count > 41:  # 40+ blobs at once is a lighting change, not darts: start again from this picture
            self._reset(gray)
            return []
        h, w = gray.shape
        keep = [i for i in range(1, count) if self.areas[0] <= stats[i, cv2.CC_STAT_AREA] <= self.areas[1]
                and stats[i, cv2.CC_STAT_LEFT] > 0 and stats[i, cv2.CC_STAT_TOP] > 0
                and stats[i, cv2.CC_STAT_LEFT] + stats[i, cv2.CC_STAT_WIDTH] < w and stats[i, cv2.CC_STAT_TOP] + stats[i, cv2.CC_STAT_HEIGHT] < h]
        if not keep:
            return []
        at = self.to_plane(centers[keep])
        return [Blob(tuple(map(float, a)), tuple(map(float, centers[i])), int(stats[i, cv2.CC_STAT_AREA])) for a, i in zip(at, keep)]

    def _reset(self, gray):
        self.background = gray.astype(np.float32)
        self.bg8 = gray.copy()


DART_HALF = 0.035  # the dart's centre is this far behind its tip
SHOOTER_HEIGHT = 1.0  # m: about where a blaster is held


@dataclass
class Track:
    t: list = field(default_factory=list)
    p: list = field(default_factory=list)    # plane metres
    px: list = field(default_factory=list)   # camera pixels
    spent: bool = False                      # has hit already, or is a dart falling from a hit: never reports one

    def add(self, t, blob):
        self.t.append(t)
        self.p.append(blob.at)
        self.px.append(blob.pixel)


class DartTracker:
    """Follows darts across the tarp camera's picture and reports each impact once.

    A dart's position in the plane is where the camera's ray through it meets the tarp. In flight that point races
    towards the impact; once the dart bounces off it slows right down and heads back. That turn is the impact.
    """

    MAX_TRACKS = 8
    GATE = 60.0          # m/s in the plane: how far a dart's point may move between frames
    LOST = 0.03          # s unseen before a track ends
    TURN_DEG = 100.0
    SLOW = 0.3           # a step this much slower than the flight is the dart leaving the tarp
    VANISH_SPEED = 3.0   # m/s: a track this fast that disappears mid-picture hit where it was last seen
    SPENT_TIME, SPENT_RADIUS = 0.6, 0.25
    EDGE_PX = 40

    def __init__(self, calibration, venue, cfg):
        self.detect = DartDetector(calibration, cfg)
        self.min_travel = cfg.get("min_travel_ft", 0.5) * 0.3048
        self.eye = self.detect.to_plane.camera_position()
        self.shooter_to_tarp = venue["shooter_to_tarp"]
        w = venue["image_width"] / 2 + 0.3
        self.box = -w, w, venue["image_bottom"] - 0.3, venue["image_bottom"] + venue["image_height"] + 0.3
        self.tracks, self.recent = [], []  # recent: (time, x, y) of the latest hits
        self.size = None

    def process(self, gray, t):
        self.size = gray.shape[::-1]
        blobs = self.detect.blobs(gray)
        used, lost = set(), []
        pairs = sorted((hypot(b.at[0] - k.p[-1][0], b.at[1] - k.p[-1][1]), j, i)
                       for j, k in enumerate(self.tracks) for i, b in enumerate(blobs))
        matched = set()
        for d, j, i in pairs:
            k = self.tracks[j]
            if j in matched or i in used or d > self.GATE * max(t - k.t[-1], 1 / 240):
                continue
            matched.add(j)
            used.add(i)
            k.add(t, blobs[i])
        for j, k in enumerate(self.tracks):
            if j not in matched and t - k.t[-1] > self.LOST:
                lost.append(k)
        self.tracks = [k for k in self.tracks if k not in lost]
        self.recent = [r for r in self.recent if t - r[0] < self.SPENT_TIME]
        for i, b in enumerate(blobs):
            if i not in used:
                k = Track()
                k.add(t, b)
                k.spent = any(hypot(b.at[0] - x, b.at[1] - y) < self.SPENT_RADIUS for _, x, y in self.recent)
                self.tracks.append(k)
        self.tracks = self.tracks[-self.MAX_TRACKS:]
        hits = []
        for k in self.tracks:
            if not k.spent:
                hit = self._turn(k)
                if hit:
                    hits.append(self._report(k, hit))
        for k in lost:
            if not k.spent:
                hit = self._vanished(k)
                if hit:
                    hits.append(self._report(k, hit))
        return [h for h in hits if h]

    def _report(self, track, hit):
        track.spent = True
        x0, x1, y0, y1 = self.box
        if not (x0 < hit.x < x1 and y0 < hit.y < y1):
            return None
        self.recent.append((hit.t, hit.x, hit.y))
        return hit

    def _travelled(self, track, upto):
        p = np.array(track.p[:upto + 1])
        return np.hypot(*(p.max(0) - p.min(0))) >= self.min_travel

    def _turn(self, track):
        n = len(track.t)
        if n < 6:
            return None
        t, p = np.array(track.t), np.array(track.p)
        step = np.diff(p, axis=0)
        speed = np.hypot(*step.T) / np.diff(t)
        for k in range(2, n - 3):  # k: the last point before the turn; three points after it confirm it
            flight = np.median(speed[:k])
            a, b = step[k - 1], step[k + 1]
            cos = np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-12)
            turned = cos < np.cos(np.radians(self.TURN_DEG))
            slowed = speed[k] < self.SLOW * flight and speed[k + 1] < self.SLOW * flight
            if (turned or slowed) and self._travelled(track, k):
                return self._meet(t, p, k)
        return None

    def _meet(self, t, p, k):
        """Where the line through the last points in flight meets the line through the first points after the bounce."""
        t0 = t[0]
        i = max(0, k - 2)
        a1, b1, _ = line_fit(t[i:k + 1] - t0, p[i:k + 1])
        a2, b2, _ = line_fit(t[k + 1:k + 4] - t0, p[k + 1:k + 4])
        dv = b1 - b2
        th = float(np.clip(np.dot(a2 - a1, dv) / max(np.dot(dv, dv), 1e-12), t[k] - t0, t[k + 1] - t0))
        x, y = a1 + b1 * th
        return self._tip(Hit(t0 + th, float(x), float(y)))

    def _tip(self, hit):
        """The camera sees the dart's middle, which is still DART_HALF out from the tarp when the tip touches it.
        Step back along the camera's ray to the middle, then forward along the flight to the tip. The flight is taken
        to come from the shooter, standing centred at shooter_to_tarp with the blaster SHOOTER_HEIGHT up."""
        if self.eye is None:
            return hit
        ex, ey, ez = self.eye
        s = DART_HALF / abs(ez)
        mx, my = hit.x + (ex - hit.x) * s, hit.y + (ey - hit.y) * s
        f = DART_HALF / self.shooter_to_tarp
        return Hit(hit.t, mx + mx * f, my + (my - SHOOTER_HEIGHT) * f)

    def _vanished(self, track):
        """Fallback: a fast dart that disappeared in the middle of the picture."""
        if len(track.t) < 4 or not self._travelled(track, len(track.t) - 1):
            return None
        (x0, y0), (x1, y1) = track.p[-2], track.p[-1]
        if hypot(x1 - x0, y1 - y0) / (track.t[-1] - track.t[-2]) < self.VANISH_SPEED:
            return None
        u, v = track.px[-1]
        w, h = self.size
        if min(u, v, w - u, h - v) < self.EDGE_PX:
            return None  # it flew out of view
        return Hit(track.t[-1], x1, y1)


def hit_message(hit, now, id):
    return {"type": "hit", "id": id, "x": round(hit.x, 4), "y": round(hit.y, 4), "age": round(now - hit.t, 4)}
