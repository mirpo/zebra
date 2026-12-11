"""Read queries over the disease graph that the ranking, the API and the benchmark share."""

from collections import Counter

from zebra.store import Graph

CARRIED = (
    "MATCH (d:Disease)-[:HAS_PHENOTYPE]->(:Term)-[:IS_A*0..]->(t:Term) WHERE d.id IN $ids "
    "RETURN DISTINCT d.id AS disease, t.id AS term"
)
FEATURES = "MATCH (d:Disease)-[:HAS_PHENOTYPE]->(t:Term) WHERE d.id IN $ids RETURN DISTINCT t.id AS id, t.name AS name"
ABOVE_FEATURES = (
    "MATCH (:Disease {id: $id})-[:HAS_PHENOTYPE]->(:Term)-[:IS_A*0..]->(a:Term)-[:IS_A]->(b:Term) "
    "RETURN DISTINCT a.id AS child, b.id AS parent"
)
PARENTS = "MATCH (:Term {id: $id})-[:IS_A]->(p:Term) RETURN p.id AS id"
SELF_AND_ANCESTORS = "MATCH (s:Term)-[:IS_A*0..]->(a:Term) WHERE s.id IN $ids RETURN DISTINCT a.id AS id"


def count_diseases(db: Graph) -> int:
    """Return how many diseases the graph has."""
    return next(iter(db.execute("MATCH (d:Disease) RETURN count(d) AS n")))["n"]


def all_diseases(db: Graph) -> set[str]:
    """Return every disease id."""
    return {r["id"] for r in db.execute("MATCH (d:Disease) RETURN d.id AS id")}


def known_diseases(db: Graph, ids: list[str]) -> set[str]:
    """Return the given ids that the graph has."""
    return {r["id"] for r in db.execute("MATCH (d:Disease) WHERE d.id IN $ids RETURN d.id AS id", {"ids": ids})}


def parents(db: Graph, term: str) -> list[str]:
    """Return the term's direct parents."""
    return [r["id"] for r in db.execute(PARENTS, {"id": term})]


def children_above_features(db: Graph, disease_id: str) -> dict[str, list[str]]:
    """Return the children of each term on an IS_A edge at or above one of the disease's features."""
    children: dict[str, list[str]] = {}
    for r in db.execute(ABOVE_FEATURES, {"id": disease_id}):
        children.setdefault(r["parent"], []).append(r["child"])
    return children


def feature_names(db: Graph, disease_ids: list[str]) -> dict[str, str]:
    """Return the name of each term the diseases are annotated with."""
    return {r["id"]: r["name"] for r in db.execute(FEATURES, {"ids": disease_ids})}


def carriers(db: Graph, disease_ids: list[str]) -> Counter[str]:
    """Return how many of the diseases carry each term, directly or through a term below it."""
    return Counter(r["term"] for r in db.execute(CARRIED, {"ids": disease_ids}))


def self_and_ancestors(db: Graph, ids: list[str]) -> set[str]:
    """Return the terms and every term above them."""
    return {r["id"] for r in db.execute(SELF_AND_ANCESTORS, {"ids": ids})}
