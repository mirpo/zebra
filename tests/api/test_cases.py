"""Saved cases: create, update, list and open, in their own Relate file."""

import json
from collections.abc import Iterator
from http import HTTPStatus
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from tests.api.conftest import load_diseases
from tests.api.test_server import client
from zebra.api.cases import summarize
from zebra.api.types import MAX_FINDINGS, Case
from zebra.store import Store

TERM = {"id": "HP:0000098", "name": "Tall stature", "quotes": [{"text": "very tall", "start": 4, "end": 13}]}
EXTRACTED = {
    "present": [TERM, {"id": "HP:0001166", "name": "Arachnodactyly", "quotes": []}],
    "absent": [],
    "genes": [],
    "unmapped": [],
    "valid": True,
    "seconds": 1.5,
}
CANDIDATE = {
    "id": "OMIM:154700",
    "name": "Marfan syndrome",
    "score": 16.6,
    "matched": [{"name": "Tall stature", "via": None}],
    "hallmarks": [],
    "genes": ["FBN1"],
    "against": ["Fever"],
}
SECOND = {**CANDIDATE, "id": "OMIM:609008", "name": "Marfanoid habitus"}
NEW = {"note": "My 12-year-old son is very tall.", "extracted": None, "offIds": [], "answers": [], "ranked": None}
NEW |= {"ai": None, "questions": []}


@pytest.fixture
def app(store: Store, tmp_path: Path) -> Iterator[TestClient]:
    """Return a client whose cases live in a temporary Relate file."""
    with Store(tmp_path / "cases.relate") as cases:
        yield client(store, cases=cases)


def test_a_new_case_gets_an_id_and_a_saved_time(app: TestClient) -> None:
    saved = app.post("/api/cases", json=NEW).json()
    assert len(saved["id"]) == 32  # noqa: PLR2004
    assert saved["saved"]
    assert {k: saved[k] for k in NEW} == NEW
    assert app.get(f"/api/cases/{saved['id']}").json() == saved


def test_saving_with_an_id_updates_that_case(app: TestClient) -> None:
    first = app.post("/api/cases", json=NEW).json()
    answers = [{"id": "HP:0002616", "name": "Aortic root aneurysm", "answer": "yes"}]
    update = {**NEW, "id": first["id"], "extracted": EXTRACTED, "offIds": ["HP:0001166"], "answers": answers}
    update |= {"ranked": [CANDIDATE, SECOND], "ai": ["OMIM:609008", "OMIM:154700"]}
    second = app.post("/api/cases", json=update).json()
    assert second["id"] == first["id"]
    assert second["saved"] > first["saved"]
    assert app.get(f"/api/cases/{first['id']}").json() == second
    assert len(app.get("/api/cases").json()) == 1


def test_the_list_is_newest_first_with_the_summary_the_start_page_shows(app: TestClient) -> None:
    older = app.post("/api/cases", json=NEW).json()
    newer = app.post("/api/cases", json={**NEW, "note": "I'm 67. My feet are numb."}).json()
    answers = [{"id": "HP:0002616", "name": "Aortic root aneurysm", "answer": "yes"}]
    answers.append({"id": "HP:0001083", "name": "Ectopia lentis", "answer": "skip"})
    update = {**NEW, "id": older["id"], "extracted": EXTRACTED, "offIds": ["HP:0001166"], "answers": answers}
    app.post("/api/cases", json={**update, "ranked": [CANDIDATE, SECOND], "ai": ["OMIM:609008", "OMIM:154700"]})
    listed = app.get("/api/cases").json()
    assert [c["id"] for c in listed] == [older["id"], newer["id"]]
    assert {k: listed[0][k] for k in ("title", "findings", "note", "top")} == {
        "title": "Child, 12",
        "findings": 2,
        "note": NEW["note"],
        "top": "Marfanoid habitus",
    }
    assert (listed[1]["title"], listed[1]["findings"], listed[1]["top"]) == ("Senior, 67", 0, "")


def test_a_case_never_saved_is_a_json_404(app: TestClient) -> None:
    missing = "0" * 32
    for response in (app.get(f"/api/cases/{missing}"), app.post("/api/cases", json={**NEW, "id": missing})):
        assert response.status_code == HTTPStatus.NOT_FOUND
        assert response.json() == {"detail": f"case {missing} not found"}


