"""OpenAI-compatible chat client."""

import logging
from http.client import BadStatusLine
from urllib.error import HTTPError, URLError

import pytest
from conftest import FakeServer
from pydantic import BaseModel

from zebra.llm import LLM, parse


class Answer(BaseModel):
    """A one-field schema."""

    label: str


def test_a_schema_call_sends_the_pydantic_schema_with_thinking_off_and_reads_the_reply() -> None:
    server = FakeServer('{"label": "Seizure"}')
    reply = LLM("http://llm/v1", post=server).call("system", "user", Answer)
    [body] = server.bodies
    assert body["response_format"]["json_schema"]["schema"] == Answer.model_json_schema()
    assert body["chat_template_kwargs"] == {"enable_thinking": False}
    assert body["temperature"] == 0
    assert [m["content"] for m in body["messages"]] == ["system", "user"]
    assert parse(reply, Answer) == Answer(label="Seizure")
    assert (reply.finish, reply.completion_tokens, reply.cached) == ("stop", 5, False)


def test_a_reply_that_breaks_the_schema_parses_to_none() -> None:
    reply = LLM("http://llm/v1", post=FakeServer('{"label": "Seiz', finish="length")).call("s", "u", Answer)
    assert parse(reply, Answer) is None


def test_every_call_goes_to_the_given_logger_with_its_prompt_and_reply(caplog: pytest.LogCaptureFixture) -> None:
    logger = logging.getLogger("app.llm")
    with caplog.at_level(logging.INFO, logger="app.llm"):
        LLM("http://llm/v1", post=FakeServer('{"label": "Seizure"}'), logger=logger).call("system", "user", Answer)
    [record] = caplog.records
    assert {k: record.call[k] for k in ("schema", "system", "user", "text", "cached")} == {
        "schema": "Answer",
        "system": "system",
        "user": "user",
        "text": '{"label": "Seizure"}',
        "cached": False,
    }


@pytest.mark.parametrize(
    ("error", "ready"),
    [
        (None, True),
        (URLError("refused"), False),
        (TimeoutError(), False),
        (HTTPError("u", 503, "loading", {}, None), False),
        (BadStatusLine("garbage"), False),
    ],  # type: ignore[arg-type]
)
def test_ready_asks_the_models_endpoint_with_a_short_timeout(error: Exception | None, ready: bool) -> None:  # noqa: FBT001
    asked = []

    def get(url: str, timeout: float) -> None:
        asked.append((url, timeout))
        if error:
            raise error

    assert LLM("http://llm/v1", get=get).ready() is ready
    assert asked == [("http://llm/v1/models", 1)]
