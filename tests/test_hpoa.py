"""phenotype.hpoa parsing."""

from pathlib import Path

from zebra.sources.hpoa import read_annotations

HEADER = "#version: 2026-09-02\ndatabase_id\tdisease_name\tqualifier\thpo_id\treference\tevidence\tonset\tfrequency\tsex\tmodifier\taspect\tbiocuration\n"  # noqa: E501
ROWS = [
    ["OMIM:1", "D", "", "HP:0000001", "", "PCS", "", "1/2", "", "", "P", ""],
    ["OMIM:1", "D", "NOT", "HP:0000002", "", "PCS", "", "", "", "", "P", ""],
    ["OMIM:1", "D", "", "HP:0000003", "", "PCS", "", "0/7", "", "", "P", ""],
    ["OMIM:1", "D", "", "HP:0000006", "", "PCS", "", "", "", "", "I", ""],
]


def test_not_and_zero_frequency_are_negated_and_non_phenotype_rows_skipped(tmp_path: Path) -> None:
    path = tmp_path / "phenotype.hpoa"
    path.write_text(HEADER + "".join("\t".join(row) + "\n" for row in ROWS))
    negated = {a.term_id: a.negated for a in read_annotations(path)}
    assert negated == {"HP:0000001": False, "HP:0000002": True, "HP:0000003": True}


def test_references_are_split_on_semicolons(tmp_path: Path) -> None:
    path = tmp_path / "phenotype.hpoa"
    path.write_text(HEADER + "OMIM:1\tD\t\tHP:0000001\tPMID:31675180;OMIM:619340\tPCS\t\t\t\t\tP\t\n")
    [annotation] = read_annotations(path)
    assert annotation.references == ("PMID:31675180", "OMIM:619340")
