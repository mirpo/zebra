"""Measure how often the ranking puts each case's diagnosis on top, stage by stage.

Cases come from benchmark.rl with their curated terms, so this measures the graph and the ranking, not extraction.
"""

import json
import math
import time
from collections import defaultdict
from pathlib import Path

import relate

from zebra.domain import Case
from zebra.queries import all_diseases
from zebra.ranking import Ranker, Stage
from zebra.store import DATA, Graph

STORIES = Path("demo/patients.json")
STAGES = {
    "baseline": (Stage(omim_only=False, frequency_penalty=False, parent_credit=False), False),
    "omim only": (Stage(frequency_penalty=False, parent_credit=False), False),
    "+ frequency penalty": (Stage(parent_credit=False), False),
    "+ parent credit": (Stage(), False),
    "+ confirmed gene (best case)": (Stage(), True),
}


def summarize(ranks: list[int | None]) -> dict[str, float]:
    """Share of cases ranked within 1, 3 and 10 (percent), the median rank, and cases whose diagnosis never scored."""
    ordered = sorted(math.inf if r is None else r for r in ranks)
    hits = {f"top{k}": round(100 * sum(r <= k for r in ordered) / len(ordered), 1) for k in (1, 3, 10)}
    return {**hits, "median": ordered[len(ordered) // 2], "missed": ranks.count(None)}


def read_cases(db: Graph) -> list[Case]:
    """Every case with a diagnosis in the graph and at least one observed term, keeping only diagnoses in the graph."""
    known = all_diseases(db)
    rows = db.execute("MATCH (c:Case) RETURN c.id AS id, c.paper AS p, c.disease_ids AS d, c.genes AS g")
    found = {r["id"]: (r["p"], [d for d in r["d"] if d in known], r["g"] or []) for r in rows}
    if any(paper is None for paper, _, _ in found.values()):
        msg = "benchmark.rl has cases without their paper: run make graph"
        raise ValueError(msg)
    terms: dict[tuple[str, str], list[str]] = defaultdict(list)
    for edge in ("OBSERVED", "EXCLUDED"):
        for r in db.execute(f"MATCH (c:Case)-[:{edge}]->(t:Term) RETURN c.id AS c, t.id AS t"):
            terms[r["c"], edge].append(r["t"])
    return [
        Case(
            id=case_id,
            paper=paper,
            present=tuple(terms[case_id, "OBSERVED"]),
            excluded=tuple(terms[case_id, "EXCLUDED"]),
            disease_ids=tuple(diagnoses),
            genes=tuple(genes),
            variants=(),
        )
        for case_id, (paper, diagnoses, genes) in found.items()
        if diagnoses and terms[case_id, "OBSERVED"]
    ]


def best_rank(ranked: list[tuple[str, float]], diagnoses: set[str]) -> int | None:
    """Rank of the best-scoring diagnosis: how many diseases score at least as high, so ties count against it."""
    best = max((score for disease, score in ranked if disease in diagnoses), default=None)
    return None if best is None else sum(score >= best for _, score in ranked)


def _ranks(ranker: Ranker, cases: list[Case], stage: Stage, *, use_genes: bool, own_paper: bool) -> list[int | None]:
    """Rank of each case's diagnosis under one stage, with or without the evidence from the case's own paper."""
    return [
        best_rank(
            ranker.rank(
                c.present,
                c.excluded,
                genes=c.genes if use_genes else (),
                leave_out=None if own_paper else c.paper,
                stage=stage,
            ),
            set(c.disease_ids),
        )
        for c in cases
    ]


def main() -> None:
    """Rank every case with and without its own paper, and every demo story, with each stage."""
    db = relate.connect(str(DATA / "benchmark.rl"), read_only=True)
    ranker, cases, stories = Ranker(db), read_cases(db), json.loads(STORIES.read_text())
    print(f"{len(cases):,} cases. Columns: top1 top3 top10 median missed, with the case's own paper | without it")  # noqa: T201
    for name, (stage, use_genes) in STAGES.items():
        start, row = time.perf_counter(), []
        for own_paper in (True, False):
            s = summarize(_ranks(ranker, cases, stage, use_genes=use_genes, own_paper=own_paper))
            row.append(f"{s['top1']:5}% {s['top3']:5}% {s['top10']:5}% {s['median']!s:>5} {s['missed']:>5}")
        print(f"{name:<30} {row[0]}  | {row[1]}  {time.perf_counter() - start:4.0f} s")  # noqa: T201
    story_stages = {name: stage for name, (stage, use_genes) in STAGES.items() if not use_genes}
    print(f"\n{'story':<12}{'disease':<13}" + "".join(f"{name:>22}" for name in story_stages))  # noqa: T201
    for story in stories:
        ranks = [
            best_rank(ranker.rank(story["present"], story["absent"], stage=stage), {story["disease"]})
            for stage in story_stages.values()
        ]
        print(f"{story['who']:<12}{story['disease']:<13}" + "".join(f"{r!s:>22}" for r in ranks))  # noqa: T201
    db.close()


if __name__ == "__main__":
    main()