def test_opening_a_malformed_case_id_is_unprocessable(app: TestClient) -> None:
    response = app.get("/api/cases/NOPE")
    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert response.json()["detail"][0]["loc"] == ["path", "case_id"]


@pytest.mark.parametrize(
    "body",
    [
        {**NEW, "note": " "},
        {**NEW, "note": "x" * 20_001},
        {**NEW, "id": "../etc"},
        {**NEW, "offIds": ["HP:1"]},
        {**NEW, "ai": [f"OMIM:{n:06}" for n in range(11)]},
        {**NEW, "answers": [{"id": "HP:0000001", "name": "A", "answer": "maybe"}]},
        {**NEW, "answers": [{"id": f"HP:{n:07}", "name": "A", "answer": "no"} for n in range(6)]},
    ],
)
def test_bad_cases_are_unprocessable(app: TestClient, body: dict) -> None:
    assert app.post("/api/cases", json=body).status_code == HTTPStatus.UNPROCESSABLE_ENTITY


def test_cases_survive_a_restart(store: Store, tmp_path: Path) -> None:
    with Store(tmp_path / "cases.relate") as cases:
        saved = client(store, cases=cases).post("/api/cases", json=NEW).json()
    with Store(tmp_path / "cases.relate") as cases:
        assert client(store, cases=cases).get(f"/api/cases/{saved['id']}").json() == saved


@pytest.mark.parametrize(
    "body",
    [
        {**NEW, "ranked": [{**CANDIDATE, "score": "1e999"}]},
        {**NEW, "extracted": {**EXTRACTED, "seconds": "1e999"}},
    ],
)
def test_a_non_finite_number_is_unprocessable_and_the_list_stays_readable(app: TestClient, body: dict) -> None:
    content = json.dumps(body).replace('"1e999"', "1e999")
    response = app.post("/api/cases", content=content, headers={"Content-Type": "application/json"})
    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert app.get("/api/cases").status_code == HTTPStatus.OK


def test_a_disease_matching_every_finding_ranks_and_its_case_saves(tmp_path: Path) -> None:
    present = [f"HP:{n:07}" for n in range(245)]
    with Store(Path(":memory:")) as db, Store(tmp_path / "cases.relate") as cases:
        load_diseases(db, {"OMIM:000001": present})
        app = client(db, cases=cases)
        response = app.post("/api/rank", json={"present": present})
        assert response.status_code == HTTPStatus.OK
        ranked = response.json()["candidates"]
        saved = app.post("/api/cases", json={**NEW, "ranked": ranked}).json()
        assert app.get(f"/api/cases/{saved['id']}").json()["ranked"] == ranked


FEVER = {"id": "HP:0001945", "name": "Fever", "quotes": [{"text": "fever now", "start": 40, "end": 49}]}
FULL = {
    "note": "My 12-year-old son is very tall and thin, fever now, no fever before.",
    "extracted": {
        **EXTRACTED,
        "present": [*EXTRACTED["present"], {"id": "HP:0001533", "name": "Slender build", "quotes": []}, FEVER],
        "absent": [{**FEVER, "quotes": [{"text": "no fever before", "start": 52, "end": 67}]}],
        "genes": ["FBN1"],
        "unmapped": ["mild"],
        "patient": {
            "quote": "12yo boy",
            "age_years": 12,
            "sex": "male",
            "onset_age_years": None,
            "consanguinity": "no",
        },
        "family": [
            {
                "quote": "his dad is tall",
                "relation": "father",
                "side": "unknown",
                "condition": "tall",
                "same_as_patient": True,
                "age_years": None,
            }
        ],
    },
    "offIds": ["present:HP:0001166", "absent:HP:0001945", "gene:FBN1"],
    "answers": [
        {"id": "HP:0002616", "name": "Aortic root aneurysm", "answer": "yes"},
        {"id": "HP:0001763", "name": "Pes planus", "answer": "no"},
        {"id": "HP:0001382", "name": "Joint hypermobility", "answer": "skip"},
    ],
    "questions": [
        {"id": f"HP:000{n}", "name": name, "carriers": c}
        for n, name, c in [
            ("2751", "Kyphoscoliosis", 5),
            ("0768", "Pectus carinatum", 4),
            ("0767", "Pectus excavatum", 4),
            ("1252", "Hypotonia", 3),
            ("1083", "Ectopia lentis", 2),
        ]
    ],
    "ranked": [{**CANDIDATE, "matched": [{"name": "Lens subluxation", "via": "Ectopia lentis"}]}, SECOND],
    "ai": ["OMIM:609008", "OMIM:154700"],
}


