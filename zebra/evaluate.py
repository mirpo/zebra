"""Measure the LLM steps on the demo patients: extraction, reranking alone, and extraction then reranking.

data/notes.json, not in git, holds 50 clinical notes, the same 50 patients in lay words, and the 10 stories, each
with the curated terms, genes and diagnosis. `python -m zebra.evaluate N` runs the first N patients of each group.
Rerank gets the graph's ranking with the gene, as the app does. The benchmark caches replies per model in
data/llm-cache, so a rerun replays them; the client the app uses has no cache.
A paper's own evidence is left out of the ranking, as in the benchmark; the stories have no paper.
"""

import hashlib
import json
import logging
import math
import os
import statistics
import sys
import urllib.request
from collections.abc import Sequence
from concurrent.futures import ThreadPoolExecutor
from contextvars import ContextVar
from dataclasses import asdict
from pathlib import Path
from typing import Any

from zebra import extract, rerank
from zebra.benchmark import best_rank, summarize
from zebra.candidates import describe
from zebra.graph.terms import neighbours
from zebra.limits import TOP
from zebra.llm import LLM, URL, Reply
from zebra.ranking import Ranker
from zebra.store import DATA, Graph, Store

NOTES = DATA / "notes.json"
GROUPS = ("all", "clinical", "lay", "story")
WORKERS = 4


PATIENT: ContextVar[str | None] = ContextVar("patient", default=None)


class CallLog(logging.Formatter):
    """Write each LLM call as one JSON line: the patient, then the prompt and reply the client logged."""

    def format(self, record: logging.LogRecord) -> str:
        """Return the call as JSON."""
        return json.dumps({"patient": PATIENT.get(), **record.call})


class Progress(logging.Formatter):
    """One short console line per LLM call."""

    def format(self, record: logging.LogRecord) -> str:
        """Return patient, schema, seconds, tokens and whether the reply was replayed."""
        c = record.call
        replayed = " cached" if c["cached"] else ""
        return f"{PATIENT.get()} {c['schema']} {c['seconds']}s {c['completion_tokens']} tokens{replayed}"


class CachedLLM(LLM):
    """The client, with each reply saved under a hash of its request. A repeated request replays the saved reply."""

    def __init__(self, url: str, folder: Path, **options: Any) -> None:  # noqa: ANN401 - LLM's keyword options
        """Save replies in folder."""
        super().__init__(url, **options)
        self._folder = folder

    def send(self, body: dict[str, Any]) -> Reply:
        """Replay the saved reply to this request, or ask the model and save its reply."""
        path = self._folder / f"{hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()}.json"
        if path.exists():
            return Reply(**{**json.loads(path.read_text()), "cached": True})
        reply = super().send(body)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(asdict(reply)))
        return reply


def changed(base: list[int | None], other: list[int | None]) -> tuple[int, int]:
    """Count patients whose diagnosis other ranks better and worse than base. A miss ranks below everything."""
    pairs = [(math.inf if b is None else b, math.inf if o is None else o) for b, o in zip(base, other, strict=True)]
    return sum(o < b for b, o in pairs), sum(o > b for b, o in pairs)


def term_scores(db: Graph, extracted: list[str], curated: list[str]) -> dict[str, float]:
    """Exact recall and precision against the curated terms, and the share of curated terms only a neighbour hit."""
    hits, found = set(extracted) & set(curated), set(extracted)
    near = [t for t in curated if t not in hits and found & set(neighbours(db, t))]
    return {
        "recall": len(hits) / len(curated) if curated else 1.0,
        "precision": len(hits) / len(found) if found else 1.0,
        "near": len(near) / len(curated) if curated else 0.0,
    }


def _position(order: list[str], disease: str) -> int | None:
    return order.index(disease) + 1 if disease in order else None


def _rerank_ranks(  # noqa: PLR0913 - the patient details are the app's rerank inputs
    llm: LLM,
    db: Graph,
    ranked: list[tuple[str, float]],
    patient: dict,
    present: list[str],
    *,
    card: extract.Patient | None = None,
    genes: Sequence[str] = (),
) -> dict:
    """Return the diagnosis's place in the graph's list, and after the rerank of its top 10 (the rest stays).

    card and genes pass through to rerank, as the app sends them.
    """
    order, disease = [d for d, _ in ranked], patient["disease"]
    candidates = describe(db, order[:TOP], present, patient["paper"])
    result = rerank.rerank(llm, patient["text"], candidates, card=card, genes=genes)
    return {
        "graph": _position(order, disease),
        "rerank": _position(result.order + order[TOP:], disease),
        "valid": result.valid,
        "seconds": result.reply.seconds if result.reply else 0.0,
    }


