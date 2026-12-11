"""Benchmark metrics."""

import pytest
from relate.connection import Connection

from zebra.benchmark import best_rank, read_cases, summarize
from zebra.graph.batch import nodes


def test_summary_counts_hits_within_each_cutoff_and_a_missed_case_ranks_last() -> None:
    assert summarize([1, 2, 11, None]) == {"top1": 25.0, "top3": 50.0, "top10": 50.0, "median": 11, "missed": 1}


def test_a_tie_counts_against_the_diagnosis() -> None:
    ranked = [("A", 2.0), ("B", 1.0), ("C", 1.0)]
    assert best_rank(ranked, {"B"}) == len(ranked)


def test_a_store_built_before_cases_kept_their_paper_is_refused(db: Connection) -> None:
    nodes(db, "Case", "id", [{"id": "P1", "disease_ids": ["OMIM:1"], "genes": []}])
    with pytest.raises(ValueError, match="make graph"):
        read_cases(db)
