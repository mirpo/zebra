"""Rank diseases for a patient's observed and excluded HPO terms."""

import math
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass

from zebra.queries import count_diseases, parents
from zebra.store import Graph

FREQUENCY_CLASSES = {
    "HP:0040280": 1.0,
    "HP:0040281": 0.9,
    "HP:0040282": 0.55,
    "HP:0040283": 0.17,
    "HP:0040284": 0.025,
    "HP:0040285": 0.0,
}
UNKNOWN_FREQUENCY = 0.5
PENALTY_SCALE = 0.1

MATCHES = (
    "MATCH (:Term {id: $id})<-[:IS_A*0..]-(:Term)<-[e:HAS_PHENOTYPE]-(d:Disease) "
    "RETURN d.id AS id, e.frequencies AS f, e.references AS r"
)

CAUSED_BY = "MATCH (:Gene {symbol: $symbol})<-[:CAUSED_BY]-(d:Disease) RETURN DISTINCT d.id AS id"


def frequency(value: str) -> float | None:
    """Read an HPOA frequency: an HPO frequency class, a fraction like 3/10 or a percentage like 25%."""
    if value in FREQUENCY_CLASSES:
        return FREQUENCY_CLASSES[value]
    if value.endswith("%"):
        return float(value[:-1]) / 100
    if "/" in value:
        part, whole = value.split("/")
        return int(part) / int(whole)
    return None


Evidence = tuple[float | None, frozenset[str]]


@dataclass(frozen=True)
class Stage:
    """Scoring choices the benchmark compares; the defaults are the production choices.

    omim_only keeps OMIM diseases and drops Orphanet and DECIPHER.
    parent_credit gives a disease lacking a patient's term the weight of the term's parent it carries.
    """

    omim_only: bool = True
    frequency_penalty: bool = True
    parent_credit: bool = True


class Ranker:
    """Score diseases by the information content of the patient's terms they carry.

    Each term's and gene's matches are cached, so ranking many patients queries each distinct one once.
    """

    def __init__(self, db: Graph) -> None:
        """Count the diseases once; a term's weight is log(diseases / diseases carrying it)."""
        self._db = db
        self._diseases = count_diseases(db)
        self._matches: dict[str, tuple[float, dict[str, Evidence]]] = {}
        self._genes: dict[str, tuple[float, list[str]]] = {}
        self._parents: dict[str, list[str]] = {}

    def rank(
        self,
        present: Iterable[str],
        absent: Iterable[str] = (),
        *,
        genes: Iterable[str] = (),
        leave_out: str | None = None,
        stage: Stage = Stage(),
    ) -> list[tuple[str, float]]:
        """Return (disease id, score) pairs, best first. Each absent term the disease carries costs its weight.

        With stage.frequency_penalty the cost is PENALTY_SCALE times how often the disease shows the term.
        A gene (symbol) counts like a term carried by the diseases it causes.
        leave_out names a reference, such as the paper a benchmark case comes from: evidence citing only it is ignored.
        """
        score: defaultdict[str, float] = defaultdict(float)
        for term in present:
            weight, diseases = self._evidence(term, leave_out)
            for disease in diseases:
                score[disease] += weight
            if stage.parent_credit:
                for disease, credit in self._parent_credit(term, diseases, leave_out).items():
                    score[disease] += credit
        for term in absent:
            weight, diseases = self._evidence(term, leave_out)
            for disease, (freq, _) in diseases.items():
                share = PENALTY_SCALE * (UNKNOWN_FREQUENCY if freq is None else freq) if stage.frequency_penalty else 1
                score[disease] -= weight * share
        for gene in genes:
            weight, caused = self._caused_by(gene)
            for disease in caused:
                score[disease] += weight
        kept = (d for d in score if not stage.omim_only or d.startswith("OMIM:"))
        return sorted(((d, score[d]) for d in kept), key=lambda pair: (-pair[1], pair[0]))

    def _weight(self, carriers: int) -> float:
        """Information content of a finding carried by this many diseases."""
        return math.log(self._diseases / carriers) if carriers else 0.0

    def _evidence(self, term: str, leave_out: str | None) -> tuple[float, dict[str, Evidence]]:
        """Return a term's weight and evidence as if diseases whose only reference is leave_out did not carry it."""
        weight, diseases = self._match(term)
        if leave_out is None:
            return weight, diseases
        only = frozenset({leave_out})
        kept = {d: e for d, e in diseases.items() if e[1] != only}
        return self._weight(len(kept)), kept

    def _parent_credit(self, term: str, carriers: dict[str, Evidence], leave_out: str | None) -> dict[str, float]:
        """Return the best parent weight for each disease that carries one of the term's parents but not the term."""
        if term not in self._parents:
            self._parents[term] = parents(self._db, term)
        credit: dict[str, float] = {}
        for parent in self._parents[term]:
            weight, diseases = self._evidence(parent, leave_out)
            for disease in diseases.keys() - carriers.keys():
                credit[disease] = max(credit.get(disease, 0.0), weight)
        return credit

    def _caused_by(self, symbol: str) -> tuple[float, list[str]]:
        """Weight of a gene, as for a term carried by the diseases it causes, and those diseases. Cached."""
        if symbol not in self._genes:
            caused = [r["id"] for r in self._db.execute(CAUSED_BY, {"symbol": symbol})]
            self._genes[symbol] = (self._weight(len(caused)), caused)
        return self._genes[symbol]

    def _match(self, term: str) -> tuple[float, dict[str, Evidence]]:
        """Weight of a term, and the evidence of each disease carrying it or a descendant."""
        if term not in self._matches:
            diseases: dict[str, Evidence] = {}
            for row in self._db.execute(MATCHES, {"id": term}):
                freq, refs = diseases.get(row["id"], (None, frozenset()))
                known = [f for f in [*map(frequency, row["f"]), freq] if f is not None]
                diseases[row["id"]] = (max(known, default=None), refs | set(row["r"]))
            self._matches[term] = (self._weight(len(diseases)), diseases)
        return self._matches[term]
