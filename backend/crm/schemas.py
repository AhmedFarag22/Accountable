"""The shapes of requests and responses."""

import re
from datetime import date, datetime
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, NaiveDatetime

from backend.auth.people import name_of

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["Lead", "Qualified", "Customer"]

MAX_CENTS = 100_000_000_000_00  # $100 billion, which JavaScript still adds up exactly
EMAIL = re.compile(r"[^\s@]+@[^\s@.]+(\.[^\s@.]+)+")


def _tidy(value: object) -> object:
    """Trims text, and treats empty text as nothing."""
    return (value.strip() or None) if isinstance(value, str) else value


def _email(value: str | None) -> str | None:
    if value is not None and not EMAIL.fullmatch(value):
        raise ValueError("Enter an email address like name@company.com.")
    return value


def _website(value: str | None) -> str | None:
    if value is None:
        return None
    address = value if "://" in value else f"https://{value}"
    problem = ValueError("Enter a web address like company.com.")
    try:
        parts = urlsplit(address)
        _ = parts.port
    except ValueError:
        raise problem from None
    host = parts.hostname or ""
    if parts.scheme.lower() not in ("http", "https") or parts.username is not None:
        raise problem
    if re.search(r"\s", address) or not re.fullmatch(r"[^.\s]+(\.[^.\s]+)+", host):
        raise problem
    return address


def _cents(value: object) -> object:
    if type(value) is not int or not 0 <= value <= MAX_CENTS:
        raise ValueError("Enter an amount of $0 or more, with up to two decimals.")
    return value


def _probability(value: object) -> object:
    if value is not None and (type(value) is not int or not 0 <= value <= 100):
        raise ValueError("Enter a whole number from 0 to 100.")
    return value


def _full_year(value: date | None) -> date | None:
    """Date fields accept a year typed as 27, which means the year 27."""
    if value is not None and value.year < 1900:
        raise ValueError("Enter the year in full, such as 2027.")
    return value


Tidy = BeforeValidator(_tidy)
FullYear = AfterValidator(_full_year)
Name = Annotated[str, Field(max_length=200), Tidy]
ShortText = Annotated[str | None, Field(max_length=200), Tidy]
LongText = Annotated[str | None, Field(max_length=10_000), Tidy]


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")


class OrganizationIn(Request):
    name: Name
    website: Annotated[str | None, Field(max_length=2_000), AfterValidator(_website), Tidy] = None
    industry: ShortText = None
    notes: LongText = None


class ContactIn(Request):
    name: Name
    email: Annotated[str | None, Field(max_length=320), AfterValidator(_email), Tidy] = None
    phone: ShortText = None
    job_title: ShortText = None
    status: Status = "Lead"
    # One of these two. A new name is saved together with the contact.
    organization_id: int | None = None
    new_organization_name: ShortText = None


class DealIn(Request):
    name: Name
    organization_id: int | None = None
    new_organization_name: ShortText = None
    contact_id: int | None = None
    new_contact_name: ShortText = None
    stage: Stage
    value_cents: Annotated[int, BeforeValidator(_cents)]
    # Left out, these follow the stage rules.
    probability: Annotated[int | None, BeforeValidator(_probability)] = None
    close_date: Annotated[date | None, FullYear, Tidy] = None


class Move(Request):
    """A card's new place: right above another card in that column, or blank for the end."""

    stage: Stage
    before_deal_id: int | None = None


LoggedType = Literal["note", "call", "email"]
Description = Annotated[str, Field(max_length=10_000), Tidy]


class ActivityIn(Request):
    type: LoggedType
    description: Description
    # Exactly one of these two.
    contact_id: int | None = None
    deal_id: int | None = None
    occurred_at: Annotated[NaiveDatetime | None, FullYear, Tidy] = None  # blank means now
    follow_up_date: Annotated[date | None, FullYear, Tidy] = None


class ActivityPatch(Request):
    """Only what's sent is changed, so marking a follow-up done is one field."""

    type: LoggedType = "note"
    description: Description = ""
    occurred_at: Annotated[NaiveDatetime | None, FullYear, Tidy] = None
    follow_up_date: Annotated[date | None, FullYear, Tidy] = None
    done: bool = False


def _name_if_any(email: str | None) -> str | None:
    return None if email is None else name_of(email)


class WhoAddedIt(BaseModel):
    """Names, worked out from the emails saved with the row (R51). The emails are never sent."""

    created_by_name: Annotated[str, Field(validation_alias="created_by"), BeforeValidator(name_of)]
    updated_by_name: Annotated[str | None, Field(validation_alias="updated_by"), BeforeValidator(_name_if_any)]


class Organization(WhoAddedIt):
    id: int
    created_at: datetime
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value_cents: int
    won_value_cents: int


class Contact(WhoAddedIt):
    id: int
    created_at: datetime
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: Status
    organization_id: int | None
    organization_name: str | None


class Deal(WhoAddedIt):
    id: int
    created_at: datetime
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    position: int
    value_cents: int
    probability: int
    close_date: date
    prior_close_date: date | None
    lost_from_stage: Stage | None
    is_late: bool


class Activity(WhoAddedIt):
    id: int
    type: Literal["note", "call", "email", "stage_change"]
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    organization_name: str | None


class Totals(BaseModel):
    count: int
    value_cents: int
    expected_cents: float


class StageTotals(Totals):
    stage: Stage


class Month(BaseModel):
    month: str  # such as 2026-12
    won_count: int
    won_cents: int


class FunnelStage(BaseModel):
    stage: Stage
    value_cents: int


class Dashboard(BaseModel):
    deal_count: int  # every deal, open or closed
    open: Totals
    stages: list[StageTotals]
    months: list[Month]
    funnel: list[FunnelStage]
    attention: list[Deal]
    follow_ups: list[Activity]
    recent: list[Activity]


class OrganizationImpact(BaseModel):
    """What deleting an organization would do to the records linked to it."""

    contacts: int
    deals: int


class ContactImpact(BaseModel):
    activities: int
    follow_ups: int
    deals: int


class DealImpact(BaseModel):
    activities: int
    follow_ups: int
    stage_entries: int
