"""HTTP routes: routing, request limits and error codes."""

from http import HTTPStatus
from http.client import IncompleteRead
from pathlib import Path
from typing import Any
from urllib.error import URLError

import pytest
from conftest import FakeServer
from fastapi.testclient import TestClient

from tests.api.conftest import load_diseases
from tests.api.test_handlers import NOTE, note_reply
from zebra.api import server
from zebra.api.server import create_app
from zebra.llm import LLM, Get, Post
from zebra.store import Store

RERANK = {"text": "A tall child.", "disease_ids": ["OMIM:000001"]}


def failing(error: Exception) -> Post:
    """Stand in for a model server whose request fails with error."""

    def post(_url: str, _body: dict[str, Any]) -> dict[str, Any]:
        raise error

    return post


down = failing(URLError(ConnectionRefusedError(61, "Connection refused")))


def offline(_url: str, _timeout: float) -> None:
    """Stand in for a model server that does not answer."""
    raise URLError(ConnectionRefusedError(61, "Connection refused"))


def client(
    store: Store, post: Post = down, dist: Path = server.DIST, cases: Store | None = None, get: Get = offline
) -> TestClient:
    """Return a client for the app over store, with post as the model server and the frontend built in dist.

    Cases default to the graph store, for tests that save none.
    """
    app = create_app(store, LLM("http://llm/v1", post=post, get=get), dist=dist, cases=cases or store)
    return TestClient(app, base_url="http://127.0.0.1")


def test_routes_reach_the_graph_and_the_model(store: Store) -> None:
    app = client(store, FakeServer(note_reply(), '{"order": ["OMIM:000001"]}'))
    assert app.get("/api/health").json() == {"diseases": 1, "model": "down"}
    assert app.post("/api/extract", json={"text": NOTE}).json()["absent"][0]["id"] == "HP:0000001"
    assert [c["id"] for c in app.post("/api/rank", json={"present": ["HP:0000001"]}).json()["candidates"]] == [
        "OMIM:000001"
    ]
    assert app.post("/api/rerank", json=RERANK).json()["order"] == ["OMIM:000001"]


@pytest.mark.parametrize("path", ["/api/extract", "/api/rerank"])
@pytest.mark.parametrize(
    "error",
    [
        URLError(ConnectionRefusedError(61, "Connection refused")),
        ConnectionResetError(54, "Connection reset by peer"),
        TimeoutError("timed out"),
        IncompleteRead(b"{", 10),
    ],
)
def test_a_failing_model_server_is_a_bad_gateway(store: Store, path: str, error: Exception) -> None:
    response = client(store, failing(error)).post(path, json={**RERANK, "text": "A tall child."})
    assert response.status_code == HTTPStatus.BAD_GATEWAY
    assert response.json()["detail"].startswith("model server:")


def test_unknown_diseases_are_unprocessable(store: Store) -> None:
    app = client(store)
    response = app.post("/api/rerank", json={**RERANK, "disease_ids": ["OMIM:000009"]})
    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert "OMIM:000009" in response.json()["detail"]


@pytest.mark.parametrize(
    ("path", "body", "field"),
    [
        ("/api/extract", {"text": ""}, "text"),
        ("/api/extract", {"text": "x" * 20_001}, "text"),
        ("/api/rerank", {**RERANK, "disease_ids": []}, "disease_ids"),
        ("/api/rerank", {**RERANK, "disease_ids": [f"OMIM:{n:06}" for n in range(11)]}, "disease_ids"),
        ("/api/rank", {"present": [f"HP:{n:07}" for n in range(246)]}, "present"),
    ],
)
def test_requests_past_the_limits_are_unprocessable(store: Store, path: str, body: dict, field: str) -> None:
    response = client(store).post(path, json=body)
    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert [e["loc"][-1] for e in response.json()["detail"]] == [field]


def test_rank_takes_every_finding_plus_a_yes_answer_to_each_question(store: Store) -> None:
    response = client(store).post("/api/rank", json={"present": [f"HP:{n:07}" for n in range(245)]})
    assert response.status_code == HTTPStatus.OK


