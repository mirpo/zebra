"""Phenopacket Store zip parsing."""

import json
import zipfile
from pathlib import Path

from zebra.domain import Variant
from zebra.sources.phenopackets import read_cases

SNV = {
    "geneContext": {"symbol": "ESAM"},
    "vcfRecord": {"genomeAssembly": "hg38", "chrom": "chr11", "pos": "124762120", "ref": "A", "alt": "T"},
}
DELETION = {"geneContext": {"symbol": "ANKRD11"}, "structuralType": {"id": "SO:1000183"}}
PACKET = {
    "id": "P1",
    "metaData": {"externalReferences": [{"id": "DOI:10.1/x"}, {"id": "PMID:36996813"}]},
    "phenotypicFeatures": [{"type": {"id": "HP:0000001"}}, {"type": {"id": "HP:0000002"}, "excluded": True}],
    "interpretations": [
        {
            "diagnosis": {
                "disease": {"id": "OMIM:148050"},
                "genomicInterpretations": [
                    {"variantInterpretation": {"variationDescriptor": SNV}},
                    {"variantInterpretation": {"variationDescriptor": DELETION}},
                ],
            }
        }
    ],
}


def test_case_reads_its_paper_splits_terms_and_keeps_genes_of_variants_without_a_vcf_record(tmp_path: Path) -> None:
    path = tmp_path / "all_phenopackets.zip"
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("0.1.27/ESAM/P1.json", json.dumps(PACKET))
        archive.writestr("0.1.27/ESAM/README.md", "not a case")
    [case] = read_cases(path)
    assert case.id == "P1"
    assert case.paper == "PMID:36996813"
    assert case.present == ("HP:0000001",)
    assert case.excluded == ("HP:0000002",)
    assert case.disease_ids == ("OMIM:148050",)
    assert case.genes == ("ESAM", "ANKRD11")
    assert case.variants == (Variant(assembly="hg38", chrom="chr11", pos=124762120, ref="A", alt="T"),)
