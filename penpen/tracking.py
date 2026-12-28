"""Finds black darts in the tarp camera's frames and works out where each one hit the tarp.

All positions are metres on the tarp plane: x right of the picture's centre, y above the floor.
"""
import cv2
import numpy as np

from .geometry import PlaneMap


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
        if self.background is None or self.background.shape != gray.shape:
            self.background = gray.astype(np.float32)
            self.bg8 = gray.copy()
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
        keep = [i for i in range(1, count) if self.areas[0] <= stats[i, cv2.CC_STAT_AREA] <= self.areas[1]]
        if not keep or len(keep) > 40:  # 40+ blobs at once is a lighting change, not darts
            return []
        return [tuple(map(float, p)) for p in self.to_plane(centers[keep])]