def run_patient(llm: LLM, db: Graph, index: extract.TermIndex, ranker: Ranker, patient: dict) -> dict:
    """Every measurement for one patient."""
    PATIENT.set(patient["id"])
    gold, paper = {patient["disease"]}, patient["paper"]
    result = extract.extract(llm, index, patient["text"])
    curated = ranker.rank(patient["present"], patient["absent"], genes=patient["genes"], leave_out=paper)
    extracted = ranker.rank(result.present, result.absent, genes=result.genes, leave_out=paper)
    return {
        "id": patient["id"],
        "group": patient["group"],
        "ranks": {
            "curated": best_rank(ranker.rank(patient["present"], patient["absent"], leave_out=paper), gold),
            "curated + gene": best_rank(curated, gold),
            "extract": best_rank(ranker.rank(result.present, result.absent, leave_out=paper), gold),
            "extract + gene": best_rank(extracted, gold),
        },
        "extraction": {
            **term_scores(db, result.present, patient["present"]),
            "absent recall": term_scores(db, result.absent, patient["absent"])["recall"],
            "gene found": bool(set(result.genes) & set(patient["genes"])) if patient["genes"] else None,
            "valid": result.valid,
            "unmapped": len(result.unmapped),
            "both": len(set(result.present) & set(result.absent)),
            "seconds": sum(r.seconds for r in result.replies),
            "tokens": sum(r.completion_tokens for r in result.replies),
        },
        "rerank alone": _rerank_ranks(llm, db, curated, patient, patient["present"], genes=patient["genes"]),
        "pipeline": _rerank_ranks(llm, db, extracted, patient, result.present, card=result.patient, genes=result.genes),
    }


def _call_logger(run: str) -> logging.Logger:
    """Log every LLM call as a JSON line to data/eval/<run>-calls.jsonl and as a short line to the console."""
    (DATA / "eval").mkdir(parents=True, exist_ok=True)
    file = logging.FileHandler(DATA / "eval" / f"{run}-calls.jsonl", mode="w")
    file.setFormatter(CallLog())
    console = logging.StreamHandler()
    console.setFormatter(Progress())
    logger = logging.getLogger("zebra.evaluate.calls")
    logger.setLevel(logging.INFO)
    logger.propagate = False
    for handler in (file, console):
        logger.addHandler(handler)
    return logger


def _model_name(url: str) -> str:
    """Return the name of the model llama-server has loaded, for the cache folder."""
    with urllib.request.urlopen(f"{url}/models", timeout=10) as response:  # noqa: S310 - local server from config
        return Path(json.load(response)["data"][0]["id"]).stem


def _table(title: str, results: list[dict], rows: dict[str, list[int | None]], base: str) -> None:
    print(f"\n{title}. Per group: top1 top3 top10 (percent), and patients better/worse than {base}")  # noqa: T201
    members = {g: [i for i, r in enumerate(results) if g in ("all", r["group"])] for g in GROUPS}
    print(f"{'':<26}" + "".join(f"{f'{g} ({len(members[g])})':>30}" for g in GROUPS))  # noqa: T201
    for name, ranks in rows.items():
        cells = []
        for keep in members.values():
            s = summarize([ranks[i] for i in keep])
            wins, losses = changed([rows[base][i] for i in keep], [ranks[i] for i in keep])
            cells.append(f"{s['top1']:5.0f} {s['top3']:4.0f} {s['top10']:4.0f}  +{wins:<2} -{losses:<2}")
        print(f"{name:<26}" + "".join(f"{c:>30}" for c in cells))  # noqa: T201


def _extraction_table(results: list[dict]) -> None:
    print("\nExtraction, means over patients (all groups)")  # noqa: T201
    keys = ("recall", "near", "precision", "absent recall", "gene found", "valid", "unmapped", "both", "seconds")
    print("".join(f"{k:>14}" for k in keys))  # noqa: T201
    stats = [r["extraction"] for r in results]
    cells = []
    for key in keys:
        values = [float(s[key]) for s in stats if s[key] is not None]
        cells.append(statistics.median(values) if key == "seconds" else statistics.mean(values))
    print("".join(f"{c:>14.2f}" for c in cells))  # noqa: T201


def main() -> None:
    """Run the patients, print the tables and save the raw results."""
    model = _model_name(os.environ.get("LLM_URL", URL))
    per_group = int(sys.argv[1]) if len(sys.argv) > 1 else None
    run = model if per_group is None else f"{model}-{per_group}-per-group"
    if not NOTES.exists():
        sys.exit(f"{NOTES} is missing: make evaluate needs the evaluation notes, which are not in the repo")
    llm = CachedLLM.from_env(folder=DATA / "llm-cache" / model, logger=_call_logger(run))
    patients = json.loads(NOTES.read_text())
    if per_group is not None:
        patients = [p for g in GROUPS[1:] for p in [q for q in patients if q["group"] == g][:per_group]]
    with Store(DATA / "knowledge.rl", read_only=True) as db, ThreadPoolExecutor(WORKERS) as pool:
        index, ranker = extract.TermIndex(db), Ranker(db)
        results = list(pool.map(lambda p: run_patient(llm, db, index, ranker, p), patients))
    out = DATA / "eval" / f"{run}.json"
    out.write_text(json.dumps(results, indent=1))
    print(f"{len(results)} patients, model {model}, raw results in {out}")  # noqa: T201
    ranks = {name: [r["ranks"][name] for r in results] for name in results[0]["ranks"]}
    _table("Extraction then graph ranking", results, ranks, "curated")
    _extraction_table(results)
    for step in ("rerank alone", "pipeline"):
        rows = {v: [r[step][v] for r in results] for v in ("graph", "rerank")}
        source = "curated terms and gene" if step == "rerank alone" else "extraction and gene"
        title = f"Rerank of the graph's top {TOP} from {source}"
        _table(title, results, rows, "graph")


if __name__ == "__main__":
    main()
