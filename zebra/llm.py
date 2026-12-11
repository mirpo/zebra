"""Client for an OpenAI-compatible /chat/completions endpoint, tested with llama-server.

A call passes a Pydantic model as the JSON schema, and the server enforces it.
"""

import http.client
import json
import logging
import os
import time
import urllib.request
from collections.abc import Callable
from dataclasses import asdict, dataclass
from typing import Any

from pydantic import BaseModel, ValidationError

Post = Callable[[str, dict[str, Any]], dict[str, Any]]
Get = Callable[[str, float], None]
THINKING_OFF = {"chat_template_kwargs": {"enable_thinking": False}}
TIMEOUT = 900
READY_TIMEOUT = 1
URL = "http://127.0.0.1:8080/v1"
COMPACT_JSON = "Write compact JSON on a single line with no indentation."


@dataclass(frozen=True)
class Reply:
    """What the model wrote, and what it cost. finish is "length" when the reply was cut off."""

    text: str
    finish: str | None
    seconds: float
    prompt_tokens: int
    completion_tokens: int
    cached: bool = False


def _post(url: str, body: dict[str, Any]) -> dict[str, Any]:
    key = os.environ.get("LLM_API_KEY", "none")
    headers = {"Content-Type": "application/json", "Authorization": f"Bearer {key}"}
    request = urllib.request.Request(url, data=json.dumps(body).encode(), headers=headers)  # noqa: S310 - URL from config
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:  # noqa: S310
        return json.load(response)


def _get(url: str, timeout: float) -> None:
    request = urllib.request.Request(url, headers={"Authorization": f"Bearer {os.environ.get('LLM_API_KEY', 'none')}"})  # noqa: S310
    with urllib.request.urlopen(request, timeout=timeout):  # noqa: S310 - URL from config
        pass


class LLM:
    """One chat endpoint and model."""

    def __init__(  # noqa: PLR0913 - post and get are the seams the tests fake
        self,
        url: str,
        *,
        model: str = "local",
        extra: dict[str, Any] | None = None,
        post: Post = _post,
        get: Get = _get,
        logger: logging.Logger | None = None,
    ) -> None:
        """Extra request fields default to thinking off.

        Each call is logged at INFO with its prompt and reply in record.call, to logger or else zebra.llm.
        """
        self._base, self._get = url, get
        self._url, self._model, self._post = f"{url}/chat/completions", model, post
        self._log = logger or logging.getLogger(__name__)
        self._extra = THINKING_OFF if extra is None else extra

    @classmethod
    def from_env(cls, **options: Any) -> "LLM":  # noqa: ANN401 - passed on to a subclass
        """Read LLM_URL, LLM_API_MODEL and LLM_EXTRA (JSON). Options go to the constructor."""
        extra = os.environ.get("LLM_EXTRA")
        return cls(
            os.environ.get("LLM_URL", URL),
            model=os.environ.get("LLM_API_MODEL", "local"),
            extra=json.loads(extra) if extra else None,
            **options,
        )

    def ready(self) -> bool:
        """Return whether the model server answers GET /models within READY_TIMEOUT seconds."""
        try:
            self._get(f"{self._base}/models", READY_TIMEOUT)
        except (OSError, http.client.HTTPException):
            return False
        return True

    def call(self, system: str, user: str, schema: type[BaseModel]) -> Reply:
        """Send one system and one user message; the server must answer in the schema's JSON shape."""
        body: dict[str, Any] = {
            "model": self._model,
            "temperature": 0,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            **self._extra,
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": schema.__name__, "strict": True, "schema": schema.model_json_schema()},
            },
        }
        reply = self.send(body)
        call = {"model": self._model, "schema": schema.__name__, "system": system, "user": user}
        self._log.info("llm call", extra={"call": {**call, **asdict(reply)}})
        return reply

    def send(self, body: dict[str, Any]) -> Reply:
        """Post a request body and read the reply."""
        start = time.perf_counter()
        response = self._post(self._url, body)
        choice, usage = response["choices"][0], response.get("usage", {})
        return Reply(
            text=choice["message"]["content"] or "",
            finish=choice.get("finish_reason"),
            seconds=round(time.perf_counter() - start, 2),
            prompt_tokens=usage.get("prompt_tokens", 0),
            completion_tokens=usage.get("completion_tokens", 0),
        )


def parse[M: BaseModel](reply: Reply, schema: type[M]) -> M | None:
    """Return the JSON object in the reply as the schema's model, or None when it is cut off or breaks the schema.

    Text around the object is ignored, so a free-text reply that contains the JSON parses too.
    """
    try:
        return schema.model_validate_json(reply.text[reply.text.find("{") : reply.text.rfind("}") + 1])
    except ValidationError:
        return None
