"""Shared fixtures."""

from collections.abc import Iterator
from typing import Any

import pytest
import relate
from relate.connection import Connection


@pytest.fixture
def db() -> Iterator[Connection]:
    """Open an empty in-memory store."""
    connection = relate.connect(":memory:")
    yield connection
    connection.close()


class FakeServer:
    """Stands in for /chat/completions: records each request body and returns one canned reply."""

    def __init__(self, *contents: str, finish: str = "stop") -> None:
        """Answer the nth request with the nth content; the last one repeats."""
        self.bodies: list[dict[str, Any]] = []
        self.contents, self.finish = contents, finish

    def __call__(self, url: str, body: dict[str, Any]) -> dict[str, Any]:
        """Record the request and return the next canned reply."""
        assert url == "http://llm/v1/chat/completions"
        self.bodies.append(body)
        content = self.contents[min(len(self.bodies), len(self.contents)) - 1]
        return {
            "choices": [{"message": {"content": content}, "finish_reason": self.finish}],
            "usage": {"prompt_tokens": 12, "completion_tokens": 5},
        }
