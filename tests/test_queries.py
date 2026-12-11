"""Read queries over the disease graph."""

import pytest
from relate.connection import Connection

from zebra import queries
from zebra.domain import Annotation, Term
from zebra.graph.diseases import load_annotations
from zebra.graph.terms import load_terms

PARENTS = {"A": (), "B": ("A",), "C": ("B",), "D": ("A",)}
FEATURES = {"OMIM:000001": ["C"], "OMIM:000002": ["D"], "OMIM:000003": ["B", "C"]}


@pytest.fixture
def graph(db: Connection) -> Connection:
    """Load the terms named Term <id> and the diseases with their features."""
    load_terms(db, [Term(id=t, name=f"Term {t}", parents=p) for t, p in PARENTS.items()])
    rows = [
        Annotation(disease_id=d, disease_name=d, term_id=t, frequency="", negated=False)
        for d, ts in FEATURES.items()
        for t in ts
    ]
    load_annotations(db, rows)
    return db


def test_count_diseases(graph: Connection) -> None:
    assert queries.count_diseases(graph) == len(FEATURES)


def test_known_diseases_keeps_graph_ids_and_all_diseases_lists_every_id(graph: Connection) -> None:
    assert queries.known_diseases(graph, ["OMIM:000001", "OMIM:999999"]) == {"OMIM:000001"}
    assert queries.all_diseases(graph) == set(FEATURES)


def test_parents_gives_a_terms_direct_parents(graph: Connection) -> None:
    assert queries.parents(graph, "C") == ["B"]
    assert queries.parents(graph, "A") == []


def test_children_above_features_maps_each_parent_to_its_children_above_the_disease(graph: Connection) -> None:
    assert queries.children_above_features(graph, "OMIM:000001") == {"B": ["C"], "A": ["B"]}


def test_feature_names_names_the_terms_the_diseases_have(graph: Connection) -> None:
    assert queries.feature_names(graph, ["OMIM:000001", "OMIM:000002"]) == {"C": "Term C", "D": "Term D"}


def test_carriers_count_diseases_carrying_a_term_or_one_below_it(graph: Connection) -> None:
    assert queries.carriers(graph, list(FEATURES)) == {"A": 3, "B": 2, "C": 2, "D": 1}


def test_self_and_ancestors_includes_the_terms_themselves(graph: Connection) -> None:
    assert queries.self_and_ancestors(graph, ["C"]) == {"A", "B", "C"}
