"""Graph facts about each candidate disease, for the reranker to judge."""

from collections.abc import Iterable
from dataclasses import dataclass

from zebra.ranking import UNKNOWN_FREQUENCY, frequency
from zebra.store import Graph

HALLMARKS = 3
NAME = "MATCH (d:Disease {id: $id}) RETURN d.name AS name"
EXPLAINED = (
    "MATCH (:Disease {id: $id})-[e:HAS_PHENOTYPE]->(p:Term)-[:IS_A*0..]->(t:Term) "
    "WHERE t.id IN $terms AND ($paper IS NULL OR e.references <> [$paper]) "
    "RETURN DISTINCT p.id AS feature, t.name AS term"
)
VIA = (
    "MATCH (:Disease {id: $id})-[e:HAS_PHENOTYPE]->(:Term)-[:IS_A*0..]->(a:Term)<-[:IS_A]-(t:Term) "
    "WHERE t.id IN $terms AND ($paper IS NULL OR e.references <> [$paper]) "
    "RETURN DISTINCT t.name AS term, a.name AS parent"
)
FEATURES = (
    "MATCH (:Disease {id: $id})-[e:HAS_PHENOTYPE]->(p:Term) WHERE $paper IS NULL OR e.references <> [$paper] "
    "RETURN p.id AS id, p.name AS name, e.frequencies AS f"
)
GENES = (
    "MATCH (:Disease {id: $id})-[:CAUSED_BY]->(g:Gene) WHERE g.symbol IS NOT NULL RETURN DISTINCT g.symbol AS symbol"
)


@dataclass(frozen=True)
class Match:
    """A patient finding a disease explains; via names the finding's parent the disease carries instead."""

    name: str
    via: str | None = None


@dataclass(frozen=True)
class Candidate:
    """A ranked disease and the graph evidence for it."""

    id: str
    name: str
    matched: tuple[Match, ...] = ()
    hallmarks: tuple[str, ...] = ()
    genes: tuple[str, ...] = ()
    against: tuple[str, ...] = ()


def describe(  # noqa: PLR0913 - present, off and absent are three views of one patient state
    db: Graph,
    disease_ids: Iterable[str],
    present: Iterable[str],
    leave_out: str | None = None,
    *,
    off: Iterable[str] = (),
    absent: Iterable[str] = (),
) -> list[Candidate]:
    """Describe each disease: the patient terms it explains, directly or via a parent, its top other features, genes.

    Features the switched-off findings explain are left out too: the note reports them, so they are no hallmark.
    against names the absent findings the disease lists, and their features leave the hallmarks.
    """
    terms, hidden, missing = list(present), list(off), list(absent)
    return [_describe(db, disease, terms, leave_out, off=hidden, absent=missing) for disease in disease_ids]


def _describe(  # noqa: PLR0913 - as describe
    db: Graph, disease: str, terms: list[str], paper: str | None, *, off: list[str], absent: list[str]
) -> Candidate:
    explained = list(db.execute(EXPLAINED, {"id": disease, "terms": terms, "paper": paper}))
    covered = {row["feature"] for row in explained}
    if off:
        covered |= {row["feature"] for row in db.execute(EXPLAINED, {"id": disease, "terms": off, "paper": paper})}
    lacking = list(db.execute(EXPLAINED, {"id": disease, "terms": absent, "paper": paper})) if absent else []
    covered |= {row["feature"] for row in lacking}
    direct = {row["term"] for row in explained}
    via: dict[str, str] = {}
    for row in db.execute(VIA, {"id": disease, "terms": terms, "paper": paper}):
        if row["term"] not in direct:
            via[row["term"]] = min(via.get(row["term"], row["parent"]), row["parent"])
    features = [r for r in db.execute(FEATURES, {"id": disease, "paper": paper}) if r["id"] not in covered]
    features.sort(key=lambda r: (-_frequency(r["f"]), r["name"]))
    return Candidate(
        id=disease,
        name=next(iter(db.execute(NAME, {"id": disease})))["name"],
        matched=tuple(Match(t, via.get(t)) for t in sorted(direct | via.keys())),
        hallmarks=tuple(r["name"] for r in features[:HALLMARKS]),
        genes=tuple(sorted(row["symbol"] for row in db.execute(GENES, {"id": disease}))),
        against=tuple(sorted({row["term"] for row in lacking})),
    )


def _frequency(values: list[str]) -> float:
    """Return the highest frequency a disease reports for a feature, or UNKNOWN_FREQUENCY."""
    return max((f for f in map(frequency, values) if f is not None), default=UNKNOWN_FREQUENCY)
