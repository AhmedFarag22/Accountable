"""Who is signed in, and what the browser needs to sign someone in."""

from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel

from backend import config
from backend.auth.guard import PRACTICE_SIGN_IN, CurrentPerson
from backend.auth.people import TEAMMATES, Person
from backend.errors import field_error

STORAGE_KEY = "accountable-practice-token"

router = APIRouter(prefix="/api")
practice_router = APIRouter()


class Me(BaseModel):
    name: str
    email: str
    initials: str
    time_zone: str


class TeamSignIn(BaseModel):
    practice: Literal[False] = False
    supabase_url: str
    publishable_key: str


class PracticeSignIn(BaseModel):
    practice: Literal[True] = True
    teammates: list[Person]


class Teammate(BaseModel):
    email: str


class PracticeSession(BaseModel):
    token: str
    storage_key: str


@router.get("/me")
def me(person: CurrentPerson) -> Me:
    """A blank time zone means the computer's own."""
    zone = config.time_zone()
    return Me(name=person.name, email=person.email, initials=person.initials, time_zone=zone.key if zone else "")


@router.get("/sign-in-settings")
def sign_in_settings() -> TeamSignIn | PracticeSignIn:
    if config.is_practice():
        return PracticeSignIn(teammates=TEAMMATES)
    return TeamSignIn(supabase_url=config.supabase_url(), publishable_key=config.publishable_key())


@practice_router.post(PRACTICE_SIGN_IN)
def practice_sign_in(body: Teammate, request: Request) -> PracticeSession:
    if body.email not in {teammate.email for teammate in TEAMMATES}:
        raise field_error("email", "Choose one of the teammates.")
    return PracticeSession(token=request.app.state.tokens.token_for(body.email), storage_key=STORAGE_KEY)
