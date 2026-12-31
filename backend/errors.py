"""Every error leaves the API in one shape: {message, fields}."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

logger = logging.getLogger("accountable")

UNEXPECTED = (
    "Something went wrong and nothing was saved. Try again. "
    "If it keeps happening, tell the person who set up Accountable."
)


class AppError(Exception):
    """A problem to show to the person using the app."""

    def __init__(self, message: str, fields: dict[str, str] | None = None, status: int = 422):
        super().__init__(message)
        self.message = message
        self.fields = fields or {}
        self.status = status


def field_error(field: str, message: str) -> AppError:
    return AppError("Check the highlighted fields.", {field: message})


def not_found(kind: str) -> AppError:
    return AppError(f"This {kind} no longer exists. It may have been deleted.", status=404)


def error_response(status: int, message: str, fields: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse({"message": message, "fields": fields or {}}, status_code=status)


def _plain_message(error: dict) -> str:
    kind, limits = error["type"], error.get("ctx", {})
    if kind == "missing" or error.get("input") in (None, ""):
        return "This is required."
    if kind == "value_error":
        return str(limits.get("error", "This isn't valid."))
    if kind == "string_too_long":
        return f"Use {limits['max_length']:,} characters or fewer."
    if kind == "string_too_short":
        return "This is required."
    if kind.startswith("date"):
        return "Enter a valid date."
    if kind.startswith(("int", "decimal", "float", "greater", "less", "finite")):
        return "Enter a valid number."
    return "This isn't valid."


def add_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    def app_error(_: Request, error: AppError) -> JSONResponse:
        return error_response(error.status, error.message, error.fields)

    @app.exception_handler(RequestValidationError)
    def invalid_request(_: Request, error: RequestValidationError) -> JSONResponse:
        fields: dict[str, str] = {}
        for item in error.errors():
            if item["loc"][0] == "body" and len(item["loc"]) > 1:
                fields.setdefault(str(item["loc"][1]), _plain_message(item))
        message = "Check the highlighted fields." if fields else "That request isn't valid."
        return error_response(422, message, fields)

    @app.exception_handler(HTTPException)
    def http_error(_: Request, error: HTTPException) -> JSONResponse:
        messages = {404: "That address doesn't exist.", 405: "That isn't allowed here."}
        return error_response(error.status_code, messages.get(error.status_code, str(error.detail)))

    @app.exception_handler(Exception)
    def unexpected(request: Request, error: Exception) -> JSONResponse:
        logger.error("%s %s failed", request.method, request.url.path, exc_info=error)
        return error_response(500, UNEXPECTED)
