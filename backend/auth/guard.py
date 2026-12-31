"""The check in front of every /api address (R45)."""

from typing import Annotated

from fastapi import Depends, FastAPI, Request
from fastapi.concurrency import run_in_threadpool

from backend import config
from backend.auth.people import Person, person_from
from backend.auth.tokens import KeysUnavailable, TokenRefused
from backend.errors import error_response

PRACTICE_SIGN_IN = "/api/practice/sign-in"


def _open_addresses() -> set[str]:
    """What's needed before signing in. None of these holds a record."""
    always = {"/api/health", "/api/sign-in-settings"}
    return always | {PRACTICE_SIGN_IN} if config.is_practice() else always


def _token_in(request: Request) -> str:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise TokenRefused
    return token


def add_guard(app: FastAPI) -> None:
    open_addresses = _open_addresses()

    @app.middleware("http")
    async def only_signed_in(request: Request, call_next):
        # The router uses this same path. request.url is partly built from the Host header.
        path = request.scope["path"]
        is_api = path == "/api" or path.startswith("/api/")
        if not is_api or path in open_addresses:
            return await call_next(request)
        try:
            # In a thread, because it may have to fetch Supabase's keys.
            email = await run_in_threadpool(request.app.state.tokens.email_from, _token_in(request))
        except TokenRefused:
            return error_response(401, "Sign in to use Accountable.")
        except KeysUnavailable:
            return error_response(
                503, "Accountable couldn't reach the sign-in service. Nothing was saved. Try again in a minute."
            )
        request.state.person = person_from(email)
        return await call_next(request)


def _signed_in(request: Request) -> Person:
    return request.state.person


CurrentPerson = Annotated[Person, Depends(_signed_in)]
