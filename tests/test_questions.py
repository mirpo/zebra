"""Which terms to ask about: the most even split of the top diseases first."""

from zebra.questions import most_even

NAMES = {"a": "A", "b": "B", "c": "C", "d": "D", "all": "All"}


def test_the_most_even_split_comes_first_then_more_carriers_then_the_name() -> None:
    carriers = {"a": 1, "b": 3, "c": 2, "d": 1, "all": 4}
    assert most_even(carriers, NAMES, diseases=4, slots=5) == ["c", "b", "a", "d"]


def test_only_the_open_slots_are_filled() -> None:
    assert most_even({"a": 1, "b": 2}, NAMES, diseases=4, slots=1) == ["b"]
    assert most_even({"a": 1}, NAMES, diseases=4, slots=0) == []
