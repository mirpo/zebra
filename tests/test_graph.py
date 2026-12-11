"""Loading HPO into the graph."""

import pytest
from relate.connection import Connection

from zebra.domain import Annotation, Case, GeneAssociation, Term, Variant
from zebra.graph import batch
from zebra.graph.cases import load_cases
from zebra.graph.diseases import load_annotations
from zebra.graph.genes import load_genes
from zebra.graph.terms import load_terms, neighbours


def _term(term_id: str, *parents: str, **fields: object) -> Term:
    return Term(id=term_id, name=term_id, parents=parents, **fields)


def test_obsolete_terms_are_left_out(db: Connection) -> None:
    load_terms(db, [_term("A"), _term("X", obsolete=True)])
    assert list(db.execute("MATCH (t:Term {id: 'X'}) RETURN t.id AS id")) == []


def test_neighbours_are_the_direct_parents_and_children(db: Connection) -> None:
    load_terms(db, [_term("A"), _term("B", "A"), _term("C", "B"), _term("D", "C")])
    assert sorted(neighbours(db, "C")) == ["B", "D"]


def test_terms_keep_their_synonyms(db: Connection) -> None:
    load_terms(db, [_term("A", synonyms=("Fits",))])
    assert list(db.execute("MATCH (t:Term {id: 'A'}) RETURN t.synonyms AS s")) == [{"s": ["Fits"]}]


def _annotation(
    term_id: str, frequency: str = "", *, negated: bool = False, references: tuple[str, ...] = ()
) -> Annotation:
    return Annotation(
        disease_id="OMIM:1",
        disease_name="D",
        term_id=term_id,
        frequency=frequency,
        negated=negated,
        references=references,
    )


def test_one_edge_per_disease_and_term_keeps_frequencies_and_sources_and_negation_is_its_own_edge(
    db: Connection,
) -> None:
    load_terms(db, [_term("A"), _term("B")])
    first = _annotation("A", "1/2", references=("PMID:1",))
    second = _annotation("A", "2/2", references=("PMID:2", "PMID:2", "PMID:1"))
    load_annotations(db, [first, second, _annotation("B", negated=True)])
    rows = db.execute(
        "MATCH (d:Disease {id: 'OMIM:1'})-[r]->(t:Term) RETURN d.name AS name, type(r) AS kind, t.id AS term, "
        "r.frequencies AS frequencies, r.references AS references ORDER BY term"
    )
    assert list(rows) == [
        {
            "name": "D",
            "kind": "HAS_PHENOTYPE",
            "term": "A",
            "frequencies": ["1/2", "2/2"],
            "references": ["PMID:1", "PMID:2"],
        },
        {"name": "D", "kind": "LACKS_PHENOTYPE", "term": "B", "frequencies": [""], "references": []},
    ]


def test_gene_edges_keep_every_kind_and_genes_of_unknown_diseases_stay_as_unlinked_nodes(db: Connection) -> None:
    load_terms(db, [_term("A")])
    load_annotations(db, [_annotation("A")])
    gene = GeneAssociation(disease_id="OMIM:1", gene_symbol="ANKRD11", ncbi_gene_id="NCBIGene:29123", kind="MENDELIAN")
    polygenic = gene.model_copy(update={"kind": "POLYGENIC"})
    orphan = gene.model_copy(update={"disease_id": "OMIM:2", "ncbi_gene_id": "NCBIGene:2"})
    load_genes(db, [gene, gene, polygenic, orphan])
    rows = db.execute(
        "MATCH (d:Disease)-[r:CAUSED_BY]->(g:Gene) RETURN d.id AS disease, r.kinds AS kinds, g.symbol AS gene"
    )
    assert list(rows) == [{"disease": "OMIM:1", "kinds": ["MENDELIAN", "POLYGENIC"], "gene": "ANKRD11"}]
    genes = db.execute("MATCH (g:Gene) RETURN g.ncbi_gene_id AS id ORDER BY id")
    assert list(genes) == [{"id": "NCBIGene:2"}, {"id": "NCBIGene:29123"}]


