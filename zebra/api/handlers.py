"""The pipeline step behind each endpoint, without HTTP."""

from dataclasses import asdict

from zebra import candidates, extract, queries, rerank
from zebra.api.types import (
    SYMBOL,
    Candidate,
    Extracted,
    Findings,
    PathData,
    PathRequest,
    PathRow,
    PathStep,
    Question,
    QuestionRequest,
    Questions,
    Quote,
    Ranked,
    Reranked,
    RerankRequest,
    Term,
    Text,
)
from zebra.limits import QUESTIONS, TOP
from zebra.llm import LLM
from zebra.paths import find_ways
from zebra.questions import most_even
from zebra.ranking import Ranker
from zebra.store import Graph


class UnknownDiseasesError(ValueError):
    """Disease ids the graph does not have."""

    def __init__(self, ids: list[str]) -> None:
        """Name the ids in the message."""
        super().__init__(f"unknown disease ids: {', '.join(ids)}")


def read(llm: LLM, index: extract.TermIndex, note: Text) -> Extracted:
    """Read the note into named findings with the words they came from, genes, and the statements no term fits."""
    text = note.text
    result = extract.extract(llm, index, text)

    def term(t: str, status: str) -> Term:
        spans = result.spans[t, status]
        return Term(id=t, name=index.names[t], quotes=[Quote(text=text[s:e], start=s, end=e) for s, e in spans])

    return Extracted(
        present=[term(t, "present") for t in result.present],
        absent=[term(t, "absent") for t in result.absent],
        genes=[g for g in result.genes if SYMBOL.fullmatch(g)],
        unmapped=[text[s:e] for s, e in result.unmapped_spans],
        valid=result.valid,
        seconds=sum(r.seconds for r in result.replies),
        patient=result.patient,
        family=result.family,
    )


def rank(db: Graph, ranker: Ranker, findings: Findings) -> Ranked:
    """Rank diseases by the findings and genes, and describe the top ones."""
    top = ranker.rank(findings.present, findings.absent, genes=findings.genes)[:TOP]
    described = candidates.describe(db, [d for d, _ in top], findings.present, absent=findings.absent)
    return Ranked(candidates=[Candidate(**asdict(c), score=s) for c, (_, s) in zip(described, top, strict=True)])


def reorder(db: Graph, llm: LLM, names: dict[str, str], request: RerankRequest) -> Reranked:
    """Let the model reorder the diseases, described from the graph, with the findings that are on.

    Unknown ids raise before any model call.
    """
    ids = request.disease_ids
    check_known(db, ids)
    named = (None if ts is None else [names.get(t, t) for t in ts] for ts in (request.present, request.absent))
    present, absent = named
    off = [names.get(t, t) for t in request.off]
    described = candidates.describe(db, ids, request.present or [], off=request.off)
    result = rerank.rerank(
        llm, request.text, described, present, absent, off=off, card=request.patient, genes=request.genes
    )
    return Reranked(order=result.order, valid=result.valid, seconds=result.reply.seconds if result.reply else 0)


def check_known(db: Graph, ids: list[str]) -> None:
    """Raise UnknownDiseasesError for disease ids the graph lacks."""
    known = queries.known_diseases(db, ids)
    if unknown := [i for i in ids if i not in known]:
        raise UnknownDiseasesError(unknown)


def questions(db: Graph, request: QuestionRequest) -> Questions:
    """Return the terms to ask about next: features of the top diseases that split them most evenly, up to five.

    The patient's terms, their ancestors, the questions already handled and terms every disease carries are left out.
    """
    diseases = request.disease_ids
    check_known(db, diseases)
    skip = queries.self_and_ancestors(db, [*request.present, *request.absent]) | set(request.asked)
    carriers = queries.carriers(db, diseases)
    names = {t: name for t, name in queries.feature_names(db, diseases).items() if t not in skip}
    chosen = most_even(carriers, names, len(diseases), QUESTIONS - len(request.asked))
    return Questions(questions=[Question(id=t, name=names[t], carriers=carriers[t]) for t in chosen])


def path(db: Graph, names: dict[str, str], request: PathRequest) -> PathData | None:
    """Return each present finding's shortest way to the disease, or None when none reaches it."""
    check_known(db, [request.disease_id])
    features = set(queries.feature_names(db, [request.disease_id]))
    children = queries.children_above_features(db, request.disease_id)
    ways = find_ways(request.present, children, {t: queries.parents(db, t) for t in request.present}, features)
    if not ways:
        return None
    return PathData(
        rows=[
            PathRow(finding=names[f], via=[PathStep(name=names[t], edge=e) for t, e in way]) for f, way in ways.items()
        ],
        unmatched=[names.get(f, f) for f in request.present if f not in ways],
    )