def test_rank_names_the_absent_findings_each_disease_lists(store: Store) -> None:
    [candidate] = client(store).post("/api/rank", json={"absent": ["HP:0000001"]}).json()["candidates"]
    assert candidate["against"] == ["Term HP:0000001"]


def test_rerank_gives_the_model_the_names_of_the_findings(store: Store) -> None:
    model = FakeServer('{"order": ["OMIM:000001"]}')
    client(store, model).post("/api/rerank", json={**RERANK, "present": ["HP:0000001"]})
    assert "Present: Term HP:0000001\n" in model.bodies[0]["messages"][1]["content"]


def test_rerank_names_the_switched_off_findings(store: Store) -> None:
    model = FakeServer('{"order": ["OMIM:000001"]}')
    off = ["HP:0000001", "FBN1"]
    client(store, model).post("/api/rerank", json={**RERANK, "present": [], "absent": [], "off": off})
    prompt = model.bodies[0]["messages"][1]["content"]
    assert "do not count them, even where the note mentions them: Term HP:0000001, FBN1." in prompt


def test_rerank_tells_switched_off_findings_from_omitted_ones(store: Store) -> None:
    model = FakeServer('{"order": ["OMIM:000001"]}', '{"order": ["OMIM:000001"]}')
    app = client(store, model)
    app.post("/api/rerank", json=RERANK)
    app.post("/api/rerank", json={**RERANK, "present": [], "absent": []})
    omitted, off = (body["messages"][1]["content"] for body in model.bodies)
    assert "confirmed" not in omitted
    assert "The doctor confirmed no findings" in off


