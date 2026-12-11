"""HTTP routes over the handlers, and the server entry point."""

import http.client
import os
import sys
from collections.abc import AsyncGenerator, Callable
from contextlib import AbstractAsyncContextManager, ExitStack, asynccontextmanager
from http import HTTPStatus
from pathlib import Path
from urllib.error import URLError

import uvicorn
from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exception_handlers import http_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic_core import to_json
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.trustedhost import TrustedHostMiddleware

from zebra.api import handlers
from zebra.api.cases import CaseNotFoundError, Cases
from zebra.api.types import (
    Case,
    CaseId,
    CaseIn,
    CaseSummary,
    Extracted,
    Findings,
    Health,
    PathData,
    PathRequest,
    QuestionRequest,
    Questions,
    Ranked,
    Reranked,
    RerankRequest,
    Text,
)
from zebra.extract import TermIndex
from zebra.llm import LLM
from zebra.queries import count_diseases
from zebra.ranking import Ranker
from zebra.store import DATA, Store

DIST = Path("frontend/dist")


def create_app(  # noqa: C901 - one nested function per route
    db: Store,
    llm: LLM,
    dist: Path = DIST,
    lifespan: Callable[[FastAPI], AbstractAsyncContextManager[None]] | None = None,
    *,
    cases: Store,
) -> FastAPI:
    """Build the app on an open graph store, a writable cases store and a model client; the caller closes the stores.

    When the frontend is built in dist, the app serves it too, with index.html for every path outside /api.

    The store runs every query on one thread, because Relate connections are thread-affine and FastAPI runs each
    request on a worker thread.
    """
    app = FastAPI(lifespan=lifespan)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])
    ranker, index, saved = Ranker(db), TermIndex(db), Cases(cases)

    def model_unreachable(_: Request, error: Exception) -> JSONResponse:
        return JSONResponse({"detail": f"model server: {error}"}, status_code=HTTPStatus.BAD_GATEWAY)

    for error in (URLError, ConnectionError, TimeoutError, http.client.HTTPException):
        app.add_exception_handler(error, model_unreachable)

    @app.exception_handler(RequestValidationError)
    def unprocessable(_: Request, error: RequestValidationError) -> Response:
        body = to_json({"detail": jsonable_encoder(error.errors())})
        return Response(body, status_code=HTTPStatus.UNPROCESSABLE_ENTITY, media_type="application/json")

    @app.exception_handler(handlers.UnknownDiseasesError)
    def unknown_diseases(_: Request, error: handlers.UnknownDiseasesError) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, status_code=HTTPStatus.UNPROCESSABLE_ENTITY)

    @app.exception_handler(CaseNotFoundError)
    def case_not_found(_: Request, error: CaseNotFoundError) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, status_code=HTTPStatus.NOT_FOUND)

    @app.get("/api/health")
    def health() -> Health:
        return Health(diseases=count_diseases(db), model="ready" if llm.ready() else "down")

    @app.post("/api/extract")
    def read(note: Text) -> Extracted:
        return handlers.read(llm, index, note)

    @app.post("/api/rank")
    def rank(findings: Findings) -> Ranked:
        return handlers.rank(db, ranker, findings)

    @app.post("/api/rerank")
    def reorder(request: RerankRequest) -> Reranked:
        return handlers.reorder(db, llm, index.names, request)

    @app.post("/api/question")
    def question(request: QuestionRequest) -> Questions:
        return handlers.questions(db, request)

    @app.post("/api/path")
    def graph_path(request: PathRequest) -> PathData | None:
        return handlers.path(db, index.names, request)

    @app.post("/api/cases")
    def save_case(case: CaseIn) -> Case:
        return saved.save(case)

    @app.get("/api/cases")
    def list_cases() -> list[CaseSummary]:
        return saved.summaries()

    @app.get("/api/cases/{case_id}")
    def open_case(case_id: CaseId) -> Case:
        return saved.get(case_id)

    if (dist / "index.html").exists():
        serve_frontend(app, dist)
    return app


def serve_frontend(app: FastAPI, dist: Path) -> None:
    """Serve dist/assets, the files at the top of dist such as logo.png, and dist/index.html for every other GET.

    index.html answers in place of a 404, so routing and the /api errors stay as they are without a build.
    """
    if (dist / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=dist / "assets"))

    top = {f.name for f in dist.iterdir() if f.is_file()}

    @app.exception_handler(StarletteHTTPException)
    async def frontend(request: Request, error: StarletteHTTPException) -> Response:
        path = request.url.path
        if error.status_code == HTTPStatus.NOT_FOUND and request.method == "GET" and path.split("/")[1] != "api":
            name = path.removeprefix("/")
            return FileResponse(dist / name if name in top else dist / "index.html")
        return await http_exception_handler(request, error)


def open_graph() -> Store:
    """Open data/knowledge.rl read-only, or exit when it is missing or has no diseases."""
    graph = DATA / "knowledge.rl"
    if not graph.exists():
        sys.exit(f"{graph} is missing: run make graph")
    db = Store(graph, read_only=True)
    if not count_diseases(db):
        db.close()
        sys.exit(f"{graph} has no diseases: run make graph")
    return db


def open_cases() -> Store:
    """Open data/cases.relate for writing, creating it on the first run."""
    return Store(DATA / "cases.relate")


def reload_app() -> FastAPI:
    """Build the app for uvicorn --factory --reload (make start-dev); it closes the stores on shutdown."""
    with ExitStack() as stack:
        db = stack.enter_context(open_graph())
        cases = stack.enter_context(open_cases())

        @asynccontextmanager
        async def close_stores(_: FastAPI) -> AsyncGenerator[None]:
            with stores:
                yield

        app = create_app(db, LLM.from_env(), lifespan=close_stores, cases=cases)
        stores = stack.pop_all()
    return app


def main() -> None:
    """Serve the app on API_HOST (localhost by default) over the graph, the cases and the model at LLM_URL."""
    with open_graph() as db, open_cases() as cases:
        app = create_app(db, LLM.from_env(), cases=cases)
        uvicorn.run(app, host=os.environ.get("API_HOST", "127.0.0.1"), port=8000)


if __name__ == "__main__":
    main()
