"""Parse the Phenopacket Store release zip into cases."""

import json
import zipfile
from collections.abc import Iterator
from pathlib import Path
from typing import Any

from zebra.domain import Case, Variant


def read_cases(path: Path) -> Iterator[Case]:
    """Yield one case per phenopacket JSON file in the zip."""
    with zipfile.ZipFile(path) as archive:
        for name in archive.namelist():
            if name.endswith(".json"):
                yield _case(json.loads(archive.read(name)))


def _case(packet: dict[str, Any]) -> Case:
    features = packet.get("phenotypicFeatures", [])
    diagnoses = [i["diagnosis"] for i in packet.get("interpretations", []) if "diagnosis" in i]
    descriptors = [
        g["variantInterpretation"]["variationDescriptor"]
        for d in diagnoses
        for g in d.get("genomicInterpretations", [])
        if "variantInterpretation" in g
    ]
    references = packet.get("metaData", {}).get("externalReferences", [])
    return Case(
        id=packet["id"],
        paper=next((r["id"] for r in references if r.get("id", "").startswith("PMID:")), None),
        present=tuple(f["type"]["id"] for f in features if not f.get("excluded")),
        excluded=tuple(f["type"]["id"] for f in features if f.get("excluded")),
        disease_ids=tuple(d["disease"]["id"] for d in diagnoses),
        genes=tuple(dict.fromkeys(v["geneContext"]["symbol"] for v in descriptors if "geneContext" in v)),
        variants=tuple(_variant(v["vcfRecord"]) for v in descriptors if "vcfRecord" in v),
    )


def _variant(record: dict[str, Any]) -> Variant:
    return Variant(
        assembly=record["genomeAssembly"],
        chrom=record["chrom"],
        pos=int(record["pos"]),
        ref=record["ref"],
        alt=record["alt"],
    )
