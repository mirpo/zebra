"""Suggested questions: terms that split the graph's top diseases most evenly."""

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

P, A, B, C, D, E, G, H = (f"HP:00000{n:02}" for n in range(1, 9))
PARENTS = {P: (), A: (P,), B: (), C: (), D: (), E: (), G: (E,), H: ()}
FEATURES = {
    "OMIM:000001": [A, B, C, H],
    "OMIM:000002": [A, B, H],
    "OMIM:000003": [B, D, G, H],
    "OMIM:000004": [E, H, P],
}
TOP = list(FEATURES)


@pytest.fixture
def app() -> Iterator[TestClient]:
    """Return a client over four diseases; H is on all of them, so it splits nothing."""
    with Store(Path(":memory:")) as db:
        load_terms(db, [Term(id=t, name=f"Term {t}", parents=p) for t, p in PARENTS.items()])  # type: ignore[arg-type]
        rows = [
            Annotation(disease_id=d, disease_name=d, term_id=t, frequency="", negated=False)
            for d, ts in FEATURES.items()
            for t in ts
        ]
        load_annotations(db, rows)  # type: ignore[arg-type]
        yield client(db)


def ask(app: TestClient, **request: object) -> list[tuple[str, int]]:
    response = app.post("/api/question", json={"disease_ids": TOP, **request})
    assert response.status_code == HTTPStatus.OK, response.text
    return [(q["id"], q["carriers"]) for q in response.json()["questions"]]


def test_questions_split_the_top_diseases_most_evenly_and_skip_the_patients_terms_and_asked_ones(
    app: TestClient,
) -> None:
    assert ask(app, present=[A], asked=[D]) == [(E, 2), (B, 3), (C, 1), (G, 1)]


def test_only_the_open_slots_of_five_are_filled(app: TestClient) -> None:
    assert ask(app, absent=[A], asked=[D, "HP:0000901", "HP:0000902"]) == [(E, 2), (B, 3)]
    assert ask(app, asked=[f"HP:00009{n:02}" for n in range(5)]) == []
    assert ask(app, asked=[f"HP:00009{n:02}" for n in range(6)]) == []


def test_question_names_come_from_the_graph(app: TestClient) -> None:
    response = app.post("/api/question", json={"disease_ids": TOP, "present": [A, B, C]})
    assert response.json()["questions"][0] == {"id": E, "name": f"Term {E}", "carriers": 2}
    assert [q["id"] for q in response.json()["questions"]] == [E, D, G]


@pytest.mark.parametrize(
    "body",
    [
        {"disease_ids": []},
        {"disease_ids": ["OMIM:1"]},
        {"disease_ids": TOP, "asked": ["D"]},
        {"disease_ids": ["OMIM:000009"]},
    ],
)
def test_bad_question_requests_are_unprocessable(app: TestClient, body: dict) -> None:
    assert app.post("/api/question", json=body).status_code == HTTPStatus.UNPROCESSABLE_ENTITY
