"""Let the LLM reorder the graph's top candidates.

The graph supplies the facts per candidate; the model judges fit and answers with the full order. The schema allows
only candidate ids, and a reply that repeats or leaves out ids is repaired in the graph's order, so a bad reply can
only cost order, never drop or invent a disease.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Annotated, Literal

from pydantic import Field, create_model

from zebra.candidates import Candidate
from zebra.extract import Patient
from zebra.llm import COMPACT_JSON, LLM, Reply, parse

SYSTEM = (
    "You are a clinical geneticist reviewing rare disease candidates that a phenotype graph ranked for a patient. "
    "Judge each candidate only on the patient description and the facts listed for it. "
)
ALL_OFF = (
    "The doctor confirmed no findings: the ones read from the note are switched off, "
    "so do not take them as confirmed.\n\n"
)


@dataclass(frozen=True)
class Reranked:
    """The new order and whether the reply could be read."""

    order: list[str]
    valid: bool
    reply: Reply | None = None


def rerank(  # noqa: PLR0913 - the findings are three views of one patient state
    llm: LLM,
    patient: str,
    candidates: list[Candidate],
    present: Sequence[str] | None = None,
    absent: Sequence[str] | None = None,
    *,
    off: Sequence[str] = (),
    card: Patient | None = None,
    genes: Sequence[str] = (),
) -> Reranked:
    """Reorder candidates, given best first, with the LLM.

    present and absent name the findings the doctor confirmed; the prompt tells the model they win over the note.
    Omitted, as in the benchmark, the prompt has no findings; both empty, it says the note's findings are switched off.
    off names the findings the doctor switched off, which the note still mentions. card and genes become one
    details line after the note; with neither, there is no line, so the benchmark's request is as before.
    """
    if not candidates:
        return Reranked([], valid=True)
    ids = [c.id for c in candidates]
    if present or absent:
        findings = (
            "Findings the doctor confirmed; they win where the note differs:\n"
            f"Present: {', '.join(present or []) or 'none'}\nAbsent: {', '.join(absent or []) or 'none'}\n\n"
        )
    elif present is None and absent is None:
        findings = ""
    else:
        findings = ALL_OFF
    if off:
        findings += (
            f"The doctor switched these findings off: do not count them, "
            f"even where the note mentions them: {', '.join(off)}.\n\n"
        )
    head = f"Patient:\n{patient}\n\n{_details(card, genes)}{findings}"
    user = f"{head}Candidates, as the graph ranked them:\n" + "\n".join(map(_describe, candidates))
    full_order = Annotated[list[Literal[tuple(ids)]], Field(min_length=len(ids), max_length=len(ids))]  # type: ignore[valid-type]
    schema = create_model("Order", order=(full_order, ...))
    reply = llm.call(SYSTEM + COMPACT_JSON, user, schema)
    answer = parse(reply, schema)
    return Reranked(_complete(answer.order if answer else [], ids), valid=answer is not None, reply=reply)


def _details(card: Patient | None, genes: Sequence[str]) -> str:
    parts = []
    if card:
        if card.age_years is not None:
            parts.append(f"age {card.age_years:g}")
        if card.sex != "unknown":
            parts.append(card.sex)
        if card.onset_age_years is not None:
            parts.append(f"problems began at age {card.onset_age_years:g}")
    if genes:
        parts.append(f"gene result: {', '.join(genes)}")
    return f"Patient details: {', '.join(parts)}.\n\n" if parts else ""


def _describe(c: Candidate) -> str:
    direct = [m.name for m in c.matched if m.via is None]
    return (
        f"- {c.id} {c.name}. Patient findings it explains: {', '.join(direct) or 'none'}. "
        f"Its main features the patient does not report: {', '.join(c.hallmarks) or 'none listed'}. "
        f"Genes: {', '.join(c.genes) or 'none listed'}."
    )


def _complete(order: list[str], ids: list[str]) -> list[str]:
    """Keep the first mention of each candidate, then append the ones left out in the graph's order."""
    kept = list(dict.fromkeys(i for i in order if i in ids))
    return kept + [i for i in ids if i not in kept]
