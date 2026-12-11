"""Saved cases, one Case node each in their own Relate file. The disease graph stays read-only."""

import re
import uuid
from datetime import UTC, datetime

from zebra.api.types import Case, CaseIn, CaseSummary
from zebra.store import Store

AGE = re.compile(r"\b(\d{1,3})-year-old\b|\b(?:I'm|I am|he's|she's|he is|she is|aged)\s+(\d{1,3})\b", re.IGNORECASE)
ADULT, SENIOR = 18, 65
NOTE_START = 300


class CaseNotFoundError(LookupError):
    """A case id that was never saved."""

    def __init__(self, case_id: str) -> None:
        """Name the id in the message."""
        super().__init__(f"case {case_id} not found")


class Cases:
    """Create, update, list and open cases. Each node holds its case whole as JSON."""

    def __init__(self, store: Store) -> None:
        """Use an open, writable store."""
        self._store = store
        store.execute("CREATE CONSTRAINT case_id IF NOT EXISTS FOR (n:Case) REQUIRE n.id IS UNIQUE")

    def save(self, case: CaseIn) -> Case:
        """Create the case when it has no id, else update it; raise CaseNotFoundError for an id never saved."""
        saved = Case(**{**case.model_dump(), "id": case.id or uuid.uuid4().hex, "saved": datetime.now(UTC)})
        params = {"id": saved.id, "saved": saved.saved.isoformat(), "body": saved.model_dump_json()}
        if case.id is None:
            self._store.execute("CREATE (:Case {id: $id, saved: $saved, body: $body})", params)
        elif not self._store.execute(
            "MATCH (c:Case {id: $id}) SET c.saved = $saved, c.body = $body RETURN c.id AS id", params
        ):
            raise CaseNotFoundError(case.id)
        return saved

    def get(self, case_id: str) -> Case:
        """Return the case, or raise CaseNotFoundError."""
        rows = self._store.execute("MATCH (c:Case {id: $id}) RETURN c.body AS body", {"id": case_id})
        if not rows:
            raise CaseNotFoundError(case_id)
        return Case.model_validate_json(rows[0]["body"])

    def summaries(self) -> list[CaseSummary]:
        """Return every case's summary, newest first."""
        rows = self._store.execute("MATCH (c:Case) RETURN c.body AS body ORDER BY c.saved DESC, c.id")
        return [summarize(Case.model_validate_json(row["body"])) for row in rows]


def summarize(case: Case) -> CaseSummary:
    """Return the case's age group, findings on plus yes/no answers, and top disease (MedGemma's, else the graph's)."""
    lists = {"present": case.extracted.present, "absent": case.extracted.absent} if case.extracted else {}
    off = set(case.off_ids)
    on = [t for status, terms in lists.items() for t in terms if f"{status}:{t.id}" not in off]
    answered = [a for a in case.answers if a.answer != "skip" and f"answer:{a.id}" not in off]
    order = case.ai or [c.id for c in case.ranked or []]
    names = {c.id: c.name for c in case.ranked or []}
    return CaseSummary(
        id=case.id,
        title=title(case.note),
        saved=case.saved,
        findings=len(on) + len(answered),
        note=case.note[:NOTE_START],
        top=names.get(order[0], "") if order else "",
    )


def title(note: str) -> str:
    """Return the patient's age group and age from the note, or "Patient" when it names no age."""
    match = AGE.search(note)
    if not match:
        return "Patient"
    age = int(match[1] or match[2])
    group = "Child" if age < ADULT else "Adult" if age < SENIOR else "Senior"
    return f"{group}, {age}"
