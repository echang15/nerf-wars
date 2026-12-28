"""Players and their best results, kept on this computer in data/scores.json."""
import json

from .config import ROOT, _write

DIFFICULTIES = ("little", "big", "grownup")
COUNTS = {"darts", "hits"}  # counted for accuracy, never bests themselves
GUEST = "Guest"


def _name(name):
    name = (name or "").strip()
    if not 1 <= len(name) <= 20:
        raise ValueError("A name needs 1 to 20 letters.")
    return name


class Store:
    def __init__(self, path=ROOT / "data" / "scores.json"):
        self.path = path
        self.doc = json.loads(path.read_text()) if path.exists() else {"players": {}}

    def document(self):
        return self.doc

    def _save(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        _write(self.path, self.doc)

    def add_player(self, name):
        name = _name(name)
        if name != GUEST and name not in self.doc["players"]:
            self.doc["players"][name] = {"difficulty": "little", "bests": {}}
            self._save()
        return self.doc

    def set_difficulty(self, name, difficulty):
        if difficulty not in DIFFICULTIES:
            raise ValueError(f"Difficulty must be one of {', '.join(DIFFICULTIES)}.")
        self.add_player(name)
        if name.strip() != GUEST:
            self.doc["players"][name.strip()]["difficulty"] = difficulty
            self._save()
        return self.doc

    def record(self, name, mode, difficulty, result):
        """Keeps the result's best fields. Returns the names of the fields that beat the player's best."""
        name = _name(name)
        if name == GUEST:
            return []
        if difficulty not in DIFFICULTIES or mode not in ("story", "practice"):
            raise ValueError("Unknown mode or difficulty.")
        self.add_player(name)
        bests = self.doc["players"][name]["bests"].setdefault(mode, {}).setdefault(difficulty, {})
        beaten = []
        for field, value in result.items():
            if field in COUNTS or not isinstance(value, (int, float)) or isinstance(value, bool):
                continue
            if field == "accuracy" and result.get("darts", 0) < 10:
                continue
            if field not in bests or value > bests[field]:
                bests[field] = value
                beaten.append(field)
        self._save()
        return beaten
