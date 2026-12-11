"""Request and response bodies of the REST API."""

import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, FiniteFloat

from zebra.extract import Patient, Relative
from zebra.limits import FAMILY, MAX_FINDINGS, QUESTIONS, STATEMENTS, TOP
from zebra.paths import Edge

Note = Annotated[str, Field(min_length=1, max_length=20_000, pattern=r"\S")]
Name = Annotated[str, Field(min_length=1, max_length=300)]
HpoId = Annotated[str, Field(pattern=r"^HP:\d{7}$")]
OmimId = Annotated[str, Field(pattern=r"^OMIM:\d{6}$")]
SYMBOL = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,29}$")
Symbol = Annotated[str, Field(pattern=SYMBOL.pattern)]
CaseId = Annotated[str, Field(pattern=r"^[0-9a-f]{32}$")]
Unique = AfterValidator(lambda ids: list(dict.fromkeys(ids)))
Ids = Annotated[list[HpoId], Field(max_length=MAX_FINDINGS + QUESTIONS), Unique]
Genes = Annotated[list[Symbol], Field(max_length=MAX_FINDINGS), Unique]
OffId = Annotated[str, Field(pattern=rf"^(?:(?:(?:present|absent|answer):)?HP:\d{{7}}|gene:{SYMBOL.pattern[1:-1]})$")]


def _with_status(ids: list[str]) -> list[str]:
    """Return the off rows with their status. A bare id, as older cases saved it, is off in both lists."""
    keyed = ("present:", "absent:", "answer:", "gene:")
    rows = [k for i in ids for k in ([i] if i.startswith(keyed) else [f"present:{i}", f"absent:{i}"])]
    if len(rows) > 2 * MAX_FINDINGS:
        msg = f"at most {2 * MAX_FINDINGS} off rows"
        raise ValueError(msg)
    return rows


OffIds = Annotated[list[OffId], AfterValidator(_with_status), Unique]
DiseaseIds = Annotated[list[OmimId], Field(min_length=1, max_length=TOP), Unique]


class Text(BaseModel):
    """A clinical note."""

    text: Note


class Quote(BaseModel):
    """Words of the note: note[start:end] is text. start and end count code points, as Python indexes a str.

    JavaScript strings index UTF-16 units, so the UI converts them before it slices the note.
    """

    text: Name
    start: Annotated[int, Field(ge=0)]
    end: Annotated[int, Field(ge=1)]


class Term(BaseModel):
    """An HPO term, with the words of the note it was read from."""

    id: HpoId
    name: Name
    quotes: Annotated[list[Quote], Field(max_length=STATEMENTS)] = []


class Extracted(BaseModel):
    """The note's findings and genes, the statements that mapped to no term, and whether every reply was read."""

    present: Annotated[list[Term], Field(max_length=MAX_FINDINGS)]
    absent: Annotated[list[Term], Field(max_length=MAX_FINDINGS)]
    genes: Genes
    unmapped: Annotated[list[Name], Field(max_length=STATEMENTS)]
    valid: bool
    seconds: Annotated[FiniteFloat, Field(ge=0)]
    patient: Patient | None = None
    family: Annotated[list[Relative], Field(max_length=FAMILY)] = []


class Findings(BaseModel):
    """Term ids and gene symbols, as extract returns them."""

    present: Ids = []
    absent: Ids = []
    genes: Genes = []


class Match(BaseModel):
    """A patient finding a disease explains; via names the finding's parent term the disease carries instead."""

    name: Name
    via: Name | None = None


class Candidate(BaseModel):
    """A ranked disease with the graph facts behind it."""

    id: OmimId
    name: Name
    score: FiniteFloat
    matched: Annotated[list[Match], Field(max_length=MAX_FINDINGS + QUESTIONS)]
    hallmarks: Annotated[list[Name], Field(max_length=10)]
    genes: Annotated[list[Symbol], Field(max_length=100)]
    against: Annotated[list[Name], Field(max_length=MAX_FINDINGS + QUESTIONS)] = []


class Ranked(BaseModel):
    """The top diseases, best first."""

    candidates: Annotated[list[Candidate], Field(max_length=TOP)]


class RerankRequest(BaseModel):
    """The note, the findings that are on and the diseases to reorder. The findings win where the note differs.

    Omitted findings leave them out of the prompt; empty lists say the doctor switched every finding off. off names
    the findings and genes switched off, so the note's mention of them doesn't count. patient and genes (those on)
    give the model a details line.
    """

    text: Note
    present: Ids | None = None
    absent: Ids | None = None
    off: Annotated[list[HpoId | Symbol], Field(max_length=2 * MAX_FINDINGS + QUESTIONS), Unique] = []
    disease_ids: DiseaseIds
    patient: Patient | None = None
    genes: Genes = []


class Reranked(BaseModel):
    """The model's order, and whether its reply could be read; an unreadable reply keeps the graph's order."""

    order: list[OmimId]
    valid: bool
    seconds: Annotated[FiniteFloat, Field(ge=0)]


class Health(BaseModel):
    """How many diseases the graph has, and whether the model server answers."""

    diseases: int
    model: Literal["ready", "down"]


class QuestionRequest(Findings):
    """The findings, the graph's top diseases, and every question already handled, skips included."""

    disease_ids: DiseaseIds
    asked: Ids = []


class Question(BaseModel):
    """A term to ask about, and how many of the top diseases carry it."""

    id: HpoId
    name: Name
    carriers: Annotated[int, Field(ge=1, le=TOP)]


class Questions(BaseModel):
    """The open questions out of five, the most even split first."""

    questions: Annotated[list[Question], Field(max_length=QUESTIONS)]


class PathRequest(BaseModel):
    """The present findings and one disease."""

    present: Ids
    disease_id: OmimId


class PathStep(BaseModel):
    """A term on the way. edge "up": the node before is a kind of this term; "down": this term is a kind of it."""

    name: Name
    edge: Edge


class PathRow(BaseModel):
    """One finding's way to the disease; via is empty when the disease carries the finding itself."""

    finding: Name
    via: list[PathStep]


class PathData(BaseModel):
    """A row per finding that reaches the disease, and the names of those that do not."""

    rows: Annotated[list[PathRow], Field(min_length=1)]
    unmatched: list[Name]


class Answer(BaseModel):
    """The doctor's answer to a question."""

    id: HpoId
    name: Name
    answer: Literal["yes", "no", "skip"]


class CaseIn(BaseModel):
    """A case as the workbench saves it: no id creates one, an id updates that case."""

    model_config = ConfigDict(serialize_by_alias=True)

    id: CaseId | None = None
    note: Note
    extracted: Extracted | None
    off_ids: Annotated[OffIds, Field(alias="offIds")]
    answers: Annotated[list[Answer], Field(max_length=QUESTIONS)]
    ranked: Annotated[list[Candidate], Field(max_length=TOP)] | None
    ai: Annotated[list[OmimId], Field(max_length=TOP)] | None
    questions: Annotated[list[Question], Field(max_length=QUESTIONS)]


class Case(CaseIn):
    """A saved case and when it was last saved."""

    id: CaseId
    saved: datetime


class CaseSummary(BaseModel):
    """What the start page lists of a case: age group, when it was saved, findings on, the note's start, top disease."""

    id: CaseId
    title: str
    saved: datetime
    findings: int
    note: str
    top: str
