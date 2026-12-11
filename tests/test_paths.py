"""Walks from a patient's finding to a disease's features over IS_A, without a store."""

from zebra.paths import find_ways, shortest_down

CHILDREN = {"root": ["a", "b"], "a": ["a1"], "a1": ["a2"], "b": ["b1"], "x": ["y"], "y": ["x"]}


def test_a_finding_that_is_a_feature_has_an_empty_way() -> None:
    assert find_ways(["f"], {}, {}, {"f"}) == {"f": []}


def test_two_steps_down() -> None:
    assert find_ways(["a"], CHILDREN, {}, {"a2"}) == {"a": [("a1", "down"), ("a2", "down")]}


def test_the_shorter_of_two_routes_wins() -> None:
    assert shortest_down("root", CHILDREN, {"a2", "b1"}) == ["root", "b", "b1"]


def test_a_tie_goes_to_the_first_child_in_sorted_order() -> None:
    assert shortest_down("root", {"root": ["b", "a"]}, {"a", "b"}) == ["root", "a"]


def test_a_finding_reaching_only_through_its_parent_steps_up_first() -> None:
    ways = find_ways(["a2"], CHILDREN, {"a2": ["a1"]}, {"a1"})
    assert ways == {"a2": [("a1", "up")]}
    assert find_ways(["b1"], CHILDREN, {"b1": ["b"], "x": []}, {"a1"}) == {}
    assert find_ways(["c"], CHILDREN, {"c": ["z", "root"]}, {"b1"}) == {
        "c": [("root", "up"), ("b", "down"), ("b1", "down")]
    }


def test_the_parent_nearest_a_feature_wins() -> None:
    assert find_ways(["c"], CHILDREN, {"c": ["a", "b1"]}, {"a2", "b1"}) == {"c": [("b1", "up")]}


def test_a_finding_nothing_reaches_is_left_out() -> None:
    assert find_ways(["lone"], CHILDREN, {"lone": []}, {"a1"}) == {}


def test_a_cycle_does_not_loop() -> None:
    assert shortest_down("x", CHILDREN, {"nowhere"}) is None
