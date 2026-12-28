import argparse

from . import config


def main():
    ap = argparse.ArgumentParser(prog="python -m penpen", description="Penpen Defense")
    sub = ap.add_subparsers(dest="cmd")
    sub.add_parser("cameras", help="list connected cameras")
    sub.add_parser("ircheck", help="check that darts look dark and the projector is invisible to the IR camera")
    r = sub.add_parser("record", help="record the tarp camera to data/clips/<name>")
    r.add_argument("name")
    r.add_argument("--seconds", type=float, default=20)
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
    else:
        ap.print_help()


if __name__ == "__main__":
    main()
