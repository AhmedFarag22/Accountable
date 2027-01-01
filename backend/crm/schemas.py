"""The shapes of the CRM's requests and responses."""

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, Field, NaiveDatetime

from backend.schemas import (
    Cents,
    Email,
    FullYear,
    LongText,
    Name,
    Request,
    ShortText,
    Tidy,
    Website,
    WhoAddedIt,
)

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["Lead", "Qualified", "Customer"]


def _probability(value: object) -> object:
    if value is not None and (type(value) is not int or not 0 <= value <= 100):
        raise ValueError("Enter a whole number from 0 to 100.")
    return value


class OrganizationIn(Request):
    name: Name
    website: Website = None
    industry: ShortText = None
    notes: LongText = None


class ContactIn(Request):
    name: Name
    email: Email = None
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
    value_cents: Cents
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
