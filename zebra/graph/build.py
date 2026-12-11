"""Build knowledge.rl (knowledge only) and benchmark.rl (knowledge plus the benchmark cases)."""

import shutil
from pathlib import Path

import relate
from relate.connection import Connection

from zebra.graph.cases import load_cases
from zebra.graph.diseases import load_annotations
from zebra.graph.genes import load_genes
from zebra.graph.terms import load_terms
from zebra.sources import genes, hpo, hpoa, phenopackets
from zebra.store import DATA


def build_knowledge(data: Path, store: Path) -> Connection:
    """Build a store from scratch out of the HPO files in data. It holds no Case nodes.

    HPO annotations can still come from the papers the cases were taken from; edges keep their references.
    """
    store.unlink(missing_ok=True)
    db = relate.connect(str(store))
    load_terms(db, hpo.read_terms(data / "hp.obo"))
    load_annotations(db, hpoa.read_annotations(data / "phenotype.hpoa"))
    load_genes(db, genes.read_gene_associations(data / "genes_to_disease.txt"))
    return db


def add_cases(data: Path, knowledge: Path, store: Path) -> Connection:
    """Copy a closed knowledge store to store, then load the Phenopacket Store cases into the copy."""
    shutil.copyfile(knowledge, store)
    db = relate.connect(str(store))
    load_cases(db, phenopackets.read_cases(data / "all_phenopackets.zip"), hpo.read_terms(data / "hp.obo"))
    return db


def counts(db: Connection) -> dict[str, int]:
    """Count nodes per label and edges per type."""
    node_rows = db.execute("MATCH (n) RETURN labels(n)[0] AS name, count(n) AS n")
    edge_rows = db.execute("MATCH ()-[e]->() RETURN type(e) AS name, count(e) AS n")
    return {row["name"]: row["n"] for row in [*node_rows, *edge_rows]}


def main() -> None:
    """Build both stores and print what each holds."""
    knowledge, benchmark = DATA / "knowledge.rl", DATA / "benchmark.rl"
    build_knowledge(DATA, knowledge).close()
    db = add_cases(DATA, knowledge, benchmark)
    for name, n in counts(db).items():
        print(f"{name:16} {n:>8,}")  # noqa: T201
    db.close()


if __name__ == "__main__":
    main()
