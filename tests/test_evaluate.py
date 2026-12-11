"""Scoring helpers of the LLM evaluation."""

import json
import logging
from pathlib import Path

import pytest
from conftest import FakeServer
from pydantic import BaseModel
from relate.connection import Connection

from tests.api.conftest import link_genes, load_diseases
from tests.test_extract import NOBODY, VARIANT, _reply
from zebra import evaluate
from zebra.domain import Term
from zebra.evaluate import PATIENT, CachedLLM, CallLog, changed, run_patient, term_scores
from zebra.extract import TermIndex
from zebra.graph.terms import load_terms
from zebra.llm import LLM
from zebra.ranking import Ranker


class Answer(BaseModel):
    """A one-field schema."""

    label: str


def test_changed_counts_patients_ranked_better_and_worse_with_a_miss_as_worst() -> None:
    assert changed([1, 4, None, 2, 3], [2, 1, 5, 2, None]) == (2, 2)
    assert changed([2, None], [None, None]) == (0, 1)


def test_term_scores_count_exact_hits_and_parent_or_child_near_misses(db: Connection) -> None:
    load_terms(
        db,
        [
            Term(id="A", name="A", parents=()),
            Term(id="B", name="B", parents=("A",)),
            Term(id="C", name="C", parents=()),
        ],
    )
    scores = term_scores(db, extracted=["A", "C", "X"], curated=["B", "C"])
    assert scores == {"recall": 0.5, "precision": 1 / 3, "near": 0.5}


def test_the_benchmark_cache_answers_a_repeated_call_without_the_server(tmp_path: Path) -> None:
    server = FakeServer('{"label": "Seizure"}')
    llm = CachedLLM("http://llm/v1", tmp_path, post=server)
    first = llm.call("system", "user", Answer)
    again = CachedLLM("http://llm/v1", tmp_path, post=server).call("system", "user", Answer)
    assert len(server.bodies) == 1
    assert (again.text, again.cached, first.cached) == (first.text, True, False)


def test_the_call_log_is_one_json_line_tagged_with_the_patient() -> None:
    record = logging.LogRecord("zebra.llm", logging.INFO, "", 0, "llm call", None, None)
    record.call = {"system": "s", "text": "t"}
    PATIENT.set("story:1")
    assert json.loads(CallLog().format(record)) == {"patient": "story:1", "system": "s", "text": "t"}


def test_the_pipeline_rerank_gets_the_patient_details_the_app_sends(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    link_genes(db, {"FBN1": "OMIM:000001"})
    read = _reply({"patient": {**NOBODY, "age_years": 12}, "statements": [], "variants": [VARIANT]})
    server = FakeServer(read, '{"order": ["OMIM:000001"]}')
    patient = {
        "id": "test",
        "group": "story",
        "text": VARIANT["quote"],
        "disease": "OMIM:000001",
        "paper": None,
        "present": ["HP:0000001"],
        "absent": [],
        "genes": ["CURATED"],
    }
    run_patient(LLM("http://llm/v1", post=server), db, TermIndex(db), Ranker(db), patient)
    _, curated, pipeline = [body["messages"][1]["content"] for body in server.bodies]
    assert "Patient details: gene result: CURATED." in curated
    assert "Patient details: age 12, gene result: FBN1." in pipeline


def test_missing_notes_exit_with_the_reason(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(evaluate, "NOTES", tmp_path / "notes.json")
    monkeypatch.setattr("sys.argv", ["evaluate"])
    with pytest.raises(SystemExit, match=r"notes\.json is missing"):
        evaluate.main()
