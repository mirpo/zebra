"""Shortest walks over IS_A from a patient's finding to one of a disease's features."""

from collections import deque
from collections.abc import Iterable, Mapping
from typing import Literal

Edge = Literal["up", "down"]


def shortest_down(start: str, children: Mapping[str, list[str]], features: set[str]) -> list[str] | None:
    """Return the shortest walk from start down to a feature, both ends included, or None."""
    walks, seen = deque([[start]]), {start}
    while walks:
        walk = walks.popleft()
        if walk[-1] in features:
            return walk
        for child in sorted(children.get(walk[-1], [])):
            if child not in seen:
                seen.add(child)
                walks.append([*walk, child])
    return None


def find_ways(
    present: Iterable[str], children: Mapping[str, list[str]], parents: Mapping[str, list[str]], features: set[str]
) -> dict[str, list[tuple[str, Edge]]]:
    """Return the terms after each finding on its way to a feature; findings with no way are left out.

    A finding walks down to a feature, or else, as the ranking's parent credit, steps up to a parent first.
    """
    ways: dict[str, list[tuple[str, Edge]]] = {}
    for finding in present:
        if walk := shortest_down(finding, children, features):
            ways[finding] = [(t, "down") for t in walk[1:]]
        elif ups := [w for p in sorted(parents.get(finding, [])) if (w := shortest_down(p, children, features))]:
            walk = min(ups, key=len)
            ways[finding] = [(walk[0], "up"), *((t, "down") for t in walk[1:])]
    return ways
