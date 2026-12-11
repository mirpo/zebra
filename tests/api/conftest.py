"""Graph loaders and the store fixture for the API tests."""

from collections.abc import Iterator
from pathlib import Path

import pytest
from relate.connection import Connection

from zebra.domain import Annotation, GeneAssociation, Term
from zebra.graph.diseases import load_annotations
from zebra.graph.genes import load_genes
from zebra.graph.terms import load_terms
from zebra.store import Store


def load_diseases(db: Connection | Store, features: dict[str, list[str]]) -> None:
    """Load diseases OMIM:<n> named Disease <n>, each with its feature terms, named Term <id>."""
    terms = sorted({t for ts in features.values() for t in ts})
    load_terms(db, [Term(id=t, name=f"Term {t}", parents=()) for t in terms])  # type: ignore[arg-type]
    rows = [
        Annotation(disease_id=d, disease_name=f"Disease {d[5:]}", term_id=t, frequency="", negated=False)
        for d, ts in features.items()
        for t in ts
    ]
    load_annotations(db, rows)  # type: ignore[arg-type]


def link_genes(db: Connection, links: dict[str, str]) -> None:
    """Link each gene symbol to the disease it causes."""
    rows = [GeneAssociation(disease_id=d, gene_symbol=g, ncbi_gene_id=g, kind="MENDELIAN") for g, d in links.items()]
    load_genes(db, rows)


@pytest.fixture
def store() -> Iterator[Store]:
    """Open an in-memory store with one disease, on its own thread as the server uses it."""
    with Store(Path(":memory:")) as db:
        load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
        yield db
