"""Graph facts about each candidate disease for the reranker."""

from relate.connection import Connection

from zebra.candidates import Candidate, Match, describe
from zebra.domain import Annotation, GeneAssociation, Term
from zebra.graph.diseases import load_annotations
from zebra.graph.genes import load_genes
from zebra.graph.terms import load_terms


def test_a_candidate_lists_the_patient_terms_it_explains_its_strongest_unexplained_features_and_genes(
    db: Connection,
) -> None:
    parents = {"A": (), "B": ("A",), "C": (), "D": ("B",), "E": (), "F": (), "G": ()}
    load_terms(db, [Term(id=t, name=f"Term {t}", parents=p) for t, p in parents.items()])
    features = [("D", "HP:0040280"), ("C", "1/10"), ("E", "HP:0040281"), ("F", ""), ("G", "HP:0040283")]
    load_annotations(
        db,
        [
            Annotation(disease_id="OMIM:1", disease_name="Disease 1", term_id=t, frequency=f, negated=False)
            for t, f in features
        ],
    )
    genes = [("GENE1", "1"), (None, "2")]
    load_genes(
        db,
        [GeneAssociation(disease_id="OMIM:1", gene_symbol=s, ncbi_gene_id=n, kind="MENDELIAN") for s, n in genes],
    )
    assert describe(db, ["OMIM:1"], present=["B"]) == [
        Candidate(
            id="OMIM:1",
            name="Disease 1",
            matched=(Match("Term B"),),
            hallmarks=("Term E", "Term F", "Term G"),
            genes=("GENE1",),
        )
    ]


def test_features_only_the_left_out_paper_reports_are_not_shown(db: Connection) -> None:
    load_terms(db, [Term(id=t, name=f"Term {t}", parents=()) for t in "ABC"])
    refs = {"A": ("PMID:1",), "B": ("PMID:1", "OMIM:1"), "C": ("PMID:1",)}
    load_annotations(
        db,
        [
            Annotation(disease_id="OMIM:1", disease_name="D", term_id=t, frequency="", negated=False, references=r)
            for t, r in refs.items()
        ],
    )
    [candidate] = describe(db, ["OMIM:1"], present=["A", "B"], leave_out="PMID:1")
    assert (candidate.matched, candidate.hallmarks) == ((Match("Term B"),), ())
    [everything] = describe(db, ["OMIM:1"], present=["A", "B"])
    assert (everything.matched, everything.hallmarks) == ((Match("Term A"), Match("Term B")), ("Term C",))


def test_a_finding_the_disease_carries_only_through_its_parent_is_matched_via_the_parent(db: Connection) -> None:
    parents = {"E": (), "L": ("E",), "T": (), "M": ("T",)}
    load_terms(db, [Term(id=t, name=f"Term {t}", parents=p) for t, p in parents.items()])
    load_annotations(
        db,
        [
            Annotation(disease_id="OMIM:1", disease_name="D", term_id=t, frequency="", negated=False)
            for t in ("E", "T", "M")
        ],
    )
    [candidate] = describe(db, ["OMIM:1"], present=["L", "M"])
    assert candidate.matched == (Match("Term L", via="Term E"), Match("Term M"))


def test_a_finding_with_two_carried_parents_is_matched_via_the_first_by_name(db: Connection) -> None:
    parents = {"A": (), "B": (), "C": (), "D": (), "L": ("A", "B"), "M": ("D", "C")}
    load_terms(db, [Term(id=t, name=f"Term {t}", parents=p) for t, p in parents.items()])
    load_annotations(
        db,
        [
            Annotation(disease_id="OMIM:1", disease_name="D", term_id=t, frequency="", negated=False)
            for t in ("A", "B", "C", "D")
        ],
    )
    [candidate] = describe(db, ["OMIM:1"], present=["L", "M"])
    assert candidate.matched == (Match("Term L", via="Term A"), Match("Term M", via="Term C"))


def test_a_switched_off_finding_is_not_listed_as_a_feature_the_patient_does_not_report(db: Connection) -> None:
    load_terms(db, [Term(id=t, name=f"Term {t}", parents=()) for t in "ABC"])
    load_annotations(
        db,
        [Annotation(disease_id="OMIM:1", disease_name="D", term_id=t, frequency="", negated=False) for t in "ABC"],
    )
    [candidate] = describe(db, ["OMIM:1"], present=["A"], off=["B"])
    assert (candidate.matched, candidate.hallmarks) == ((Match("Term A"),), ("Term C",))


def test_a_finding_the_patient_does_not_have_counts_against_a_disease_that_lists_it(db: Connection) -> None:
    load_terms(db, [Term(id="A", name="Term A", parents=()), Term(id="B", name="Term B", parents=("A",))])
    load_terms(db, [Term(id=t, name=f"Term {t}", parents=()) for t in "CZ"])
    load_annotations(
        db,
        [Annotation(disease_id="OMIM:1", disease_name="D", term_id=t, frequency="", negated=False) for t in "BC"],
    )
    [candidate] = describe(db, ["OMIM:1"], present=["C"], absent=["A", "Z"])
    assert (candidate.against, candidate.hallmarks) == (("Term A",), ())
