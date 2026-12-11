"""HPO terms and the IS_A hierarchy."""

from collections.abc import Iterable

from relate.connection import Connection

from zebra.domain import Term
from zebra.graph.batch import edges, nodes
from zebra.store import Graph


def load_terms(db: Connection, terms: Iterable[Term]) -> None:
    """Load live terms as Term nodes and their parents as IS_A edges. Obsolete terms are left out."""
    live = [t for t in terms if not t.obsolete]
    nodes(db, "Term", "id", (t.model_dump(mode="json", include={"id", "name", "synonyms", "alt_ids"}) for t in live))
    edges(db, "IS_A", "Term.id", "Term.id", ({"start": t.id, "end": parent} for t in live for parent in t.parents))


def neighbours(db: Graph, term_id: str) -> list[str]:
    """Return the ids of term_id's direct parents and children."""
    rows = db.execute("MATCH (:Term {id: $id})-[:IS_A]-(n:Term) RETURN DISTINCT n.id AS id", {"id": term_id})
    return [row["id"] for row in rows]
