"""Camera capture, recording and replay."""
import json
import math
import select
import struct
import subprocess
import sys
import threading
import time

import cv2
import numpy as np

from .config import ROOT, cameras
from .tracking import FrameClock

CLIPS = ROOT / "data" / "clips"
MACCAM_SOURCE = ROOT / "penpen" / "maccam.m"
MACCAM = ROOT / "data" / "maccam"


def uvc_exposure(exposure):
    """The config's exposure in a UVC camera's 100 us units; 0 is automatic. Below zero it is DirectShow's 2^x seconds."""
    if exposure is None:
        return 0
    if exposure < 0:
        return max(1, round(2 ** exposure / 1e-4))
    return max(1, round(exposure))


def maccam():
    """The macOS capture helper, built from maccam.m the first time and whenever that changes."""
    if not MACCAM.exists() or MACCAM.stat().st_mtime < MACCAM_SOURCE.stat().st_mtime:
        MACCAM.parent.mkdir(exist_ok=True)
        frameworks = [a for f in ("Foundation", "AVFoundation", "CoreMedia", "CoreVideo", "IOKit") for a in ("-framework", f)]
        try:
            subprocess.run(["clang", "-O2", "-fobjc-arc", *frameworks, str(MACCAM_SOURCE), "-o", str(MACCAM)],
                           check=True, capture_output=True, text=True)
        except FileNotFoundError:
            raise SystemExit("Cameras on a Mac need Apple's command line tools. Run `xcode-select --install`, then try again.")
        except subprocess.CalledProcessError as e:
            raise SystemExit(f"Could not build the camera helper:\n{e.stderr}")
    return str(MACCAM)


class MacCamera:
    """Reads one camera through the maccam helper. Like cv2.VideoCapture: read() gives (ok, grey frame), then release()."""

    def __init__(self, command, timeout=2.0):
        self.timeout = timeout
        # Unbuffered, so select() on the pipe sees everything that hasn't been read yet.
        self.proc = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=0)
        self.first = self._frame(timeout=max(timeout, 10))  # opening can take a few seconds
        if self.first is None:
            self.release()
            why = self.proc.stderr.read().decode(errors="replace").strip()
            raise SystemExit(why or "The camera did not send a picture.")
        threading.Thread(target=self._warnings, daemon=True).start()

    def _warnings(self):
        for line in self.proc.stderr:
            print(f"\n*** {line.decode(errors='replace').strip()}")

    def _exactly(self, n, deadline):
        buf, got = bytearray(n), 0
        view, fd = memoryview(buf), self.proc.stdout.fileno()
        while got < n:
            if not select.select([fd], [], [], max(0, deadline - time.monotonic()))[0]:
                return None
            k = self.proc.stdout.readinto(view[got:])
            if not k:
                return None
            got += k
        return buf

    def _frame(self, timeout):
        deadline = time.monotonic() + timeout
        head = self._exactly(16, deadline)
        if head is None:
            return None
        w, h, _ = struct.unpack("<IId", head)
        body = self._exactly(w * h, deadline)
        return None if body is None else np.frombuffer(body, np.uint8).reshape(h, w)

    def read(self):
        frame, self.first = (self.first, None) if self.first is not None else (self._frame(self.timeout), None)
        return (frame is not None), frame

    def release(self):
        if self.proc.poll() is None:
            try:
                self.proc.stdin.close()  # the helper stops when its input closes
                self.proc.wait(2)
            except (OSError, subprocess.TimeoutExpired):
                self.proc.kill()
                self.proc.wait()


def open_mac_camera(spec, timeout=2.0):
    exposure = uvc_exposure(spec.get("exposure"))
    return MacCamera([maccam(), "stream", str(spec["index"]), str(spec.get("width", 0)), str(spec.get("height", 0)),
                      str(spec.get("fps", 0)), str(exposure)], timeout)


def open_camera(spec):
    if sys.platform == "darwin":
        return open_mac_camera(spec)
    api ={"win32": cv2.CAP_DSHOW, "linux": cv2.CAP_V4L2}.get(sys.platform, cv2.CAP_ANY)
    cap = cv2.VideoCapture(spec["index"], api)
    if not cap.isOpened():
        raise SystemExit(f"Camera {spec['index']} did not open. Run `python -m penpen cameras` to list them.")
    cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))  # needed for full frame rate over USB
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, spec["width"])
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, spec["height"])
    cap.set(cv2.CAP_PROP_FPS, spec["fps"])
    if spec.get("exposure") is not None:
        cap.set(cv2.CAP_PROP_AUTO_EXPOSURE, 0.25 if sys.platform == "win32" else 1)
        cap.set(cv2.CAP_PROP_EXPOSURE, spec["exposure"])
    return cap


def to_gray(frame):
    return frame if frame.ndim == 2 else cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)


def find_cameras(limit=8):
    """[(index, a picture from it)] for every camera that works."""
    if sys.platform == "darwin":
        return find_mac_cameras(limit)
    api ={"win32": cv2.CAP_DSHOW, "linux": cv2.CAP_V4L2}.get(sys.platform, cv2.CAP_ANY)
    found = []
    for i in range(limit):
        cap, picture = cv2.VideoCapture(i, api), None
        for _ in range(8 if cap.isOpened() else 0):  # the first few are often black
            ok, frame = cap.read()
            picture = frame if ok else picture
        cap.release()
        if picture is not None:
            found.append((i, picture))
    return found


