"""Parse hp.obo into terms."""

from collections.abc import Iterator
from pathlib import Path

from zebra.domain import Term


def read_terms(path: Path) -> Iterator[Term]:
    """Yield every [Term] stanza. The header and Typedef stanzas are skipped."""
    for stanza in path.read_text(encoding="utf-8").split("\n\n"):
        lines = stanza.strip().splitlines()
        if lines and lines[0] == "[Term]":
            yield _term(lines[1:])


def _term(lines: list[str]) -> Term:
    tags: dict[str, list[str]] = {}
    for line in lines:
        key, _, value = line.partition(": ")
        tags.setdefault(key, []).append(value)
    return Term(
        id=tags["id"][0],
        name=tags["name"][0],
        synonyms=tuple(value.split('"')[1] for value in tags.get("synonym", [])),
        parents=tuple(_id(value) for value in tags.get("is_a", [])),
        alt_ids=tuple(_id(value) for value in tags.get("alt_id", [])),
        obsolete=tags.get("is_obsolete") == ["true"],
        replaced_by=tuple(_id(value) for value in tags.get("replaced_by", [])),
    )


def _id(value: str) -> str:
    """Drop what OBO allows after an id: a {qualifier} and a "! comment"."""
    return value.split(maxsplit=1)[0]
