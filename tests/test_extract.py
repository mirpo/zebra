"""Reading a clinical note into HPO findings and genes."""

import hashlib
import json

from conftest import FakeServer
from relate.connection import Connection

from zebra.domain import Term
from zebra.extract import TermIndex, extract
from zebra.graph.terms import load_terms
from zebra.llm import LLM

TEXT = "She has fits. No fever. Very tall. FBN1 c.1A>G het."
TERMS = [
    Term(id="HP:1", name="Seizure", parents=()),
    Term(id="HP:2", name="Focal seizure", parents=("HP:1",)),
    Term(id="HP:3", name="Fever", parents=()),
    Term(id="HP:5", name="Gigantism", parents=(), synonyms=("Tall stature",)),
    Term(id="HP:4", name="Tall stature", parents=(), synonyms=("Very tall",)),
]
VARIANT = {"gene": "FBN1", "hgvs_c": "c.1A>G", "zygosity": "het", "quote": "FBN1 c.1A>G het.", "whose": "patient"}


NOBODY = {"quote": "", "age_years": None, "sex": "unknown", "onset_age_years": None, "consanguinity": "unknown"}


def _statement(quote: str, label: str, status: str = "present", hpo_id: str = "HP:9999999") -> dict:
    finding = {"hpo_label": label, "hpo_id": hpo_id, "status": status}
    return {"quote": quote, "about": "patient", "negation_cue": "", "plain_meaning": label, "findings": [finding]}


def _reply(note: dict) -> str:
    return json.dumps({"patient": NOBODY, "family_history": [], **note})


def _run(db: Connection, *replies: str) -> tuple:
    load_terms(db, TERMS)
    server = FakeServer(*replies)
    return extract(LLM("http://llm/v1", post=server), TermIndex(db), TEXT), server.bodies


def test_exact_labels_need_no_second_call_and_status_and_gene_come_through(db: Connection) -> None:
    statements = [_statement("No fever.", "Fever", "absent"), _statement("Very tall.", "very tall")]
    note = {"statements": [*statements, _statement("Very tall.", "Tall stature")]}
    result, bodies = _run(db, _reply({**note, "variants": [VARIANT]}))
    assert "negation_cue" in json.dumps(bodies[0]["response_format"])
    assert len(bodies) == 1
    assert (result.present, result.absent, result.genes) == (["HP:4"], ["HP:3"], ["FBN1"])


def test_a_label_with_no_exact_term_goes_to_a_pick_among_graph_candidates_and_none_is_unmapped(db: Connection) -> None:
    note = {"statements": [_statement("She has fits.", "Focal fits"), _statement("Very tall.", "Lanky", hpo_id="HP:3")]}
    result, bodies = _run(db, _reply({**note, "variants": []}), json.dumps({"f0": "HP:2", "f1": "NONE"}))
    pick = bodies[1]["response_format"]["json_schema"]["schema"]["properties"]
    assert ("HP:2" in pick["f0"]["enum"], "HP:3" in pick["f1"]["enum"], "NONE" in pick["f1"]["enum"]) == (True,) * 3
    assert (result.present, result.unmapped) == (["HP:2"], ["Lanky"])


def test_the_pick_sees_the_quote_and_status_and_finds_candidates_by_the_plain_meaning(db: Connection) -> None:
    load_terms(db, [*TERMS, Term(id="HP:6", name="Happy demeanor", parents=())])
    cheerful = {**_statement("Laughs all day.", "Cheerful"), "plain_meaning": "always happy"}
    server = FakeServer(_reply({"statements": [cheerful], "variants": []}), json.dumps({"f0": "HP:6"}))
    result = extract(LLM("http://llm/v1", post=server), TermIndex(db), "Laughs all day.")
    assert "HP:6" in server.bodies[1]["response_format"]["json_schema"]["schema"]["properties"]["f0"]["enum"]
    assert '0. Cheerful (quote: "Laughs all day."; present)' in server.bodies[1]["messages"][1]["content"]
    assert result.present == ["HP:6"]


def test_findings_and_genes_whose_quote_is_not_in_the_text_are_dropped(db: Connection) -> None:
    made_up = {**VARIANT, "gene": "TP53", "quote": "TP53 c.2T>A"}
    note = {"statements": [_statement("He has a fever.", "Fever"), _statement("", "Seizure")], "variants": [made_up]}
    result, _ = _run(db, _reply(note))
    assert (result.present, result.unmapped, result.genes) == ([], ["Fever", "Seizure"], [])


def test_a_broken_reply_is_invalid(db: Connection) -> None:
    result, _ = _run(db, '{"statements": [')
    assert (result.present, result.valid) == ([], False)


def test_an_unreadable_pick_reply_makes_the_extraction_invalid(db: Connection) -> None:
    note = {"statements": [_statement("She has fits.", "Fits", hpo_id="HP:1")], "variants": []}
    result, _ = _run(db, _reply(note), '{"f0": "HP:')
    assert (result.unmapped, result.valid) == (["Fits"], False)


