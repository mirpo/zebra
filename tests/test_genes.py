"""genes_to_disease.txt parsing."""

from pathlib import Path

from zebra.domain import GeneAssociation
from zebra.sources.genes import read_gene_associations

TEXT = """ncbi_gene_id\tgene_symbol\tassociation_type\tdisease_id\tsource
NCBIGene:64170\tCARD9\tMENDELIAN\tOMIM:212050\tftp://ftp.ncbi.nlm.nih.gov/gene/DATA/mim2gene_medgen
"""


def test_each_column_lands_in_its_field(tmp_path: Path) -> None:
    path = tmp_path / "genes_to_disease.txt"
    path.write_text(TEXT)
    assert list(read_gene_associations(path)) == [
        GeneAssociation(disease_id="OMIM:212050", gene_symbol="CARD9", ncbi_gene_id="NCBIGene:64170", kind="MENDELIAN")
    ]


def test_a_gene_without_a_symbol_gets_none_not_a_dash(tmp_path: Path) -> None:
    path = tmp_path / "genes_to_disease.txt"
    path.write_text(TEXT.splitlines()[0] + "\nNCBIGene:105259599\t-\tMENDELIAN\tOMIM:180860\tx\n")
    [gene] = read_gene_associations(path)
    assert gene.gene_symbol is None
