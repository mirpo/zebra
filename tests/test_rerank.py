"""LLM reranking of the graph's top candidates."""

import hashlib
import json

from conftest import FakeServer

from zebra.candidates import Candidate, Match
from zebra.extract import Patient
from zebra.llm import LLM
from zebra.rerank import rerank

CANDIDATES = [Candidate(id=f"OMIM:{n}", name=f"Disease {n}", matched=(Match("Tall stature"),)) for n in (1, 2, 3)]


def _run(content: str) -> tuple:
    server = FakeServer(content)
    result = rerank(LLM("http://llm/v1", post=server), "A tall child.", CANDIDATES)
    return result, server.bodies[0]


def test_the_flat_schema_allows_only_candidate_ids_and_the_order_is_repaired() -> None:
    result, body = _run('{"order": ["OMIM:3", "OMIM:3", "OMIM:1"]}')
    schema = json.dumps(body["response_format"]["json_schema"]["schema"])
    assert all(c.id in schema for c in CANDIDATES)
    assert (result.order, result.valid) == (["OMIM:3", "OMIM:1", "OMIM:2"], True)


def test_a_reply_that_breaks_the_schema_keeps_the_graph_order() -> None:
    result, _ = _run('{"order": ["OMIM:3"')
    assert (result.order, result.valid) == (["OMIM:1", "OMIM:2", "OMIM:3"], False)


def test_no_candidates_need_no_call() -> None:
    server = FakeServer("unused")
    result = rerank(LLM("http://llm/v1", post=server), "A tall child.", [])
    assert (result.order, result.valid, server.bodies) == ([], True, [])


def test_a_finding_matched_only_through_a_parent_stays_out_of_the_prompt() -> None:
    server = FakeServer('{"order": []}')
    matched = (Match("Slender build", via="Tall stature"), Match("Tall stature"))
    rerank(LLM("http://llm/v1", post=server), "A tall child.", [Candidate(id="OMIM:1", name="D", matched=matched)])
    assert "Patient findings it explains: Tall stature. " in server.bodies[0]["messages"][1]["content"]


def test_without_findings_the_prompt_is_the_patient_and_the_candidates() -> None:
    _, body = _run('{"order": []}')
    assert body["messages"][1]["content"].startswith(
        "Patient:\nA tall child.\n\nCandidates, as the graph ranked them:\n"
    )


def test_the_benchmark_request_without_findings_stays_byte_identical() -> None:
    _, body = _run('{"order": []}')
    digest = hashlib.sha256(json.dumps(body).encode()).hexdigest()
    assert digest == "c15b8d7a25ad86d9599a60aaee88274ba8cb218d2f3c972af613bde7a6370f64"


def test_findings_all_switched_off_tell_the_model_the_note_is_unconfirmed() -> None:
    server = FakeServer('{"order": []}')
    rerank(LLM("http://llm/v1", post=server), "A tall child.", CANDIDATES, present=[], absent=[])
    assert server.bodies[0]["messages"][1]["content"].startswith(
        "Patient:\nA tall child.\n\nThe doctor confirmed no findings: the ones read from the note are switched off, "
        "so do not take them as confirmed.\n\nCandidates, as the graph ranked them:\n"
    )


def test_switched_off_findings_are_named_so_the_note_does_not_bring_them_back() -> None:
    server = FakeServer('{"order": []}')
    rerank(LLM("http://llm/v1", post=server), "A tall child.", CANDIDATES, ["Tall stature"], [], off=["Seizure"])
    assert (
        "Absent: none\n\nThe doctor switched these findings off: do not count them, "
        "even where the note mentions them: Seizure.\n\nCandidates"
    ) in server.bodies[0]["messages"][1]["content"]


def test_the_patient_card_and_genes_become_one_details_line_after_the_note() -> None:
    server = FakeServer('{"order": []}')
    card = Patient(quote="", age_years=61, sex="female", onset_age_years=30, consanguinity="unknown")
    rerank(LLM("http://llm/v1", post=server), "A tall child.", CANDIDATES, card=card, genes=["NOTCH3"])
    assert server.bodies[0]["messages"][1]["content"].startswith(
        "Patient:\nA tall child.\n\nPatient details: age 61, female, problems began at age 30, gene result: NOTCH3.\n\n"
        "Candidates"
    )
