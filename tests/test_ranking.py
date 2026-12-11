"""Ranking diseases for a patient's terms."""

import math
from contextlib import closing

import pytest
import relate
from relate.connection import Connection

from zebra.domain import Annotation, GeneAssociation, Term
from zebra.graph.diseases import load_annotations
from zebra.graph.genes import load_genes
from zebra.graph.terms import load_terms
from zebra.ranking import Ranker, Stage, frequency

RAW = Stage(omim_only=False, frequency_penalty=False)


def _ids(ranked: list[tuple[str, float]]) -> list[str]:
    return [disease for disease, _ in ranked]


def _load(
    db: Connection,
    terms: dict[str, tuple[str, ...]],
    annotations: list[tuple[str, str, str]],
    references: dict[str, tuple[str, ...]] | None = None,
) -> Ranker:
    """Load terms and annotations; references maps a disease to the references of all its annotations."""
    load_terms(db, [Term(id=t, name=t, parents=parents) for t, parents in terms.items()])
    refs = references or {}
    load_annotations(
        db,
        [
            Annotation(disease_id=d, disease_name=d, term_id=t, frequency=f, negated=False, references=refs.get(d, ()))
            for d, t, f in annotations
        ],
    )
    return Ranker(db)


def test_a_rare_term_outranks_a_common_one_and_a_general_term_reaches_specific_annotations(db: Connection) -> None:
    ranker = _load(
        db,
        {"PARENT": (), "RARE": ("PARENT",), "COMMON": ()},
        [("OMIM:3", "RARE", ""), ("OMIM:1", "COMMON", ""), ("OMIM:2", "COMMON", "")],
    )
    assert _ids(ranker.rank(["PARENT", "COMMON"], stage=RAW)) == ["OMIM:3", "OMIM:1", "OMIM:2"]


def test_omim_only_drops_diseases_from_other_sources(db: Connection) -> None:
    ranker = _load(db, {"A": ()}, [("ORPHA:1", "A", ""), ("OMIM:2", "A", "")])
    assert _ids(ranker.rank(["A"], stage=Stage(frequency_penalty=False))) == ["OMIM:2"]


def test_an_absent_term_costs_less_when_the_disease_rarely_has_it(db: Connection) -> None:
    occasional, obligate = "HP:0040283", "HP:0040280"
    ranker = _load(
        db,
        {"SEEN": (), "NOT_SEEN": (), "OTHER": ()},
        [
            ("OMIM:1", "SEEN", ""),
            ("OMIM:1", "NOT_SEEN", obligate),
            ("OMIM:2", "SEEN", ""),
            ("OMIM:2", "NOT_SEEN", occasional),
            ("OMIM:3", "OTHER", ""),
        ],
    )
    assert _ids(ranker.rank(["SEEN"], ["NOT_SEEN"], stage=RAW))[:2] == ["OMIM:1", "OMIM:2"]
    assert _ids(ranker.rank(["SEEN"], ["NOT_SEEN"]))[:2] == ["OMIM:2", "OMIM:1"]


@pytest.mark.parametrize(
    ("value", "expected"), [("HP:0040283", 0.17), ("3/10", 0.3), ("25%", 0.25), ("", None), ("HP:9999999", None)]
)
def test_frequency_reads_hpo_classes_fractions_and_percentages(value: str, expected: float | None) -> None:
    assert frequency(value) == expected


def test_the_highest_frequency_reported_for_a_disease_sets_its_cost(db: Connection) -> None:
    occasional, frequent, obligate = "HP:0040283", "HP:0040282", "HP:0040280"
    ranker = _load(
        db,
        {"SEEN": (), "NOT_SEEN": (), "OTHER": ()},
        [
            ("OMIM:1", "SEEN", ""),
            ("OMIM:1", "NOT_SEEN", occasional),
            ("OMIM:1", "NOT_SEEN", obligate),
            ("OMIM:2", "SEEN", ""),
            ("OMIM:2", "NOT_SEEN", frequent),
            ("OMIM:3", "OTHER", ""),
        ],
    )
    assert _ids(ranker.rank(["SEEN"], ["NOT_SEEN"]))[:2] == ["OMIM:2", "OMIM:1"]


