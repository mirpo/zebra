"""Parse HPO's genes_to_disease.txt into gene associations."""

import csv
from collections.abc import Iterator
from pathlib import Path

from zebra.domain import GeneAssociation


def read_gene_associations(path: Path) -> Iterator[GeneAssociation]:
    """Yield one association per row. Diseases are OMIM or ORPHA ids."""
    with path.open(encoding="utf-8") as lines:
        for row in csv.DictReader(lines, delimiter="\t"):
            yield GeneAssociation(
                disease_id=row["disease_id"],
                gene_symbol=None if row["gene_symbol"] == "-" else row["gene_symbol"],
                ncbi_gene_id=row["ncbi_gene_id"],
                kind=row["association_type"],
            )
