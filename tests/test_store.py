"""The Relate store that several threads share."""

from pathlib import Path

import pytest

from zebra.store import Store


def test_the_store_closes_when_its_with_block_ends() -> None:
    with Store(Path(":memory:")) as store:
        assert store.execute("RETURN 1 AS one") == [{"one": 1}]
    with pytest.raises(RuntimeError):
        store.execute("RETURN 1 AS one")