def test_evidence_only_from_the_left_out_paper_is_ignored(db: Connection) -> None:
    ranker = _load(
        db,
        {"A": (), "B": ()},
        [("OMIM:1", "A", ""), ("OMIM:2", "A", ""), ("OMIM:3", "B", "")],
        references={"OMIM:1": ("PMID:1",), "OMIM:2": ("PMID:1", "OMIM:2")},
    )
    assert _ids(ranker.rank(["A"], leave_out="PMID:1", stage=RAW)) == ["OMIM:2"]


def test_an_absent_hallmark_does_not_cancel_an_equally_rare_match(db: Connection) -> None:
    ranker = _load(
        db,
        {"SEEN": (), "NOT_SEEN": ()},
        [
            ("OMIM:1", "SEEN", ""),
            ("OMIM:1", "NOT_SEEN", "HP:0040280"),
            ("OMIM:2", "SEEN", ""),
            ("OMIM:3", "NOT_SEEN", ""),
        ],
    )
    scores = dict(ranker.rank(["SEEN"], ["NOT_SEEN"]))
    assert scores["OMIM:1"] == pytest.approx(0.9 * math.log(3 / 2))


def test_the_patients_gene_scores_like_a_term_carried_by_the_diseases_it_causes(db: Connection) -> None:
    ranker = _load(
        db,
        {"COMMON": (), "OTHER": ()},
        [("OMIM:1", "COMMON", ""), ("OMIM:2", "COMMON", ""), ("OMIM:3", "OTHER", ""), ("OMIM:4", "OTHER", "")],
    )
    load_genes(
        db,
        [
            GeneAssociation(disease_id=d, gene_symbol="G", ncbi_gene_id="1", kind="MENDELIAN")
            for d in ("OMIM:2", "OMIM:3")
        ],
    )
    scores = dict(ranker.rank(["COMMON"], genes=["G"], stage=RAW))
    assert scores["OMIM:2"] > scores["OMIM:1"] == scores["OMIM:3"] > 0
    assert "OMIM:4" not in scores


def test_a_left_out_paper_no_longer_counts_toward_a_terms_carriers(db: Connection) -> None:
    terms = {"A": (), "B": ()}
    ranker = _load(
        db,
        terms,
        [("OMIM:1", "A", ""), ("OMIM:2", "A", ""), ("OMIM:3", "A", ""), ("OMIM:4", "B", "")],
        references={"OMIM:3": ("PMID:1",)},
    )
    with closing(relate.connect(":memory:")) as other:
        without_paper = _load(
            other, terms, [("OMIM:1", "A", ""), ("OMIM:2", "A", ""), ("OMIM:3", "B", ""), ("OMIM:4", "B", "")]
        )
        assert ranker.rank(["A"], leave_out="PMID:1", stage=RAW) == without_paper.rank(["A"], stage=RAW)


def test_a_gene_counts_each_disease_once_when_two_gene_ids_share_its_symbol(db: Connection) -> None:
    ranker = _load(db, {"A": ()}, [("OMIM:1", "A", ""), ("OMIM:2", "A", "")])
    twice = [GeneAssociation(disease_id="OMIM:1", gene_symbol="G", ncbi_gene_id=n, kind="MENDELIAN") for n in "12"]
    load_genes(db, twice)
    with closing(relate.connect(":memory:")) as other:
        once = _load(other, {"A": ()}, [("OMIM:1", "A", ""), ("OMIM:2", "A", "")])
        load_genes(other, twice[:1])
        assert ranker.rank([], genes=["G"], stage=RAW) == once.rank([], genes=["G"], stage=RAW)


def test_a_disease_with_the_parent_of_a_patients_term_scores_the_parents_weight(db: Connection) -> None:
    ranker = _load(
        db,
        {"ROOT": (), "PARENT": ("ROOT",), "CHILD": ("PARENT",), "OTHER": ("ROOT",)},
        [("OMIM:1", "CHILD", ""), ("OMIM:2", "PARENT", ""), ("OMIM:3", "OTHER", "")],
    )
    assert ranker.rank(["CHILD"]) == [("OMIM:1", math.log(3)), ("OMIM:2", math.log(3 / 2))]
    assert ranker.rank(["CHILD"], stage=Stage(parent_credit=False)) == [("OMIM:1", math.log(3))]
