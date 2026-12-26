"""The API. Run from the project root as backend.main:app."""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request

from backend import config, startup
from backend.crm import activities, contacts, dashboard, deals, organizations
from backend.db.database import Database
from backend.errors import add_error_handlers, error_response

LOCAL_HOSTS = {"127.0.0.1", "localhost"}


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
    app.state.database = Database(config.database_path())
    startup.prepare(app.state.database)
    yield
    app.state.database.close()


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    add_error_handlers(app)

    @app.middleware("http")
    async def only_this_app(request: Request, call_next):
        """There is no sign-in, so other websites and computers are kept out here."""
        host = request.headers.get("host", "")
        if host.rsplit(":", 1)[0].lower() not in LOCAL_HOSTS:
            return error_response(400, "Accountable only answers on this computer.")
        origin = request.headers.get("origin")
        if origin is not None and origin.lower() != f"http://{host.lower()}":
            return error_response(403, "Other websites can't use Accountable.")
        if request.method in {"POST", "PUT", "PATCH"}:
            content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
            if content_type != "application/json":
                return error_response(415, "Requests must be sent as JSON.")
        return await call_next(request)

    @app.get("/api/health")
    def health() -> dict[str, bool]:
        return {"ok": True}

    for section in (organizations, contacts, deals, activities, dashboard):
        app.include_router(section.router)

    return app


app = create_app()