def find_mac_cameras(limit=8):
    listed = subprocess.run([maccam(), "list"], capture_output=True, text=True, timeout=20).stdout.splitlines()
    found = []
    for cam in map(json.loads, listed[:limit]):
        try:
            cap = open_mac_camera({"index": cam["index"]})  # any size, automatic exposure
        except SystemExit:
            continue
        picture = None
        for _ in range(8):  # the first few are often black
            ok, frame = cap.read()
            picture = frame if ok else picture
        cap.release()
        if picture is not None:
            found.append((cam["index"], cv2.cvtColor(picture, cv2.COLOR_GRAY2BGR)))
    return found


def list_cameras():
    names = {}
    if sys.platform == "darwin":
        names = {c["index"]: f" ({c['name']})" for c in map(json.loads, subprocess.run(
            [maccam(), "list"], capture_output=True, text=True, timeout=20).stdout.splitlines())}
    found = find_cameras()
    for i, frame in found:
        print(f"camera {i}: {frame.shape[1]}x{frame.shape[0]}{names.get(i, '')}")
    if not found:
        print("No cameras found.")


class CameraThread(threading.Thread):
    """Reads one camera and hands each grayscale frame to `on_frame(name, gray, time)`.
    on_status(online) is told when the camera stops sending (within about a second) and when it is back."""

    QUIET = 1.0    # s without a frame before the camera counts as lost
    REOPEN = 3.0   # s between attempts to open a lost camera again

    def __init__(self, name, spec, on_frame, on_status=None):
        super().__init__(daemon=True, name=f"camera-{name}")
        self.camera, self.spec, self.on_frame, self.on_status = name, spec, on_frame, on_status or (lambda online: None)
        self.cap = open_camera(spec)
        self.stop = threading.Event()
        self.fps = 0.0

    def _read(self):
        try:
            return self.cap.read()
        except Exception as e:  # unplugged
            return False, e

    def _reopen(self):
        try:
            self.cap.release()
        except Exception:
            pass
        try:
            self.cap = open_camera(self.spec)
        except (Exception, SystemExit):
            self.cap = _Closed()

    def run(self):
        clock, warned, errors = FrameClock(self.spec["fps"]), False, 0
        since, n = time.perf_counter(), 0
        last_frame = last_try = time.perf_counter()
        online = True
        while not self.stop.is_set():
            ok, frame = self._read()
            now = time.perf_counter()
            if not ok:
                if online and now - last_frame > self.QUIET:
                    online = False
                    why = f" ({frame})" if isinstance(frame, Exception) else ""
                    print(f"\n*** The {self.camera} camera stopped sending frames{why}. Check its cable; still serving the game.")
                    self.on_status(False)
                if not online and now - last_try > self.REOPEN:
                    last_try = now
                    self._reopen()
                time.sleep(0.02)
                continue
            last_frame = now
            if not online:
                online = True
                print(f"\n*** The {self.camera} camera is back.")
                self.on_status(True)
            try:
                self.on_frame(self.camera, to_gray(frame), clock.stamp(now))
            except Exception as e:  # a bad frame must not stop the camera
                errors += 1
                if errors == 1 or errors % 600 == 0:
                    print(f"\n*** Error while tracking ({errors} so far): {e!r}")
            n += 1
            if now - since > 3:
                self.fps, since, n = n / (now - since), now, 0
                if self.fps < 0.85 * self.spec["fps"] and not warned:
                    warned = True
                    print(f"\n*** The {self.camera} camera is running at {self.fps:.0f} fps, not {self.spec['fps']}. "
                          "Fast darts may be missed. Use a USB 3 port and a shorter exposure.")
        try:
            self.cap.release()
        except Exception:
            pass


class _Closed:
    """Stands in for a camera that couldn't be opened again yet."""

    def read(self):
        time.sleep(0.05)
        return False, None

    def release(self):
        pass


def record(cfg, name, seconds):
    """Saves the tarp camera to data/clips/<name>/ for tuning and replay."""
    folder = CLIPS / name
    if folder.exists():
        raise SystemExit(f"{folder} already exists. Pick another name.")
    folder.mkdir(parents=True)
    writers, times = {}, {k: [] for k in cameras(cfg)}

    def save(cam, gray, t):
        if cam not in writers:
            size = gray.shape[1], gray.shape[0]
            writers[cam] = cv2.VideoWriter(str(folder / f"{cam}.avi"), cv2.VideoWriter_fourcc(*"MJPG"),
                                           cfg["cameras"][cam]["fps"], size, False)
        writers[cam].write(gray)
        times[cam].append(t)

    threads = [CameraThread(k, spec, save) for k, spec in cameras(cfg).items()]
    for th in threads:
        th.start()
    print(f"Recording {seconds} s. Fire your darts...")
    time.sleep(seconds)
    for th in threads:
        th.stop.set()
    for th in threads:
        th.join()
    for w in writers.values():
        w.release()
    (folder / "times.json").write_text(json.dumps(times))
    print(f"Saved {folder} ({', '.join(f'{k}: {len(v)} frames' for k, v in times.items())})")


def replay_frames(name):
    """Yields (camera, gray, time) from a recorded clip, both cameras merged in time order."""
    folder = CLIPS / name
    times = json.loads((folder / "times.json").read_text())
    caps = {k: cv2.VideoCapture(str(folder / f"{k}.avi")) for k in times if times[k]}
    for t, cam in sorted((t, cam) for cam, ts in times.items() for t in ts):
        ok, frame = caps[cam].read()
        if ok:
            yield cam, to_gray(frame), t
