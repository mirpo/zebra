"""Diseases and their phenotype edges."""

from collections import defaultdict
from collections.abc import Iterable

from relate.connection import Connection

from zebra.domain import Annotation
from zebra.graph.batch import edges, nodes


def load_annotations(db: Connection, annotations: Iterable[Annotation]) -> None:
    """Load Disease nodes and one HAS_PHENOTYPE or LACKS_PHENOTYPE edge per disease and term.

    Sources repeat a pair (one row per paper), so the edge keeps every frequency and every distinct reference.
    References let the benchmark leave out evidence from the paper a case came from.
    """
    names: dict[str, str] = {}
    edges_by_type: dict[str, dict[tuple[str, str], dict[str, list[str]]]] = defaultdict(dict)
    for a in annotations:
        names[a.disease_id] = a.disease_name
        edge = "LACKS_PHENOTYPE" if a.negated else "HAS_PHENOTYPE"
        props = edges_by_type[edge].setdefault((a.disease_id, a.term_id), {"frequencies": [], "references": []})
        props["frequencies"].append(a.frequency)
        props["references"] = list(dict.fromkeys([*props["references"], *a.references]))
    nodes(db, "Disease", "id", ({"id": disease, "name": name} for disease, name in names.items()))
    for edge, pairs in edges_by_type.items():
        rows = ({"start": d, "end": t, "props": props} for (d, t), props in pairs.items())
        edges(db, edge, "Disease.id", "Term.id", rows)
