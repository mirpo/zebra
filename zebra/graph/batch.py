"""Batched writes shared by the loaders: nodes keyed by one property, and edges between them."""

from collections.abc import Iterable, Mapping
from itertools import batched

from relate.connection import Connection

BATCH = 5000


def nodes(db: Connection, label: str, key: str, rows: Iterable[Mapping[str, object]]) -> None:
    """Create one node per row, with the row as its properties, and make key unique for the label."""
    db.execute(f"CREATE CONSTRAINT {label.lower()}_{key} IF NOT EXISTS FOR (n:{label}) REQUIRE n.{key} IS UNIQUE")
    write(db, f"UNWIND $rows AS r CREATE (n:{label}) SET n = r", rows)


def edges(db: Connection, edge: str, start: str, end: str, rows: Iterable[Mapping[str, object]]) -> None:
    """Create a start-[edge]->end edge per row of {"start", "end", optional "props"}.

    start and end name a node as "Label.key". A row whose start or end node is missing creates nothing.
    """
    (start_label, start_key), (end_label, end_key) = start.split("."), end.split(".")
    write(
        db,
        f"UNWIND $rows AS r MATCH (a:{start_label} {{{start_key}: r.start}}), (b:{end_label} {{{end_key}: r.end}}) "
        f"CREATE (a)-[e:{edge}]->(b) SET e += coalesce(r.props, {{}})",
        rows,
    )


def write(db: Connection, query: str, rows: Iterable[Mapping[str, object]]) -> None:
    """Run an UNWIND $rows query once per batch of rows."""
    for batch in batched(rows, BATCH):
        db.execute(query, {"rows": list(batch)})
