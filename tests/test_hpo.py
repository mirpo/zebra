"""hp.obo parsing."""

from pathlib import Path

from zebra.sources.hpo import read_terms

OBO = """format-version: 1.2

[Term]
id: HP:0000002
name: Abnormality of body height
synonym: "Abnormal height" EXACT []
synonym: "Height problem" EXACT layperson [ORCID:1]
is_a: HP:0001507 ! Growth abnormality
is_a: HP:0030991 {xref="PMID:3972225"} ! Sclerosing cholangitis

[Term]
id: HP:0000003
name: Old term
is_obsolete: true
alt_id: HP:0000004 ! comment
replaced_by: HP:0000002 {source="x"}
replaced_by: HP:0000005

[Typedef]
id: part_of
name: part of
"""


def test_ids_drop_comments_and_qualifiers(tmp_path: Path) -> None:
    path = tmp_path / "hp.obo"
    path.write_text(OBO)
    terms = list(read_terms(path))
    assert [t.id for t in terms] == ["HP:0000002", "HP:0000003"]
    assert terms[0].parents == ("HP:0001507", "HP:0030991")
    assert terms[0].synonyms == ("Abnormal height", "Height problem")
    assert terms[1].obsolete
    assert terms[1].alt_ids == ("HP:0000004",)
    assert terms[1].replaced_by == ("HP:0000002", "HP:0000005")
