import json

import pytest

from penpen.scores import Store


@pytest.fixture
def store(tmp_path):
    return Store(tmp_path / "scores.json")


def test_add_and_best(store):
    store.add_player("Mia")
    assert store.record("Mia", "story", "little", {"score": 500, "fish": 7}) == ["score", "fish"]
    assert store.record("Mia", "story", "little", {"score": 400, "fish": 9}) == ["fish"]
    bests = store.document()["players"]["Mia"]["bests"]["story"]["little"]
    assert bests == {"score": 500, "fish": 9}


def test_new_player_starts_on_little(store):
    assert store.add_player("  Sam ")["players"]["Sam"]["difficulty"] == "little"


def test_set_difficulty(store):
    store.add_player("Sam")
    assert store.set_difficulty("Sam", "big")["players"]["Sam"]["difficulty"] == "big"
    with pytest.raises(ValueError):
        store.set_difficulty("Sam", "impossible")


def test_guest_not_saved(store):
    assert store.record("Guest", "story", "big", {"score": 900}) == []
    assert "Guest" not in store.document()["players"]


def test_accuracy_needs_ten_darts(store):
    store.add_player("Mia")
    assert store.record("Mia", "practice", "big", {"score": 100, "accuracy": 1.0, "darts": 4}) == ["score"]
    assert "accuracy" in store.record("Mia", "practice", "big", {"score": 50, "accuracy": 0.8, "darts": 12})


@pytest.mark.parametrize("name", ["", "   ", "x" * 21])
def test_bad_name(store, name):
    with pytest.raises(ValueError):
        store.add_player(name)


def test_atomic_file(store, tmp_path):
    store.add_player("Mia")
    store.record("Mia", "story", "big", {"score": 1})
    json.loads((tmp_path / "scores.json").read_text())
    assert not (tmp_path / "scores.tmp").exists()
