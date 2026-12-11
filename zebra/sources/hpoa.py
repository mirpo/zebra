"""Parse phenotype.hpoa into disease annotations."""

import csv
from collections.abc import Iterator
from pathlib import Path

from zebra.domain import Annotation

PHENOTYPE_ASPECT = "P"


def read_annotations(path: Path) -> Iterator[Annotation]:
    """Yield the phenotype rows (aspect P). Inheritance, onset and modifier rows are skipped."""
    with path.open(encoding="utf-8") as lines:
        header = (line for line in lines if not line.startswith("#"))
        for row in csv.DictReader(header, delimiter="\t"):
            if row["aspect"] != PHENOTYPE_ASPECT:
                continue
            yield Annotation(
                disease_id=row["database_id"],
                disease_name=row["disease_name"],
                term_id=row["hpo_id"],
                frequency=row["frequency"],
                negated=row["qualifier"] == "NOT" or row["frequency"].startswith("0/"),
                references=tuple(r for r in row["reference"].split(";") if r),
            )
