"""The first check on real hardware: do black darts look dark to the IR camera, and is the projector's picture invisible to it?

Hold a dart against the tarp, then play a moving video on the projector, and read the verdicts.
"""
import cv2
import numpy as np

DART_OK = 45     # the tracker's default threshold: a dart must be at least this much darker than the tarp
FLICKER_OK = 4   # grey levels of change between frames that the projector's moving picture may cause


def _darkest_blob(gray, box):
    if box:
        x0, y0, x1, y1 = box
        gray = gray[y0:y1, x0:x1]
    median = float(np.median(gray))
    mask = (gray < median - 20).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    best = None
    for i in range(1, count):
        if stats[i, cv2.CC_STAT_AREA] >= 8:
            contrast = median - float(gray[labels == i].mean())
            best = contrast if best is None else max(best, contrast)
    return best


def measure(gray_frames, dart_box=None):
    """dart_contrast: how much darker than the tarp the darkest blob is (None if there is none).
    picture_flicker: mean change between consecutive frames, in grey levels. dart_box: (x0, y0, x1, y1) to look in."""
    found = [c for c in (_darkest_blob(g, dart_box) for g in gray_frames) if c is not None]
    diffs = [float(cv2.absdiff(a, b).mean()) for a, b in zip(gray_frames, gray_frames[1:])]
    return {"dart_contrast": max(found) if found else None, "picture_flicker": float(np.mean(diffs)) if diffs else 0.0}


def verdicts(m):
    dart = "no dart seen: hold one against the tarp" if m["dart_contrast"] is None else (
        "darts OK" if m["dart_contrast"] >= DART_OK else "darts too pale in IR")
    picture = "projector invisible to the camera" if m["picture_flicker"] <= FLICKER_OK else "projector shows in IR"
    return dart, picture


def run(cfg):
    from .capture import open_camera, to_gray
    cap, recent = open_camera(cfg["cameras"]["tarp"]), []
    print("Hold a black dart against the tarp, then play a moving video on the projector. Press q to finish.")
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                continue
            gray = to_gray(frame)
            recent = (recent + [gray])[-30:]
            m = measure(recent)
            dart, picture = verdicts(m)
            view = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)
            c = "--" if m["dart_contrast"] is None else f"{m['dart_contrast']:.0f}"
            for i, text in enumerate([f"dart contrast {c} (need {DART_OK}): {dart}",
                                      f"picture flicker {m['picture_flicker']:.1f} (max {FLICKER_OK}): {picture}"]):
                cv2.putText(view, text, (20, 40 + 36 * i), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 255), 2)
            cv2.imshow("Penpen IR check", view)
            if cv2.waitKey(1) & 0xFF == ord("q"):
                break
    finally:
        cap.release()
        cv2.destroyAllWindows()
    print("\n".join(verdicts(measure(recent))))
