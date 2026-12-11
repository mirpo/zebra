"""Read a clinical note into HPO findings and genes.

The schema has reasoning fields per statement (negation cue, plain meaning) before the findings. The model names
each finding; the graph decides the term. An exact name or synonym match is taken as is. Other labels go to one
pick call. It chooses among graph candidates, which are lexical hits on the label and the statement's plain meaning
plus the neighbours of the model's guessed id, or answers NONE. Findings whose quote is not in the note go to
unmapped; genes whose quote is not in the note are dropped.
"""

import math
import re
from collections import Counter
from dataclasses import dataclass, field
from typing import Annotated, Any, Literal

from pydantic import BaseModel, Field, FiniteFloat, create_model

from zebra.graph.terms import neighbours
from zebra.limits import FAMILY, FINDINGS_PER_STATEMENT, STATEMENTS
from zebra.llm import COMPACT_JSON, LLM, Reply, parse
from zebra.store import Graph

SYSTEM = (
    "You extract clinical findings from a clinical note for a rare disease work-up. "
    "Split the note into statements, one clinical claim each. For each statement copy the exact text verbatim "
    "as `quote`, then list the findings it expresses as Human Phenotype Ontology terms: `hpo_label` is the official "
    "HPO term name, `hpo_id` is its HP:nnnnnnn id, `status` is `absent` when the finding is negated or not observed, "
    "otherwise `present`. A normal result is the abnormal term with status `absent`: normal blood pressure is "
    "Hypertension, absent. Behaviour counts as a finding. Extract genetic variants with gene symbol, the HGVS c. "
    "notation exactly as written, and zygosity. Only extract what is stated. Do not diagnose. "
    "Fill `patient` first: `quote` is the text that gives age or sex, `age_years` is the patient's age now as a "
    "number (months divided by 12, null when not stated; an age at which something happened is not the age now), "
    "`sex` is male or female when the note says so (boy, girl, man, woman, son, daughter, he, she), otherwise "
    "unknown, `onset_age_years` is the age when the problems began (since birth or newborn is 0, since his forties "
    "is 40, at 6 months is 0.5), null when not stated, `consanguinity` is yes when the parents are related, no when "
    "they are said to be unrelated, otherwise unknown. "
    "Each statement has `about`: patient for the patient's own findings, relative for anything about a family "
    "member, demographics for age, sex or the parents being related, genetics for a gene test result. Only patient "
    "statements have findings; the others have none. Age, sex and family history are never findings. "
    "Put every relative in `family_history`: `relation` is what the relative is to the patient (when a parent "
    "writes, their sister is the patient's aunt), `side` is maternal or paternal for grandparents, aunts, uncles "
    "and cousins, otherwise unknown, `same_as_patient` is true when the note says the relative has the same problem. "
    "When one sentence gives both age or family context and a patient finding, quote the patient finding as its "
    "own patient statement. Keep its onset words in that quote. "
    "Each variant has `whose`: relative only when the note says that relative was tested or carries the variant "
    "(her mother tested positive, his sister carries it); not tested when the gene is only planned or suspected; "
    "otherwise patient. A test result the note gives to no one is the patient's, even right after a relative is "
    "mentioned. "
    "A gene result without a named variant is still a variant: leave hgvs_c and zygosity empty and quote the "
    "words that give the result (her COL1A1 test was positive). "
    "`age_years` is how old the patient is now (I'm 30, now she is 9, our 4-year-old, a 22-year-old man). When the "
    "only age in the note is when something happened (lost words at 14 months), age_years is null and that age is "
    "the onset. "
    "`onset_age_years` is the age the first problem began; read every timing word: from birth, newborn, congenital "
    "or as a baby is 0; at 14 months is 1.2; since her teens is 13; since his twenties is 20; as a toddler is 1; in "
    "childhood with no age is null. "
)
PICK_SYSTEM = (
    "For each numbered clinical finding pick the Human Phenotype Ontology term from its candidate list that "
    "means the same thing as the finding in its quote. Prefer the most specific term that is still correct; a "
    "correct broader term is better than NONE. Answer NONE only if no candidate is correct, or if the quote "
    "does not describe the patient's body, mind or behaviour. A finding marked absent is named by the abnormal term "
    "even though its quote says it is normal or missing: no hair loss is Alopecia. "
    "Write compact JSON on a single line."
)
CANDIDATES = 15
LEXICAL = 8
MEANING = 5
TERMS = "MATCH (t:Term) RETURN t.id AS id, t.name AS name, t.synonyms AS synonyms"