def test_the_server_refuses_to_start_without_the_graph(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(server, "DATA", tmp_path)
    with pytest.raises(SystemExit, match="make graph"):
        server.main()
    assert list(tmp_path.iterdir()) == []


def test_the_server_refuses_to_start_on_an_empty_graph(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    Store(tmp_path / "knowledge.rl").close()
    monkeypatch.setattr(server, "DATA", tmp_path)
    with pytest.raises(SystemExit, match="make graph"):
        server.main()


def test_the_server_binds_api_host(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    with Store(tmp_path / "knowledge.rl") as db:
        load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    monkeypatch.setattr(server, "DATA", tmp_path)
    monkeypatch.setenv("API_HOST", "0.0.0.0")  # noqa: S104 - binds every interface
    hosts = []
    monkeypatch.setattr(server.uvicorn, "run", lambda _app, host, port: hosts.append((host, port)))
    server.main()
    assert hosts == [("0.0.0.0", 8000)]  # noqa: S104


def test_the_server_opens_the_graph_read_only(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    with Store(tmp_path / "knowledge.rl") as db:
        load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    (tmp_path / "knowledge.rl").chmod(0o444)
    monkeypatch.setattr(server, "DATA", tmp_path)
    started = []
    monkeypatch.setattr(server.uvicorn, "run", lambda app, **_: started.append(app))
    server.main()
    assert started


@pytest.fixture
def dist(tmp_path: Path) -> Path:
    """Return a built frontend: index.html and one asset."""
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<div id=root></div>")
    (tmp_path / "assets" / "x.js").write_text("console.log(1)")
    return tmp_path


@pytest.mark.parametrize("path", ["/", "/case/abc"])
def test_app_paths_serve_the_built_frontend(store: Store, dist: Path, path: str) -> None:
    app = client(store, dist=dist)
    response = app.get(path)
    assert response.status_code == HTTPStatus.OK
    assert response.text == "<div id=root></div>"


def test_assets_come_from_the_built_frontend(store: Store, dist: Path) -> None:
    app = client(store, dist=dist)
    assert app.get("/assets/x.js").text == "console.log(1)"


def test_files_at_the_top_of_the_build_are_served(store: Store, dist: Path) -> None:
    (dist / "logo.png").write_bytes(b"png")
    app = client(store, dist=dist)
    assert app.get("/logo.png").content == b"png"
    assert app.get("/../pyproject.toml").text == "<div id=root></div>"


def test_api_paths_stay_json_next_to_the_frontend(store: Store, dist: Path) -> None:
    app = client(store, dist=dist)
    assert app.get("/api/health").json() == {"diseases": 1, "model": "down"}
    response = app.get("/api/nope")
    assert response.status_code == HTTPStatus.NOT_FOUND
    assert response.json() == {"detail": "Not Found"}


@pytest.mark.parametrize("build", [".", "missing"])
@pytest.mark.parametrize(
    ("call", "status"),
    [("GET /api/rank", HTTPStatus.METHOD_NOT_ALLOWED), ("POST /api/nope", HTTPStatus.NOT_FOUND)],
)
def test_api_errors_do_not_depend_on_the_build(store: Store, dist: Path, build: str, call: str, status: int) -> None:
    app = client(store, dist=dist / build)
    assert app.request(*call.split()).status_code == status


def test_a_build_without_index_html_serves_only_the_api(store: Store, tmp_path: Path) -> None:
    app = client(store, dist=tmp_path)
    assert app.get("/api/health").json() == {"diseases": 1, "model": "down"}
    assert app.get("/").status_code == HTTPStatus.NOT_FOUND


def test_a_build_without_assets_still_serves_index_html(store: Store, dist: Path) -> None:
    (dist / "assets" / "x.js").unlink()
    (dist / "assets").rmdir()
    app = client(store, dist=dist)
    assert app.get("/api/health").json() == {"diseases": 1, "model": "down"}
    assert app.get("/case/abc").text == "<div id=root></div>"


def test_without_a_build_nothing_serves_the_frontend(store: Store, tmp_path: Path) -> None:
    app = client(store, dist=tmp_path / "dist")
    assert app.get("/").status_code == HTTPStatus.NOT_FOUND


def test_the_reload_factory_serves_the_graph(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    with Store(tmp_path / "knowledge.rl") as db:
        load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    monkeypatch.setattr(server, "DATA", tmp_path)
    with TestClient(server.reload_app(), base_url="http://127.0.0.1") as app:
        assert app.get("/api/health").json()["diseases"] == 1


def test_the_reload_factory_closes_the_stores_on_failure(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    with Store(tmp_path / "knowledge.rl") as db:
        load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    monkeypatch.setattr(server, "DATA", tmp_path)
    monkeypatch.setenv("LLM_EXTRA", "{not json")
    closed = []
    close = Store.close
    monkeypatch.setattr(Store, "close", lambda self: (closed.append(self), close(self))[1])
    with pytest.raises(ValueError, match="Expecting"):
        server.reload_app()
    assert len(closed) == 2  # noqa: PLR2004 - the graph and the cases


def test_the_reload_factory_closes_the_graph_when_the_cases_fail_to_open(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    with Store(tmp_path / "knowledge.rl") as db:
        load_diseases(db, {"OMIM:000001": ["HP:0000001"]})
    monkeypatch.setattr(server, "DATA", tmp_path)

    def refuse() -> Store:
        raise PermissionError(tmp_path / "cases.relate")

    monkeypatch.setattr(server, "open_cases", refuse)
    closed = []
    close = Store.close
    monkeypatch.setattr(Store, "close", lambda self: (closed.append(self), close(self))[1])
    with pytest.raises(PermissionError):
        server.reload_app()
    assert len(closed) == 1


def test_health_says_the_model_is_ready_when_its_server_answers(store: Store) -> None:
    assert client(store, get=lambda _url, _timeout: None).get("/api/health").json() == {"diseases": 1, "model": "ready"}


@pytest.mark.parametrize(("host", "status"), [("evil.example", 400), ("127.0.0.1", 200), ("localhost:5173", 200)])
def test_only_local_host_names_reach_the_app(store: Store, host: str, status: int) -> None:
    assert client(store).get("/api/health", headers={"host": host}).status_code == status
