"""The pipeline step behind each endpoint, without HTTP."""

import pytest
from conftest import FakeServer
from pydantic import ValidationError
from relate.connection import Connection

from tests.api.conftest import link_genes, load_diseases
from tests.test_extract import NOBODY, VARIANT, _reply, _statement
from tests.test_extract import TEXT as NOTE
from zebra.api import handlers
from zebra.api.types import Findings, RerankRequest, Text
from zebra.extract import TermIndex
from zebra.llm import LLM
from zebra.ranking import Ranker


def llm(*replies: str) -> tuple[LLM, FakeServer]:
    """Return a model client and the fake server behind it."""
    server = FakeServer(*replies)
    return LLM("http://llm/v1", post=server), server


def rank_ids(db: Connection, **findings: list[str]) -> list[str]:
    """Return the ranked disease ids for the findings."""
    return [c.id for c in handlers.rank(db, Ranker(db), Findings(**findings)).candidates]


def test_rank_describes_each_candidate(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001", "HP:0000002"], "OMIM:000002": ["HP:0000003"]})
    link_genes(db, {"GENE1": "OMIM:000001"})
    [candidate] = handlers.rank(db, Ranker(db), Findings(present=["HP:0000001"])).candidates
    assert candidate.score > 0
    assert candidate.model_dump(exclude={"score"}) == {
        "id": "OMIM:000001",
        "name": "Disease 000001",
        "matched": [{"name": "Term HP:0000001", "via": None}],
        "hallmarks": ["Term HP:0000002"],
        "genes": ["GENE1"],
        "against": [],
    }


def test_rank_penalises_absent_terms(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001", "HP:0000002"], "OMIM:000002": ["HP:0000001"]})
    assert rank_ids(db, present=["HP:0000001"], absent=["HP:0000002"]) == ["OMIM:000002", "OMIM:000001"]


def test_rank_boosts_diseases_caused_by_the_genes(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001"], "OMIM:000002": ["HP:0000001"]})
    link_genes(db, {"GENE2": "OMIM:000002"})
    assert rank_ids(db, present=["HP:0000001"], genes=["GENE2"]) == ["OMIM:000002", "OMIM:000001"]


def test_rank_returns_the_top_10(db: Connection) -> None:
    load_diseases(db, {f"OMIM:{n:06}": ["HP:0000001"] for n in range(11)})
    assert rank_ids(db, present=["HP:0000001"]) == [f"OMIM:{n:06}" for n in range(10)]


def note_reply() -> str:
    """Return a model reply for NOTE: Term A absent, Term B present, gene FBN1, and a statement with no finding."""
    statements = [_statement("No fever.", "Term HP:0000001", "absent"), _statement("Very tall.", "Term HP:0000002")]
    statements.append({**_statement("She has fits.", ""), "findings": []})
    patient = {**NOBODY, "age_years": 14, "sex": "female"}
    aunt = {
        "quote": "",
        "relation": "aunt",
        "side": "paternal",
        "condition": "tall",
        "same_as_patient": True,
        "age_years": None,
    }
    return _reply({"patient": patient, "statements": statements, "variants": [VARIANT], "family_history": [aunt]})


def test_read_returns_findings_with_names_and_genes(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001", "HP:0000002"]})
    client, _ = llm(note_reply())
    result = handlers.read(client, TermIndex(db), Text(text=NOTE))
    assert result.seconds >= 0
    assert result.model_dump(exclude={"seconds"}) == {
        "present": [
            {"id": "HP:0000002", "name": "Term HP:0000002", "quotes": [{"text": "Very tall.", "start": 24, "end": 34}]}
        ],
        "absent": [
            {"id": "HP:0000001", "name": "Term HP:0000001", "quotes": [{"text": "No fever.", "start": 14, "end": 23}]}
        ],
        "genes": ["FBN1"],
        "unmapped": ["She has fits."],
        "valid": True,
        "patient": {"quote": "", "age_years": 14, "sex": "female", "onset_age_years": None, "consanguinity": "unknown"},
        "family": [
            {
                "quote": "",
                "relation": "aunt",
                "side": "paternal",
                "condition": "tall",
                "same_as_patient": True,
                "age_years": None,
            }
        ],
    }


def test_a_term_both_present_and_absent_keeps_the_quotes_of_each(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    statements = [
        _statement("Fever now.", "Term HP:0000001"),
        _statement("No fever before.", "Term HP:0000001", "absent"),
    ]
    client, _ = llm(_reply({"statements": statements, "variants": []}))
    result = handlers.read(client, TermIndex(db), Text(text="Fever now. No fever before."))
    assert [q.text for q in result.present[0].quotes] == ["Fever now."]
    assert [q.text for q in result.absent[0].quotes] == ["No fever before."]


def test_read_leaves_out_genes_that_are_not_gene_symbols(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    variants = [VARIANT, {**VARIANT, "gene": ""}, {**VARIANT, "gene": "FBN1 gene"}]
    client, _ = llm(_reply({"statements": [], "variants": variants}))
    assert handlers.read(client, TermIndex(db), Text(text=NOTE)).genes == ["FBN1"]


def test_read_with_an_unreadable_reply_is_not_valid(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    client, _ = llm('{"statements": [')
    result = handlers.read(client, TermIndex(db), Text(text=NOTE))
    assert (result.valid, result.present, result.absent) == (False, [], [])


def reorder(db: Connection, reply: str, *ids: str) -> tuple:
    """Rerank ids for NOTE with Term A present; return the result and the fake server."""
    client, server = llm(reply)
    return handlers.reorder(
        db, client, TermIndex(db).names, RerankRequest(text=NOTE, present=["HP:0000001"], disease_ids=list(ids))
    ), server


def test_reorder_returns_the_model_order_and_sends_it_the_note_and_graph_facts(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001", "HP:0000002"], "OMIM:000002": ["HP:0000001"]})
    result, server = reorder(db, '{"order": ["OMIM:000002", "OMIM:000001"]}', "OMIM:000001", "OMIM:000002")
    assert (result.order, result.valid) == (["OMIM:000002", "OMIM:000001"], True)
    prompt = server.bodies[0]["messages"][1]["content"]
    assert NOTE in prompt
    assert "Term HP:0000002" in prompt


def test_reorder_with_an_unreadable_reply_keeps_the_graph_order(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001", "HP:0000002"], "OMIM:000002": ["HP:0000001"]})
    result, _ = reorder(db, '{"order": [', "OMIM:000002", "OMIM:000001")
    assert (result.order, result.valid) == (["OMIM:000002", "OMIM:000001"], False)


def test_reorder_rejects_diseases_the_graph_lacks_before_calling_the_model(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    client, server = llm("unused")
    request = RerankRequest(text=NOTE, disease_ids=["OMIM:000001", "OMIM:000009"])
    with pytest.raises(handlers.UnknownDiseasesError, match="OMIM:000009"):
        handlers.reorder(db, client, TermIndex(db).names, request)
    assert server.bodies == []


def test_reorder_drops_duplicate_ids(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001"], "OMIM:000002": ["HP:0000001"]})
    result, _ = reorder(db, '{"order": [', "OMIM:000001", "OMIM:000001", "OMIM:000002")
    assert result.order == ["OMIM:000001", "OMIM:000002"]


def test_rank_counts_a_repeated_finding_once(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001"], "OMIM:000002": ["HP:0000002"]})
    link_genes(db, {"GENE1": "OMIM:000001"})
    once = handlers.rank(
        db, Ranker(db), Findings(present=["HP:0000001", "HP:0000002"], absent=["HP:0000001"], genes=["GENE1"])
    )
    twice = handlers.rank(
        db,
        Ranker(db),
        Findings(
            present=["HP:0000001", "HP:0000002", "HP:0000002"], absent=["HP:0000001", "HP:0000001"], genes=["GENE1"] * 2
        ),
    )
    assert twice == once


def test_reorder_tells_the_model_the_findings_that_are_on_and_that_they_win_over_the_note(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001", "HP:0000002"]})
    client, server = llm('{"order": ["OMIM:000001"]}')
    request = RerankRequest(text=NOTE, present=["HP:0000001"], absent=["HP:0000002"], disease_ids=["OMIM:000001"])
    handlers.reorder(db, client, TermIndex(db).names, request)
    prompt = server.bodies[0]["messages"][1]["content"]
    assert "they win where the note differs" in prompt
    assert "Present: Term HP:0000001\nAbsent: Term HP:0000002\n" in prompt


def test_reorder_gives_the_model_the_patient_card_and_the_genes_that_are_on(db: Connection) -> None:
    load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    client, server = llm('{"order": []}')
    card = {**NOBODY, "age_years": 12, "sex": "male"}
    request = RerankRequest(text=NOTE, disease_ids=["OMIM:000001"], patient=card, genes=["FBN1"])
    handlers.reorder(db, client, TermIndex(db).names, request)
    assert "Patient details: age 12, male, gene result: FBN1.\n\n" in server.bodies[0]["messages"][1]["content"]


def test_rerank_refuses_an_age_that_is_not_a_finite_number() -> None:
    card = {**NOBODY, "age_years": float("inf")}
    with pytest.raises(ValidationError):
        RerankRequest.model_validate({"text": "x", "disease_ids": ["OMIM:000001"], "patient": card})
