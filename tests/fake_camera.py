"""Stands in for a real camera: read() gives (ok, frame) like cv2.VideoCapture."""
import time

import numpy as np


class FakeCapture:
    def __init__(self, frames=None, fail_after=None, size=(64, 48)):
        self.n, self.fail_after, self.size, self.released = 0, fail_after, size, False
        self.frames = frames

    def read(self):
        if self.fail_after is not None and self.n >= self.fail_after:
            raise OSError("camera unplugged")
        self.n += 1
        time.sleep(1 / 240)
        if self.frames is not None:
            return True, self.frames[(self.n - 1) % len(self.frames)]
        w, h = self.size
        return True, np.full((h, w), self.n % 256, np.uint8)

    def release(self):
        self.released = True