class Finding(BaseModel):
    """One HPO finding as the model names it."""

    hpo_label: Annotated[str, Field(max_length=120)]
    hpo_id: Annotated[str, Field(max_length=12)]
    status: Literal["present", "absent"]


class GeneVariant(BaseModel):
    """A variant as written in the note."""

    gene: Annotated[str, Field(max_length=20)]
    hgvs_c: Annotated[str, Field(max_length=60)]
    zygosity: Annotated[str, Field(max_length=30)]
    quote: Annotated[str, Field(max_length=300)]
    whose: Literal["patient", "relative", "not tested"]


class StatementSgr(BaseModel):
    """A quoted claim with reasoning fields before its findings. Field order is the reasoning order."""

    quote: Annotated[str, Field(max_length=300)]
    about: Literal["patient", "relative", "demographics", "genetics"]
    negation_cue: Annotated[str, Field(max_length=60)]
    plain_meaning: Annotated[str, Field(max_length=200)]
    findings: Annotated[list[Finding], Field(max_length=FINDINGS_PER_STATEMENT)]


Age = Annotated[FiniteFloat, Field(ge=0)]


class Patient(BaseModel):
    """Who the patient is, as the note says."""

    quote: Annotated[str, Field(max_length=200)]
    age_years: Age | None
    sex: Literal["male", "female", "unknown"]
    onset_age_years: Age | None
    consanguinity: Literal["yes", "no", "unknown"]


class Relative(BaseModel):
    """A relative the note mentions."""

    quote: Annotated[str, Field(max_length=300)]
    relation: Literal[
        "mother",
        "father",
        "sister",
        "brother",
        "son",
        "daughter",
        "grandmother",
        "grandfather",
        "aunt",
        "uncle",
        "cousin",
        "niece",
        "nephew",
        "other",
    ]
    side: Literal["maternal", "paternal", "unknown"]
    condition: Annotated[str, Field(max_length=120)]
    same_as_patient: bool
    age_years: Age | None


class NoteSgr(BaseModel):
    """The sgr reply."""

    patient: Patient
    statements: Annotated[list[StatementSgr], Field(max_length=STATEMENTS)]
    variants: Annotated[list[GeneVariant], Field(max_length=4)]
    family_history: Annotated[list[Relative], Field(max_length=FAMILY)]


@dataclass
class Extraction:
    """Term ids by status, gene symbols, labels no term was found for, and whether every reply could be read.

    spans maps each (term, status) to the (start, end) of the statements it came from; unmapped_spans are the
    patient statements in the note that gave no term, leaving out gene statements. Statements about relatives, age
    or sex, or a gene result give no findings; patient and family carry what they say.
    """

    present: list[str] = field(default_factory=list)
    absent: list[str] = field(default_factory=list)
    genes: list[str] = field(default_factory=list)
    unmapped: list[str] = field(default_factory=list)
    spans: dict[tuple[str, str], list[tuple[int, int]]] = field(default_factory=dict)
    unmapped_spans: list[tuple[int, int]] = field(default_factory=list)
    valid: bool = True
    replies: list[Reply] = field(default_factory=list)
    patient: Patient | None = None
    family: list[Relative] = field(default_factory=list)


def _norm(text: str) -> str:
    return " ".join(re.findall(r"[a-z0-9]+", text.lower()))


class TermIndex:
    """HPO names and synonyms from the graph: exact lookup, token lookup and IS_A neighbours."""

    def __init__(self, db: Graph) -> None:
        """Read every term once."""
        self.db = db
        self.names: dict[str, str] = {}
        self.exact: dict[str, str] = {}
        self.postings: dict[str, set[str]] = {}
        for row in db.execute(TERMS):
            self.names[row["id"]] = row["name"]
            self.exact[_norm(row["name"])] = row["id"]
            for label in [row["name"], *(row["synonyms"] or [])]:
                self.exact.setdefault(_norm(label), row["id"])
                for token in _norm(label).split():
                    self.postings.setdefault(token, set()).add(row["id"])

    def lookup(self, label: str, k: int) -> list[str]:
        """Return the k terms sharing the most informative tokens with label."""
        scores: Counter[str] = Counter()
        for token in set(_norm(label).split()):
            for term in self.postings.get(token, ()):
                scores[term] += math.log(len(self.names) / len(self.postings[token]))
        return [t for t, _ in sorted(scores.items(), key=lambda s: (-s[1], s[0]))[:k]]

    def neighbourhood(self, term_id: str) -> list[str]:
        """Return term_id, when it exists, and its parents and children."""
        if term_id not in self.names:
            return []
        return [term_id, *sorted(neighbours(self.db, term_id))]


