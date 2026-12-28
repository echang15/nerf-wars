import asyncio
import time
import threading

from aiohttp.test_utils import TestClient, TestServer

from penpen import capture, config, server
from penpen.scores import Store
from penpen.tracking import Hit, hit_message
from tests.fake_camera import FakeCapture


def with_client(tmp_path, monkeypatch, test):
    monkeypatch.setattr(config, "CALIBRATION", tmp_path / "calibration.json")
    cfg = config.load()
    hub = server.Hub("mouse")
    app = server.make_app(cfg, hub, Store(tmp_path / "scores.json"))

    async def go():
        async with TestClient(TestServer(app)) as client:
            await test(client, hub)

    asyncio.run(go())


def test_venue(tmp_path, monkeypatch):
    async def test(client, hub):
        v = await (await client.get("/api/venue")).json()
        assert v["displayLag"] == 0.06 and v["source"] == "mouse" and v["screen"] is None
        assert {"imageWidth", "imageHeight", "imageBottom"} <= set(v)
    with_client(tmp_path, monkeypatch, test)


def test_screen_saved_and_broadcast(tmp_path, monkeypatch):
    async def test(client, hub):
        ws = await client.ws_connect("/ws")
        assert (await ws.receive_json())["type"] == "hello"
        quad = [[0, 0], [1, 0], [1, 1], [0, 1]]
        r = await client.post("/api/screen", json={"quad": quad, "size": [1920, 1080]})
        assert (await r.json()) == {"ok": True}
        m = await ws.receive_json()
        assert m == {"type": "screen", "screen": {"quad": quad, "size": [1920, 1080]}}
        assert (await (await client.get("/api/venue")).json())["screen"]["quad"] == quad
    with_client(tmp_path, monkeypatch, test)


def test_hit_reaches_websocket(tmp_path, monkeypatch):
    async def test(client, hub):
        ws = await client.ws_connect("/ws")
        await ws.receive_json()
        hub.send(hit_message(Hit(1.0, 0.5, 1.2), 1.02, 1))
        assert await ws.receive_json() == {"type": "hit", "id": 1, "x": 0.5, "y": 1.2, "age": 0.02}
    with_client(tmp_path, monkeypatch, test)


def test_scores_routes(tmp_path, monkeypatch):
    async def test(client, hub):
        doc = await (await client.post("/api/scores/player", json={"name": "Mia"})).json()
        assert "Mia" in doc["players"]
        doc = await (await client.post("/api/scores/difficulty", json={"name": "Mia", "difficulty": "big"})).json()
        assert doc["players"]["Mia"]["difficulty"] == "big"
        r = await client.post("/api/scores/result", json={"name": "Mia", "mode": "story", "difficulty": "big", "result": {"score": 10}})
        assert await r.json() == {"bests": ["score"]}
        assert (await client.post("/api/scores/player", json={"name": ""})).status == 400
        assert "Mia" in (await (await client.get("/api/scores")).json())["players"]
    with_client(tmp_path, monkeypatch, test)


def test_camera_lost_keeps_serving(tmp_path, monkeypatch, capsys):
    fake = FakeCapture(fail_after=3)
    monkeypatch.setattr(capture, "open_camera", lambda spec: fake)
    seen = []
    status = []
    th = capture.CameraThread("tarp", config.load()["cameras"]["tarp"], lambda *a: seen.append(a), on_status=status.append)
    th.start()
    time.sleep(1.3)
    assert th.is_alive(), "it keeps trying to open the camera again"
    th.stop.set()
    th.join(2)
    assert len(seen) == 3 and status[:1] == [False]
    assert "stopped sending frames" in capsys.readouterr().out

    async def test(client, hub):
        assert (await client.get("/api/venue")).status == 200
    with_client(tmp_path, monkeypatch, test)


class SilentCapture:
    """What the Mac camera does when unplugged: every read waits, then fails."""
    def __init__(self):
        self.released = False

    def read(self):
        time.sleep(0.05)
        return False, None

    def release(self):
        self.released = True


def test_silent_camera_reported_within_a_second(monkeypatch, capsys):
    monkeypatch.setattr(capture, "open_camera", lambda spec: SilentCapture())
    status = []
    th = capture.CameraThread("tarp", config.load()["cameras"]["tarp"], lambda *a: None, on_status=status.append)
    th.start()
    time.sleep(1.4)
    th.stop.set()
    th.join(2)
    assert status[:1] == [False]
    assert "stopped sending frames" in capsys.readouterr().out


def test_a_tracker_error_is_logged_and_reading_goes_on(monkeypatch, capsys):
    monkeypatch.setattr(capture, "open_camera", lambda spec: FakeCapture())
    calls = []

    def boom(*a):
        calls.append(1)
        raise ValueError("bad frame")
    th = capture.CameraThread("tarp", config.load()["cameras"]["tarp"], boom)
    th.start()
    time.sleep(0.2)
    th.stop.set()
    th.join(2)
    assert len(calls) > 3
    assert "bad frame" in capsys.readouterr().out


def test_hub_hello_says_whether_the_camera_is_working():
    hub = server.Hub("cameras")
    hub.camera_status(False)
    assert hub.hello() == {"type": "hello", "source": "cameras", "camera": False}
