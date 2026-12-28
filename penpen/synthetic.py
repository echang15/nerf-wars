"""Renders what the tarp camera would see of black darts, so the tracker can be tested without hardware.

World coordinates, metres: x right of the picture's centre, y above the floor, z out from the tarp towards the shooter.
"""
import cv2
import numpy as np

from .geometry import fit_plane

G = 9.81
SIZE = (1280, 720)
DART_LENGTH, DART_RADIUS = 0.07, 0.0065
DART_GREY, PERSON_GREY = 30, 35


class Camera:
    def __init__(self, eye, target, hfov_deg, k1=0.0):
        eye, target = np.array(eye, float), np.array(target, float)
        f = target - eye
        f /= np.linalg.norm(f)
        r = np.cross(f, [0, 1, 0])
        r /= np.linalg.norm(r)
        self.R, self.eye = np.stack([r, -np.cross(r, f), f]), eye
        self.f, self.k1 = SIZE[0] / 2 / np.tan(np.radians(hfov_deg) / 2), k1
        self.lens = {"K": [[self.f, 0, SIZE[0] / 2], [0, self.f, SIZE[1] / 2], [0, 0, 1]], "dist": [k1, 0, 0, 0, 0]}

    def project(self, pts):
        c = (np.atleast_2d(pts) - self.eye) @ self.R.T
        z = np.maximum(c[:, 2:], 0.05)
        n = c[:, :2] / z
        n = n * (1 + self.k1 * (n ** 2).sum(1, keepdims=True))  # barrel distortion
        return n * self.f + np.array(SIZE) / 2, c[:, 2]


def _ring(centre, axis, r, n=8):
    a = np.cross(axis, [0, 1, 0] if abs(axis[1]) < 0.9 else [1, 0, 0])
    a /= np.linalg.norm(a)
    b = np.cross(axis, a)
    angles = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return centre + r * (np.cos(angles)[:, None] * a + np.sin(angles)[:, None] * b)


class Dart:
    """A dart's tip position at time t (None before it is fired), and which way it points."""

    def __init__(self, start, hit, speed, t0):
        self.start, self.t0 = np.array(start, float), t0
        hit = np.array([hit[0], hit[1], 0.0])
        T = np.linalg.norm(hit - self.start) / speed
        self.v = (hit - self.start) / T + [0, G * T / 2, 0]
        self.hit, self.impact = hit, t0 + T
        self.axis = -self.v / np.linalg.norm(self.v)  # from the tip back along the body
        # It bounces back off the tarp and falls to the floor, where it lies still.
        self.bounce = np.array([0.1 * self.v[0], 0.5, 2.0])
        tb = (self.bounce[1] + np.sqrt(self.bounce[1] ** 2 + 2 * G * (hit[1] - DART_RADIUS))) / G
        self.rest = self.hit + self.bounce * tb - [0, G * tb * tb / 2, 0]
        self.rest[1], self.landed = DART_RADIUS, self.impact + tb

    def __call__(self, t):
        if t < self.t0:
            return None
        if t < self.impact:
            s = t - self.t0
            return self.start + self.v * s - [0, G * s * s / 2, 0]
        if t < self.landed:
            s = t - self.impact
            return self.hit + self.bounce * s - [0, G * s * s / 2, 0]
        return self.rest

    def outline(self, t):
        """3D points around the dart's body at time t."""
        tip = self(t)
        if tip is None:
            return None
        axis = self.axis if t < self.landed else np.array([0.0, 0.0, 1.0])
        return np.concatenate([_ring(tip + axis * 0.004, axis, DART_RADIUS), _ring(tip + axis * DART_LENGTH, axis, DART_RADIUS)])


class Lying(Dart):
    """A dart already on the floor."""

    def __init__(self, x, z):
        self.t0, self.impact = -1.0, None
        self.rest, self.landed, self.axis = np.array([x, DART_RADIUS, z]), -1.0, np.array([0.0, 0.0, 1.0])

    def __call__(self, t):
        return self.rest


class Person:
    """A dark box, 0.4 m wide and 1.5 m tall, walking across in front of the tarp at z = 1 m."""

    def __init__(self, t0, t1, z=1.0):
        self.t0, self.t1, self.z = t0, t1, z

    def __call__(self, t):
        s = np.clip((t - self.t0) / (self.t1 - self.t0), 0, 1)
        return np.array([-2.5 + 5.0 * s, 0.0, self.z])

    def outline(self, t):
        x, _, z = self(t)
        return np.array([[x + dx, y, z + dz] for dx in (-0.2, 0.2) for y in (0.0, 1.5) for dz in (-0.12, 0.12)])


class SyntheticRoom:
    def __init__(self, venue, seed=0):
        self.venue = venue
        self.camera = Camera((1.2, 2.4, 3.0), (0, 1.2, 0), 60, k1=-0.12)
        self.rng = np.random.default_rng(seed)
        self.noise = [np.clip(self.rng.normal(0, 4, SIZE[::-1]), -20, 20).astype(np.int8) for _ in range(5)]
        ramp = np.linspace(-25, 25, SIZE[0])[None, :]
        self.base = np.clip(170 + ramp + np.zeros(SIZE[::-1]), 0, 255).astype(np.uint8)

    def calibration(self):
        v = self.venue
        w, b, t = v["image_width"] / 2, v["image_bottom"], v["image_bottom"] + v["image_height"]
        corners = np.array([[-w, t], [w, t], [w, b], [-w, b]])
        pixels = self.camera.project([(x, y, 0) for x, y in corners])[0]
        return {"tarp": fit_plane(pixels, corners, self.camera.lens)[0]}

    def dart(self, x, y, speed=20.0, t0=0.0, start=None):
        start = start or (0.0, 1.0, self.venue["shooter_to_tarp"])
        return Dart(start, (x, y), speed, t0)

    def lying(self, x, z):
        return Lying(x, z)

    def person(self, t0, t1):
        return Person(t0, t1)

    def frame(self, t, things, light=0, exposure=0.0006):
        img = self.base.copy()
        for thing in things:
            grey = PERSON_GREY if isinstance(thing, Person) else DART_GREY
            pts = [p for p in (thing.outline(t + e) for e in (0, exposure / 2, exposure)) if p is not None]
            if not pts:
                continue
            uv, z = self.camera.project(np.concatenate(pts))
            if (z > 0.1).all():
                cv2.fillConvexPoly(img, cv2.convexHull((uv * 16).astype(np.int32)), grey, cv2.LINE_AA, 4)
        img = cv2.add(img, self.noise[self.rng.integers(5)], dtype=cv2.CV_8U)
        if light:
            img = cv2.add(img, np.full_like(img, abs(light))) if light > 0 else cv2.subtract(img, np.full_like(img, -light))
        return img


def frames(room, things, start, end, fps=120, light_at=None):
    """Yields (grey image, time) in order. light_at = (time, change in brightness from then on)."""
    for i in range(int((end - start) * fps)):
        t = start + i / fps
        light = light_at[1] if light_at and t >= light_at[0] else 0
        yield room.frame(t, things, light), t


def random_darts(room, rng, start, end):
    """Darts at random places inside the picture, 0.4 to 1.5 s apart, for the synthetic demo."""
    v, t, darts = room.venue, start, []
    while t < end:
        x = rng.uniform(-v["image_width"] / 2 + 0.1, v["image_width"] / 2 - 0.1)
        y = rng.uniform(v["image_bottom"] + 0.1, v["image_bottom"] + v["image_height"] - 0.1)
        darts.append(room.dart(x, y, speed=rng.uniform(14, 26), t0=t))
        t += rng.uniform(0.4, 1.5)
    return darts

