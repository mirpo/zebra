"""Pick the terms whose answer would move the ranking the most."""

from collections.abc import Mapping


def most_even(carriers: Mapping[str, int], names: Mapping[str, str], diseases: int, slots: int) -> list[str]:
    """Return up to slots of the named terms, the ones closest to half the diseases carrying them first.

    Ties go to the term more diseases carry, then to the name. A term every disease carries splits nothing.
    """
    splitting = [term for term in names if carriers.get(term, 0) < diseases]
    splitting.sort(key=lambda t: (abs(2 * carriers.get(t, 0) - diseases), -carriers.get(t, 0), names[t]))
    return splitting[: max(slots, 0)]
