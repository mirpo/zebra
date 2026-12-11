"""Benchmark cases: phenotypes, diagnosis, genes and variants."""

from collections.abc import Iterable

from relate.connection import Connection

from zebra.domain import Case, Term
from zebra.graph.batch import edges, nodes


def load_cases(db: Connection, cases: Iterable[Case], terms: Iterable[Term]) -> None:
    """Load Case nodes with their phenotypes, diagnosis, genes and variants.

    Cases cite alt and obsolete term ids, so each id is mapped to its current term first. Ids with no
    current term are dropped.
    """
    current = _current_term_ids(list(terms))
    cases = list(cases)
    rows = ({"id": c.id, "paper": c.paper, "disease_ids": list(c.disease_ids), "genes": list(c.genes)} for c in cases)
    nodes(db, "Case", "id", rows)
    for edge, field in (("OBSERVED", "present"), ("EXCLUDED", "excluded")):
        pairs = dict.fromkeys((c.id, current[i]) for c in cases for i in getattr(c, field) if i in current)
        edges(db, edge, "Case.id", "Term.id", ({"start": c, "end": t} for c, t in pairs))
    diagnoses = ({"start": c.id, "end": d} for c in cases for d in c.disease_ids)
    edges(db, "DIAGNOSED_WITH", "Case.id", "Disease.id", diagnoses)
    edges(db, "HAS_GENE", "Case.id", "Gene.symbol", ({"start": c.id, "end": g} for c in cases for g in c.genes))
    nodes(db, "Variant", "id", {v.id: v.model_dump(mode="json") for c in cases for v in c.variants}.values())
    variant_pairs = dict.fromkeys((c.id, v.id) for c in cases for v in c.variants)
    edges(db, "HAS_VARIANT", "Case.id", "Variant.id", ({"start": c, "end": v} for c, v in variant_pairs))


def _current_term_ids(terms: list[Term]) -> dict[str, str]:
    """Map every live id and alt id to its live term, and each obsolete id to the live term its replacements reach.

    A replacement can itself be obsolete, so the chain is followed. A chain that loops or ends nowhere is dropped.
    """
    live = {i: t.id for t in terms if not t.obsolete for i in (t.id, *t.alt_ids)}
    replaced = {t.id: t.replaced_by[0] for t in terms if t.obsolete and t.replaced_by}
    current = dict(live)
    for old, first in replaced.items():
        seen, step = {old}, first
        while step in replaced and step not in seen:
            seen.add(step)
            step = replaced[step]
        if step in live:
            current[old] = live[step]
    return current