def test_a_full_case_round_trips_and_its_update_replaces_it(app: TestClient) -> None:
    saved = app.post("/api/cases", json=FULL).json()
    opened = app.get(f"/api/cases/{saved['id']}").json()
    assert {k: opened[k] for k in FULL} == FULL
    listed = app.get("/api/cases").json()
    assert (listed[0]["findings"], listed[0]["top"]) == (5, "Marfanoid habitus")

    update = {**FULL, "id": saved["id"], "offIds": [*FULL["offIds"], "present:HP:0000098"]}
    update["answers"] = [*FULL["answers"], {"id": "HP:0002751", "name": "Kyphoscoliosis", "answer": "skip"}]
    app.post("/api/cases", json=update)
    opened = app.get(f"/api/cases/{saved['id']}").json()
    assert {k: opened[k] for k in update} == update
    assert app.get("/api/cases").json()[0]["findings"] == 4  # noqa: PLR2004

    app.post("/api/cases", json={**update, "ai": None})
    assert app.get("/api/cases").json()[0]["top"] == "Marfan syndrome"


def test_a_status_in_an_off_id_must_be_present_or_absent(app: TestClient) -> None:
    response = app.post("/api/cases", json={**NEW, "offIds": ["maybe:HP:0001945"]})
    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


def case(**fields: object) -> Case:
    """Return a saved case: NEW with the fields replaced."""
    return Case.model_validate({**NEW, "id": "0" * 32, "saved": "2026-01-01T00:00:00Z", **fields})


def test_summary_counts_findings_not_turned_off_and_yes_or_no_answers() -> None:
    term = {"id": "HP:0000098", "name": "Tall stature"}
    extracted = {**EXTRACTED, "absent": [{**TERM, "id": "HP:0001166", "name": "Arachnodactyly"}, term]}
    answers = [{"id": f"HP:000000{n}", "name": "A", "answer": a} for n, a in enumerate(("yes", "no", "skip"))]
    summary = summarize(case(extracted=extracted, offIds=["HP:0001166", "present:HP:0000098"], answers=answers))
    assert summary.findings == 1 + 2


def test_summary_leaves_out_a_switched_off_answer() -> None:
    answers = [{"id": "HP:0000001", "name": "A", "answer": "yes"}, {"id": "HP:0000002", "name": "B", "answer": "no"}]
    summary = summarize(case(extracted=EXTRACTED, offIds=["answer:HP:0000001"], answers=answers))
    assert summary.findings == len(EXTRACTED["present"]) + len(EXTRACTED["absent"]) + 1


def test_summary_top_is_the_ais_first_else_the_ranked_first() -> None:
    assert summarize(case(ranked=[CANDIDATE, SECOND], ai=["OMIM:609008", "OMIM:154700"])).top == "Marfanoid habitus"
    assert summarize(case(ranked=[CANDIDATE, SECOND])).top == "Marfan syndrome"
    assert summarize(case()).top == ""


@pytest.mark.parametrize(
    ("note", "expected"),
    [("My 12-year-old son", "Child, 12"), ("I am 42", "Adult, 42"), ("He's 67", "Senior, 67"), ("A note", "Patient")],
)
def test_summary_title_is_the_age_group_and_age(note: str, expected: str) -> None:
    assert summarize(case(note=note)).title == expected


def test_a_bare_off_id_from_an_older_case_reads_back_as_both_rows() -> None:
    off = case(offIds=["HP:0001166", "absent:HP:0000098"]).off_ids
    assert off == ["present:HP:0001166", "absent:HP:0001166", "absent:HP:0000098"]


def test_off_ids_that_expand_past_the_limit_are_refused() -> None:
    bare = [f"HP:{n:07d}" for n in range(MAX_FINDINGS + 1)]
    with pytest.raises(ValidationError):
        case(offIds=bare)