def extract(llm: LLM, index: TermIndex, text: str) -> Extraction:
    """Read text into findings mapped to graph terms."""
    reply = llm.call(SYSTEM + COMPACT_JSON, text, NoteSgr)
    note = parse(reply, NoteSgr)
    result = Extraction(replies=[reply])
    if note is None:
        result.valid = False
        return result
    own = [v for v in note.variants if v.whose == "patient" and v.quote.strip() and v.quote in text]
    result.genes = list(dict.fromkeys(v.gene for v in own))
    result.patient, result.family = note.patient, note.family_history
    mapped, misses, statement_spans, cursor = [], [], [], 0
    for statement in note.statements:
        about_patient = statement.about == "patient"
        if not statement.quote.strip() or statement.quote not in text:
            if about_patient:
                result.unmapped += [f.hpo_label for f in statement.findings]
            continue
        start = text.find(statement.quote, cursor)
        start = text.find(statement.quote) if start < 0 else start
        span = (start, start + len(statement.quote))
        cursor = span[1]
        if not about_patient:
            continue
        statement_spans.append(span)
        for finding in statement.findings:
            if term := index.exact.get(_norm(finding.hpo_label)):
                mapped.append((term, finding.status, span))
            else:
                misses.append((finding, span, statement))
    mapped += _pick(llm, index, misses, result)
    result.present = list(dict.fromkeys(t for t, s, _ in mapped if s == "present"))
    result.absent = list(dict.fromkeys(t for t, s, _ in mapped if s == "absent"))
    for term, status, span in mapped:
        if span not in (spans := result.spans.setdefault((term, status), [])):
            spans.append(span)
    gave_terms = {span for _, _, span in mapped}
    variant_quotes = {v.quote for v in note.variants}
    result.unmapped_spans = list(
        dict.fromkeys(s for s in statement_spans if s not in gave_terms and text[s[0] : s[1]] not in variant_quotes)
    )
    return result


def _pick(
    llm: LLM, index: TermIndex, misses: list[tuple[Finding, tuple[int, int], StatementSgr]], result: Extraction
) -> list[tuple[str, str, tuple[int, int]]]:
    """Let the model choose a graph term for each missed label; NONE and unreadable replies become unmapped.

    Candidates are lexical hits on the label and on the statement's plain meaning, plus the guessed id's
    neighbours; the model sees each label with its quote and status. Return (term, status, span) for each label a
    term was picked for.
    """
    asked: list[tuple[Finding, tuple[int, int], StatementSgr, list[str]]] = []
    for finding, span, statement in misses:
        meaning = index.lookup(statement.plain_meaning or statement.quote, MEANING)
        found = index.lookup(finding.hpo_label, LEXICAL) + meaning + index.neighbourhood(finding.hpo_id)
        candidates = list(dict.fromkeys(found))[:CANDIDATES]
        if candidates:
            asked.append((finding, span, statement, candidates))
        else:
            result.unmapped.append(finding.hpo_label)
    if not asked:
        return []
    fields: dict[str, Any] = {f"f{n}": (Literal[(*c, "NONE")], ...) for n, (*_, c) in enumerate(asked)}
    schema = create_model("Pick", **fields)
    user = "\n".join(
        f'{n}. {f.hpo_label} (quote: "{st.quote}"; {f.status})\n' + "\n".join(f"   {i} {index.names[i]}" for i in c)
        for n, (f, _, st, c) in enumerate(asked)
    )
    reply = llm.call(PICK_SYSTEM, user, schema)
    result.replies.append(reply)
    answer = parse(reply, schema)
    result.valid = answer is not None
    picked = []
    for n, (finding, span, *_) in enumerate(asked):
        term = getattr(answer, f"f{n}", "NONE")
        if term == "NONE":
            result.unmapped.append(finding.hpo_label)
        else:
            picked.append((term, finding.status, span))
    return picked
