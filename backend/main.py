"""The API. Run from the project root as backend.main:app."""

import os
import sys
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from backend import config, pages, startup
from backend.auth import routes as sign_in
from backend.auth.guard import add_guard
from backend.auth.tokens import tokens_for
from backend.company import settings as company_settings
from backend.crm import activities, contacts, dashboard, deals, organizations, search
from backend.db.database import Database, DatabaseError
from backend.errors import add_error_handlers, error_response
from backend.products import routes as products

LOCAL_HOSTS = {"127.0.0.1", "localhost"}
# Answers to any host name, because Render checks it by a custom domain's if there is one. It says nothing private.
HEALTH = "/api/health"
START_PROBLEMS = (config.SettingError, pages.BuildMissing, DatabaseError)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
    config.check()
    if not config.is_practice():
        app.state.pages = pages.find_pages()
    app.state.database = Database(config.database_url())
    startup.prepare(app.state.database)
    app.state.tokens = tokens_for(app.state.database)
    yield
    app.state.database.close()


class PlainStartProblems:
    """Shows a problem that a person can fix as its message alone, without the code that found it."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        async def send_plainly(message: Message) -> None:
            problem = sys.exception()
            if message["type"] == "lifespan.startup.failed" and isinstance(problem, START_PROBLEMS):
                message = {**message, "message": str(problem)}
            await send(message)

        await self.app(scope, receive, send_plainly if scope["type"] == "lifespan" else send)


def _render_host() -> str:
    """The app's own host name on Render, which sets it. Blank anywhere else, and in practice."""
    return "" if config.is_practice() else os.environ.get("RENDER_EXTERNAL_HOSTNAME", "").strip().lower()


def _refusal(request: Request, render_host: str) -> JSONResponse | None:
    host = request.headers.get("host", "").lower()
    is_own = host == render_host if render_host else host.rsplit(":", 1)[0] in LOCAL_HOSTS
    if not is_own and request.scope["path"] != HEALTH:
        return error_response(400, "Accountable doesn't answer at this address.")
    origin = request.headers.get("origin")
    if origin is not None and origin.lower() != f"{'https' if render_host else 'http'}://{host}":
        return error_response(403, "Other websites can't use Accountable.")
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if request.method in {"POST", "PUT", "PATCH"} and content_type != "application/json":
        return error_response(415, "Requests must be sent as JSON.")
    return None


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    add_error_handlers(app)
    app.add_middleware(PlainStartProblems)
    add_guard(app)
    render_host = _render_host()

    # Added last, so it runs first.
    @app.middleware("http")
    async def only_this_app(request: Request, call_next):
        """Keeps out other websites and computers, before anyone's sign-in is checked."""
        return _refusal(request, render_host) or await call_next(request)

    @app.get(HEALTH)
    def health() -> dict[str, bool]:
        return {"ok": True}

    app.include_router(sign_in.router)
    if config.is_practice():
        app.include_router(sign_in.practice_router)
    for section in (organizations, contacts, deals, activities, dashboard, search, products, company_settings):
        app.include_router(section.router)
    if not config.is_practice():
        pages.add_pages(app)

    return app


app = create_app()