def test_extraction_and_pick_requests_match_the_evaluation_cache_keys(db: Connection) -> None:
    note = {"statements": [_statement("She has fits.", "Focal fits"), _statement("Very tall.", "Lanky", hpo_id="HP:3")]}
    _, bodies = _run(db, _reply({**note, "variants": []}), json.dumps({"f0": "HP:2", "f1": "NONE"}))
    digests = [hashlib.sha256(json.dumps(b, sort_keys=True).encode()).hexdigest() for b in bodies]
    assert digests == [
        "c85d8c1090f93e7868f9177ab6f9d2340f1089a94f6cd92620f9496a18a89f8e",
        "1925d11ef0bffdd419b549f15170e0e216b6eee20ae1bc426b25da2c10c7675e",
    ]


def test_each_term_keeps_where_its_statements_are_and_statements_that_mapped_nothing_are_kept(db: Connection) -> None:
    statements = [
        _statement("She has fits.", "Lanky", hpo_id="HP:3"),
        _statement("No fever.", "Fever", "absent"),
        _statement("Very tall.", "Tall stature"),
        _statement("Very tall.", "Gigantism"),
        {**_statement("FBN1 c.1A>G het.", ""), "findings": []},
    ]
    note = {"statements": statements, "variants": [VARIANT]}
    result, _ = _run(db, _reply(note), json.dumps({"f0": "NONE"}))
    assert result.spans == {
        ("HP:3", "absent"): [(14, 23)],
        ("HP:4", "present"): [(24, 34)],
        ("HP:5", "present"): [(24, 34)],
    }
    assert result.unmapped_spans == [(0, 13)]


def test_the_patient_card_and_relatives_come_through_and_a_relatives_statement_gives_no_finding(db: Connection) -> None:
    load_terms(db, TERMS)
    text = "I'm 61. She has fits. My mother had a fever."
    patient = {"quote": "I'm 61", "age_years": 61, "sex": "female", "onset_age_years": None, "consanguinity": "no"}
    mother = {
        "quote": "My mother had a fever.",
        "relation": "mother",
        "side": "unknown",
        "condition": "fever",
        "same_as_patient": True,
        "age_years": None,
    }
    statements = [
        {**_statement("I'm 61.", "Age"), "about": "demographics"},
        _statement("She has fits.", "Seizure"),
        {**_statement("My mother had a fever.", "Fever"), "about": "relative"},
    ]
    reply = json.dumps({"patient": patient, "statements": statements, "variants": [], "family_history": [mother]})
    result = extract(LLM("http://llm/v1", post=FakeServer(reply)), TermIndex(db), text)
    assert (result.present, result.unmapped, result.unmapped_spans) == (["HP:1"], [], [])
    assert (result.patient.age_years, result.patient.sex, result.patient.consanguinity) == (61, "female", "no")
    assert [(r.relation, r.same_as_patient) for r in result.family] == [("mother", True)]


def test_only_the_patients_own_gene_results_count(db: Connection) -> None:
    load_terms(db, TERMS)
    text = "Her mother carries FBN1 c.1A>G. Her test found TP53 c.2T>A. They plan to test DMD."
    variants = [
        {**VARIANT, "quote": "Her mother carries FBN1 c.1A>G.", "whose": "relative"},
        {**VARIANT, "gene": "TP53", "quote": "Her test found TP53 c.2T>A."},
        {**VARIANT, "gene": "DMD", "quote": "They plan to test DMD.", "whose": "not tested"},
    ]
    result = extract(
        LLM("http://llm/v1", post=FakeServer(_reply({"statements": [], "variants": variants}))), TermIndex(db), text
    )
    assert result.genes == ["TP53"]


def test_a_patient_quote_a_relative_said_first_gets_the_patients_place(db: Connection) -> None:
    load_terms(db, TERMS)
    statements = [{**_statement("Fever.", "Fever"), "about": "relative"}, _statement("Fever.", "Fever")]
    reply = _reply({"statements": statements, "variants": []})
    result = extract(LLM("http://llm/v1", post=FakeServer(reply)), TermIndex(db), "Mother: Fever. Patient: Fever.")
    assert result.spans == {("HP:3", "present"): [(24, 30)]}


def test_a_quote_said_twice_gets_the_place_of_each_statement(db: Connection) -> None:
    load_terms(db, TERMS)
    statements = [_statement("She has fits.", "Seizure"), _statement("She has fits.", "Focal seizure")]
    reply = _reply({"statements": statements, "variants": []})
    result = extract(LLM("http://llm/v1", post=FakeServer(reply)), TermIndex(db), "She has fits. She has fits.")
    assert result.spans == {("HP:1", "present"): [(0, 13)], ("HP:2", "present"): [(14, 27)]}


def test_a_picked_term_keeps_its_statement_and_a_term_said_twice_in_one_statement_has_it_once(db: Connection) -> None:
    tall = _statement("Very tall.", "Tall stature")
    tall["findings"].append({"hpo_label": "Very tall", "hpo_id": "HP:4", "status": "present"})
    note = {"statements": [_statement("She has fits.", "Focal fits"), tall], "variants": []}
    result, _ = _run(db, _reply(note), json.dumps({"f0": "HP:2"}))
    assert result.spans == {("HP:2", "present"): [(0, 13)], ("HP:4", "present"): [(24, 34)]}
