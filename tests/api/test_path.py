"""The graph path from each matched finding to one disease."""

from collections.abc import Iterator
from http import HTTPStatus
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from tests.api.test_server import client
from zebra.domain import Annotation, Term
from zebra.graph.diseases import load_annotations
from zebra.graph.terms import load_terms
from zebra.store import Store

NAMES = {
    "HP:0000001": "Tall stature",
    "HP:0000002": "Ectopia lentis",
    "HP:0000003": "Lens subluxation",
    "HP:0000004": "Abnormal finger",
    "HP:0000005": "Long finger",
    "HP:0000006": "Arachnodactyly",
    "HP:0000007": "Slender build",
    "HP:0000008": "Eye finding",
    "HP:0000009": "Myopia",
    "HP:0000010": "Astigmatism",
}
ID = {name: term for term, name in NAMES.items()}
PARENTS = {
    "Lens subluxation": ("Ectopia lentis",),
    "Long finger": ("Abnormal finger",),
    "Arachnodactyly": ("Long finger",),
    "Myopia": ("Eye finding",),
    "Astigmatism": ("Eye finding",),
}
MARFAN = "OMIM:154700"
FEATURES = ["Tall stature", "Ectopia lentis", "Arachnodactyly", "Myopia"]


@pytest.fixture
def app() -> Iterator[TestClient]:
    """Return a client over one disease with four features."""
    with Store(Path(":memory:")) as db:
        terms = [Term(id=t, name=n, parents=tuple(ID[p] for p in PARENTS.get(n, ()))) for t, n in NAMES.items()]
        load_terms(db, terms)  # type: ignore[arg-type]
        rows = [
            Annotation(disease_id=MARFAN, disease_name="Marfan syndrome", term_id=ID[f], frequency="", negated=False)
            for f in FEATURES
        ]
        load_annotations(db, rows)  # type: ignore[arg-type]
        yield client(db)


def path(app: TestClient, *findings: str, disease: str = MARFAN) -> object:
    response = app.post("/api/path", json={"present": [ID[f] for f in findings], "disease_id": disease})
    assert response.status_code == HTTPStatus.OK, response.text
    return response.json()


def test_each_finding_reaches_the_disease_directly_through_its_parent_or_down_several_terms(app: TestClient) -> None:
    findings = ["Tall stature", "Lens subluxation", "Abnormal finger", "Astigmatism", "Slender build"]
    assert path(app, *findings) == {
        "rows": [
            {"finding": "Tall stature", "via": []},
            {"finding": "Lens subluxation", "via": [{"name": "Ectopia lentis", "edge": "up"}]},
            {
                "finding": "Abnormal finger",
                "via": [{"name": "Long finger", "edge": "down"}, {"name": "Arachnodactyly", "edge": "down"}],
            },
            {
                "finding": "Astigmatism",
                "via": [{"name": "Eye finding", "edge": "up"}, {"name": "Myopia", "edge": "down"}],
            },
        ],
        "unmatched": ["Slender build"],
    }


def test_no_finding_reaching_the_disease_is_null(app: TestClient) -> None:
    assert path(app, "Slender build") is None
    assert path(app) is None


@pytest.mark.parametrize(
    "body",
    [
        {"present": ["HP:0000001"], "disease_id": "OMIM:000009"},
        {"present": ["HP:0000001"], "disease_id": "OMIM:1"},
        {"present": ["Tall stature"], "disease_id": MARFAN},
        {"present": ["HP:0000001"]},
    ],
)
def test_bad_path_requests_are_unprocessable(app: TestClient, body: dict) -> None:
    assert app.post("/api/path", json=body).status_code == HTTPStatus.UNPROCESSABLE_ENTITY
