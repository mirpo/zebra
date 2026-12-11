"""Genes and the diseases they cause."""

from collections import defaultdict
from collections.abc import Iterable

from relate.connection import Connection

from zebra.domain import GeneAssociation
from zebra.graph.batch import edges, nodes


def load_genes(db: Connection, associations: Iterable[GeneAssociation]) -> None:
    """Load every gene as a Gene node, keyed by NCBI id because a few genes have no symbol.

    Each disease and gene pair gets one CAUSED_BY edge listing every association kind the source gives it.
    Diseases with no phenotype annotations are not in the graph, so their edges are skipped and their genes
    stay unlinked: a case can still point at them.
    """
    kinds: dict[tuple[str, str], dict[str, None]] = defaultdict(dict)
    symbol_by_ncbi: dict[str, str | None] = {}
    for a in associations:
        kinds[a.disease_id, a.ncbi_gene_id][a.kind] = None
        symbol_by_ncbi[a.ncbi_gene_id] = a.gene_symbol
    nodes(db, "Gene", "ncbi_gene_id", ({"ncbi_gene_id": n, "symbol": s} for n, s in symbol_by_ncbi.items()))
    rows = ({"start": d, "end": n, "props": {"kinds": list(k)}} for (d, n), k in kinds.items())
    edges(db, "CAUSED_BY", "Disease.id", "Gene.ncbi_gene_id", rows)
