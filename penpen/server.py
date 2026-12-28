"""Serves the game, and pushes the darts' hits to it over a WebSocket."""
import asyncio
import json
import threading
import time
import webbrowser

import cv2
import numpy as np
from aiohttp import WSCloseCode, web

from . import calibrate, capture, config
from .config import ROOT
from .scores import Store
from .tracking import DartTracker, hit_message


class Hub:
    def __init__(self, source):
        self.source, self.clients, self.loop = source, set(), None
        self.count = 0
        self.lock = threading.Lock()
        self.camera = None  # True/False once a camera is in use: whether it is sending frames

    def next_id(self):
        with self.lock:
            self.count += 1
            return self.count

    def send(self, message):
        """Callable from any thread."""
        if self.loop:
            asyncio.run_coroutine_threadsafe(self._broadcast(json.dumps(message)), self.loop)

    async def _broadcast(self, text):
        for ws in list(self.clients):
            try:
                await ws.send_str(text)
            except ConnectionError:
                self.clients.discard(ws)

    def camera_status(self, online):
        self.camera = online
        self.send({"type": "camera", "online": online})

    def hello(self):
        return {"type": "hello", "source": self.source, **({} if self.camera is None else {"camera": self.camera})}

    async def connect(self, request):
        ws = web.WebSocketResponse(heartbeat=10)
        await ws.prepare(request)
        self.clients.add(ws)
        try:
            await ws.send_json(self.hello())
            async for _ in ws:
                pass  # the game doesn't say anything back
        finally:
            self.clients.discard(ws)
        return ws


def tell(hub, hits, now):
    for hit in hits:
        message = hit_message(hit, now, hub.next_id())
        print(f"#{message['id']}: x {hit.x:+.3f} m, height {hit.y:.3f} m")
        hub.send(message)


def needed_calibration():
    cal = config.load_calibration()
    if "tarp" not in cal:
        raise SystemExit("The tarp camera isn't calibrated yet. Run `python -m penpen lens`, then `python -m penpen calibrate`.")
    return cal["tarp"]


class Tracking:
    """The tarp camera looking for darts."""

    def __init__(self, cfg, hub):
        self.cfg, self.hub, self.thread = cfg, hub, None

    def start(self):
        tracker = DartTracker(needed_calibration(), config.venue_m(self.cfg), self.cfg["tracking"])
        self.thread = capture.CameraThread("tarp", self.cfg["cameras"]["tarp"], lambda _, gray, t: tell(self.hub, tracker.process(gray, t), t),
                                           on_status=self.hub.camera_status)
        self.hub.camera = True
        self.thread.start()

    def stop(self):
        if self.thread:
            self.thread.stop.set()
            self.thread.join(3)


def run_replay(cfg, hub, name):
    """Plays a recorded clip through the tracker at its original pace."""
    tracker = DartTracker(needed_calibration(), config.venue_m(cfg), cfg["tracking"])

    def work():
        time.sleep(3)
        origin = None
        for _, gray, t in capture.replay_frames(name):
            origin = origin or time.perf_counter() - t
            time.sleep(max(0, origin + t - time.perf_counter()))
            tell(hub, tracker.process(gray, t), t)
        print("End of clip.")

    threading.Thread(target=work, daemon=True).start()


def run_synthetic(cfg, hub):
    """Demo without hardware: simulated darts every 0.4-1.5 s, through the real tracker, in real time."""
    from .synthetic import SyntheticRoom, frames, random_darts
    venue = config.venue_m(cfg)
    room = SyntheticRoom(venue, seed=int(time.time()))
    rng = np.random.default_rng(int(time.time()))

    def work():
        start = time.perf_counter()
        tracker = DartTracker(room.calibration()["tarp"], venue, cfg["tracking"])
        t0 = 0.0
        while True:
            darts = random_darts(room, rng, t0 + 1.0, t0 + 10.0)
            for gray, t in frames(room, darts, t0, t0 + 11.0):
                time.sleep(max(0, start + t - time.perf_counter()))
                tell(hub, tracker.process(gray, t), t)
            t0 += 11.0

    threading.Thread(target=work, daemon=True).start()


@web.middleware
async def guard(request, handler):
    try:
        # Other web pages must not reach this by pointing their own name at this computer.
        if request.host.rsplit(":", 1)[0] not in ("localhost", "127.0.0.1"):
            raise web.HTTPForbidden
        # A JSON content type is what stops other web pages from writing here.
        if request.method == "POST" and request.content_type != "application/json":
            raise web.HTTPUnsupportedMediaType
        response = await handler(request)
        if request.method == "GET" and not request.path.startswith("/api/"):
            response.headers.setdefault("Cache-Control", "no-cache")
        return response
    except (ValueError, KeyError, TypeError) as e:
        return web.json_response({"error": str(e)}, status=400)


def make_app(cfg, hub, store):
    app = web.Application(middlewares=[guard])

    async def start(_):
        hub.loop = asyncio.get_running_loop()

    async def stop(_):
        for ws in list(hub.clients):
            await ws.close(code=WSCloseCode.GOING_AWAY)

    async def venue(_):
        v = config.venue_m(cfg)
        return web.json_response({"imageWidth": v["image_width"], "imageHeight": v["image_height"], "imageBottom": v["image_bottom"],
                                  "displayLag": cfg.get("display_lag_ms", 60) / 1000, "screen": calibrate.screen(cfg), "source": hub.source})

    async def screen(request):
        d = await request.json()
        calibrate.save_screen(cfg, d.get("quad"), d.get("size"))
        hub.send({"type": "screen", "screen": calibrate.screen(cfg)})
        return web.json_response({"ok": True})

    async def scores(_):
        return web.json_response(store.document())

    async def player(request):
        return web.json_response(store.add_player((await request.json())["name"]))

    async def difficulty(request):
        d = await request.json()
        return web.json_response(store.set_difficulty(d["name"], d["difficulty"]))

    async def result(request):
        d = await request.json()
        return web.json_response({"bests": store.record(d["name"], d["mode"], d["difficulty"], d["result"])})

    def png(draw):
        async def handler(_):
            return web.Response(body=cv2.imencode(".png", draw())[1].tobytes(), content_type="image/png")
        return handler

    async def index(_):
        return web.FileResponse(ROOT / "game" / "index.html")

    app.on_startup.append(start)
    app.on_shutdown.append(stop)
    app.add_routes([web.get("/", index), web.get("/ws", hub.connect), web.get("/api/venue", venue), web.post("/api/screen", screen),
                    web.get("/api/scores", scores), web.post("/api/scores/player", player),
                    web.post("/api/scores/difficulty", difficulty), web.post("/api/scores/result", result),
                    web.get("/api/pattern.png", png(calibrate.pattern_image)), web.get("/api/board.png", png(calibrate.board_image)),
                    web.static("/", ROOT / "game")])
    return app


def serve(cfg, source, clip=None, open_browser=True):
    hub = Hub(source)
    app = make_app(cfg, hub, Store())
    if source == "cameras":
        try:
            Tracking(cfg, hub).start()
        except SystemExit as e:
            print(f"*** {e}\n*** Playing with the mouse instead.")
            hub.source = "mouse"
    elif source == "synthetic":
        run_synthetic(cfg, hub)
    elif source == "replay":
        run_replay(cfg, hub, clip)
    url = f"http://localhost:{cfg['port']}"
    print(f"Penpen Defense is running at {url}  (Ctrl+C to quit)")
    if open_browser:
        threading.Timer(1, webbrowser.open, [url]).start()
    web.run_app(app, host="127.0.0.1", port=cfg["port"], print=None)
