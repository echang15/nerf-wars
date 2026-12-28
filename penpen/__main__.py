import argparse

from . import config


def main():
    ap = argparse.ArgumentParser(prog="python -m penpen", description="Penpen Defense")
    ap.add_argument("--no-browser", action="store_true", help="don't open the game automatically")
    sub = ap.add_subparsers(dest="cmd")
    sub.add_parser("mouse", help="play with the mouse, no camera (default)")
    sub.add_parser("play", help="play with the tarp camera")
    sub.add_parser("synthetic", help="demo: simulated darts through the real tracker")
    p = sub.add_parser("replay", help="run a recorded clip through the tracker and game")
    p.add_argument("name")
    sub.add_parser("cameras", help="list connected cameras")
    sub.add_parser("ircheck", help="check that darts look dark and the projector is invisible to the IR camera")
    r = sub.add_parser("record", help="record the tarp camera to data/clips/<name>")
    r.add_argument("name")
    r.add_argument("--seconds", type=float, default=20)
    sub.add_parser("lens", help="measure the tarp camera's lens; do this once, before mounting it")
    c = sub.add_parser("calibrate", help="calibrate the tarp camera")
    c.add_argument("--click", action="store_true", help="click the taped picture corners instead of using the pattern")
    a = ap.parse_args()
    cfg = config.load()

    if a.cmd == "cameras":
        from .capture import list_cameras
        list_cameras()
    elif a.cmd == "ircheck":
        from .ircheck import run
        run(cfg)
    elif a.cmd == "record":
        from .capture import record
        record(cfg, a.name, a.seconds)
    elif a.cmd == "lens":
        from .calibrate import calibrate_lens
        calibrate_lens(cfg)
    elif a.cmd == "calibrate":
        from . import calibrate
        calibrate.calibrate_by_clicking(cfg) if a.click else calibrate.calibrate_tarp_auto(cfg)
    else:
        from .server import serve
        source = {None: "mouse", "play": "cameras"}.get(a.cmd, a.cmd)
        serve(cfg, source, getattr(a, "name", None), not a.no_browser)


if __name__ == "__main__":
    main()
