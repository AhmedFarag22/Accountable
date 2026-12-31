"""Serves the built frontend, so that one address has both the pages and the API.

Only for the team. In practice, Vite serves the pages.
"""

import mimetypes
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse
from starlette.convertors import StringConvertor, register_url_convertor

from backend import config

BUILD = config.PROJECT_ROOT / "frontend" / "dist"
HOME = "index.html"
# The build puts a hash in the name of every file here, so a changed file has a new name.
HASHED = "assets/"
KEEP_FOR_GOOD = "public, max-age=31536000, immutable"
CHECK_EACH_TIME = "no-cache"

# Windows can be set up to call these plain text, and a browser then refuses them.
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/css", ".css")


class BuildMissing(Exception):
    """There are no pages to serve."""


class _PagePath(StringConvertor):
    """Never matches /api, so an unknown address there keeps its own error."""

    regex = r"(?!api(?:/|\Z))[\s\S]*"


register_url_convertor("page", _PagePath())


def _may_be_served(file: Path, build: Path) -> bool:
    hidden = any(part.startswith(".") for part in file.relative_to(build).parts)
    return file.is_file() and not hidden and file.resolve().is_relative_to(build.resolve())


def find_pages() -> dict[str, Path]:
    """Every file that can be served, by its address.

    An address is only ever looked up here, never turned into a path, so no
    address can reach a file outside the build.
    """
    pages = {file.relative_to(BUILD).as_posix(): file for file in BUILD.rglob("*") if _may_be_served(file, BUILD)}
    if HOME not in pages:
        raise BuildMissing('The pages in frontend/dist are missing. Run "npm start", which builds them first.')
    return pages


def add_pages(app: FastAPI) -> None:
    @app.api_route("/{path:page}", methods=["GET", "HEAD"], include_in_schema=False)
    def page(path: str, request: Request) -> FileResponse:
        """Any address that isn't a file gets the app, which works out what to show."""
        pages = request.app.state.pages
        name = path if path in pages else HOME
        caching = KEEP_FOR_GOOD if name.startswith(HASHED) else CHECK_EACH_TIME
        return FileResponse(pages[name], headers={"Cache-Control": caching})
