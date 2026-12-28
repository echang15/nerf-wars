import asyncio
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
    th = capture.CameraThread("tarp", config.load()["cameras"]["tarp"], lambda *a: seen.append(a))
    th.start()
    th.join(2)
    assert not th.is_alive() and len(seen) == 3 and fake.released
    assert "Tarp camera lost; still serving the game" in capsys.readouterr().out

    async def test(client, hub):
        assert (await client.get("/api/venue")).status == 200
    with_client(tmp_path, monkeypatch, test)
