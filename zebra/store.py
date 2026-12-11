"""A Relate store that several threads share."""

from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import TYPE_CHECKING, Any, Protocol, Self

import relate

if TYPE_CHECKING:
    from relate.connection import Connection


DATA = Path("data")


class Graph(Protocol):
    """What the read side needs: a Relate connection, or a Store."""

    def execute(self, query: str, params: dict[str, Any] | None = None) -> Iterable[dict[str, Any]]:
        """Run the query and return its rows."""
        ...


class Store:
    """A Relate store the worker threads share. Relate connections are thread-affine, so one thread runs every query."""

    def __init__(self, path: Path, *, read_only: bool = False) -> None:
        """Open the store on its own thread."""
        self._thread = ThreadPoolExecutor(1)
        self._db: Connection = self._thread.submit(relate.connect, str(path), read_only=read_only).result()

    def execute(self, query: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        """Run the query on the store's thread and return all rows."""
        return self._thread.submit(lambda: list(self._db.execute(query, params or {}))).result()

    def close(self) -> None:
        """Close the store on its thread."""
        self._thread.submit(self._db.close).result()
        self._thread.shutdown()

    def __enter__(self) -> Self:
        """Return the open store."""
        return self

    def __exit__(self, *_: object) -> None:
        """Close the store."""
        self.close()
