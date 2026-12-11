"""Building the knowledge and benchmark stores from source files."""

import json
import zipfile
from pathlib import Path

import pytest
import relate

from zebra.graph.build import add_cases, build_knowledge, counts

OBO = "[Term]\nid: HP:0000001\nname: All\n\n[Term]\nid: HP:0000002\nname: Seizure\nis_a: HP:0000001 ! All\n"
HPOA = (
    "database_id\tdisease_name\tqualifier\thpo_id\treference\tevidence\tonset\tfrequency\tsex\tmodifier\taspect\tbiocuration\n"
    "OMIM:1\tD\t\tHP:0000002\t\tPCS\t\t\t\t\tP\t\n"
)
GENES = "ncbi_gene_id\tgene_symbol\tassociation_type\tdisease_id\tsource\nNCBIGene:1\tG1\tMENDELIAN\tOMIM:1\tx\n"
PACKET = {
    "id": "P1",
    "phenotypicFeatures": [{"type": {"id": "HP:0000002"}}],
    "interpretations": [{"diagnosis": {"disease": {"id": "OMIM:1"}}}],
}


@pytest.fixture
def data(tmp_path: Path) -> Path:
    (tmp_path / "hp.obo").write_text(OBO)
    (tmp_path / "phenotype.hpoa").write_text(HPOA)
    (tmp_path / "genes_to_disease.txt").write_text(GENES)
    with zipfile.ZipFile(tmp_path / "all_phenopackets.zip", "w") as archive:
        archive.writestr("P1.json", json.dumps(PACKET))
    return tmp_path


KNOWLEDGE = {"Term": 2, "Disease": 1, "Gene": 1, "IS_A": 1, "HAS_PHENOTYPE": 1, "CAUSED_BY": 1}


def test_knowledge_store_has_no_cases_and_a_rebuild_starts_from_scratch(data: Path, tmp_path: Path) -> None:
    build_knowledge(data, tmp_path / "knowledge.rl").close()
    assert counts(build_knowledge(data, tmp_path / "knowledge.rl")) == KNOWLEDGE


def test_benchmark_store_is_the_knowledge_plus_cases_and_leaves_the_knowledge_untouched(
    data: Path, tmp_path: Path
) -> None:
    knowledge = tmp_path / "knowledge.rl"
    build_knowledge(data, knowledge).close()
    benchmark = add_cases(data, knowledge, tmp_path / "benchmark.rl")
    assert counts(benchmark) == KNOWLEDGE | {"Case": 1, "OBSERVED": 1, "DIAGNOSED_WITH": 1}
    benchmark.close()
    assert counts(relate.connect(str(knowledge))) == KNOWLEDGE