def test_case_links_resolve_term_ids_and_the_case_keeps_unlinked_diagnoses_and_genes(db: Connection) -> None:
    terms = [_term("A", alt_ids=("A2",)), _term("B"), _term("OLD", obsolete=True, replaced_by=("B",))]
    load_terms(db, terms)
    load_annotations(db, [_annotation("A")])
    load_genes(db, [GeneAssociation(disease_id="OMIM:1", gene_symbol="G1", ncbi_gene_id="NCBIGene:1", kind="UNKNOWN")])
    variant = Variant(assembly="hg38", chrom="chr1", pos=10, ref="A", alt="T")
    case = Case(
        id="P1",
        paper="PMID:1",
        present=("A2",),
        excluded=("OLD",),
        disease_ids=("OMIM:1", "OMIM:9"),
        genes=("G1", "U2AF2"),
        variants=(variant, variant),
    )
    load_cases(db, [case], terms)
    rows = db.execute("MATCH (:Case {id: 'P1'})-[r]->(n) RETURN type(r) AS kind, coalesce(n.id, n.symbol) AS target")
    assert sorted((row["kind"], row["target"]) for row in rows) == [
        ("DIAGNOSED_WITH", "OMIM:1"),
        ("EXCLUDED", "B"),
        ("HAS_GENE", "G1"),
        ("HAS_VARIANT", "hg38:chr1:10:A>T"),
        ("OBSERVED", "A"),
    ]
    kept = db.execute("MATCH (c:Case {id: 'P1'}) RETURN c.paper AS paper, c.disease_ids AS diseases, c.genes AS genes")
    assert list(kept) == [{"paper": "PMID:1", "diseases": ["OMIM:1", "OMIM:9"], "genes": ["G1", "U2AF2"]}]


def test_write_sends_every_row_when_rows_span_several_batches(db: Connection, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(batch, "BATCH", 2)
    batch.write(db, "UNWIND $rows AS r CREATE (:Term {id: r.id})", ({"id": str(i)} for i in range(5)))
    assert list(db.execute("MATCH (t:Term) RETURN count(t) AS n")) == [{"n": 5}]


def test_genes_are_keyed_by_ncbi_id_so_genes_without_a_symbol_stay_apart(db: Connection) -> None:
    load_terms(db, [_term("A")])
    load_annotations(db, [_annotation("A")])
    unnamed = GeneAssociation(disease_id="OMIM:1", gene_symbol="-", ncbi_gene_id="NCBIGene:1", kind="MENDELIAN")
    load_genes(db, [unnamed, unnamed.model_copy(update={"ncbi_gene_id": "NCBIGene:2"})])
    rows = db.execute("MATCH (:Disease)-[:CAUSED_BY]->(g:Gene) RETURN g.ncbi_gene_id AS id ORDER BY id")
    assert list(rows) == [{"id": "NCBIGene:1"}, {"id": "NCBIGene:2"}]


def test_case_terms_follow_replacement_chains_and_a_loop_is_dropped(db: Connection) -> None:
    terms = [
        _term("LIVE"),
        _term("OLD2", obsolete=True, replaced_by=("LIVE",)),
        _term("OLD1", obsolete=True, replaced_by=("OLD2",)),
        _term("LOOP1", obsolete=True, replaced_by=("LOOP2",)),
        _term("LOOP2", obsolete=True, replaced_by=("LOOP1",)),
    ]
    load_terms(db, terms)
    case = Case(id="P1", present=("OLD1", "LOOP1"), excluded=(), disease_ids=(), genes=(), variants=())
    load_cases(db, [case], terms)
    rows = db.execute("MATCH (:Case {id: 'P1'})-[:OBSERVED]->(t:Term) RETURN t.id AS id")
    assert list(rows) == [{"id": "LIVE"}]
