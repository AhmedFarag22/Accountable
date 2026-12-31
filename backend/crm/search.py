"""The search in the top bar: organizations, contacts and deals by name (R49, R50)."""

import unicodedata
from typing import Annotated

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import String, literal, null, select, type_coerce, union_all

from backend.crm.schemas import Stage
from backend.db.database import Db
from backend.db.tables import contacts, deals, organizations

router = APIRouter(prefix="/api/search")

SHOWN = 5
LONGEST_NAME = 200


class OrganizationFound(BaseModel):
    id: int
    name: str
    industry: str | None


class ContactFound(BaseModel):
    id: int
    name: str
    organization_name: str | None


class DealFound(BaseModel):
    id: int
    name: str
    organization_name: str | None
    stage: Stage


class Found[Record](BaseModel):
    total: int  # every match, not only those shown
    shown: list[Record]


class SearchResults(BaseModel):
    organizations: Found[OrganizationFound]
    contacts: Found[ContactFound]
    deals: Found[DealFound]


@router.get("", response_model=SearchResults)
def search(q: Annotated[str, Query(max_length=LONGEST_NAME)], db: Db):
    wanted = q.strip()
    records = _every_record(db) if wanted else []
    return {
        table.name: _best_matches([record for record in records if record["kind"] == table.name], wanted)
        for table in (organizations, contacts, deals)
    }


def _every_record(db: Db):
    """All three kinds in one query, because each query is another trip to the team's database."""
    organization_name = organizations.c.name.label("organization_name")
    query = union_all(
        _records(organizations, organizations.c.industry, _none("organization_name"), _none("stage")),
        _records(contacts, _none("industry"), organization_name, _none("stage")).outerjoin(organizations),
        _records(deals, _none("industry"), organization_name, deals.c.stage).outerjoin(organizations),
    )
    with db.read() as connection:
        return connection.execute(query).mappings().all()


def _records(table, *second_line):
    return select(literal(table.name, String).label("kind"), table.c.id, table.c.name, *second_line).select_from(table)


def _none(name: str):
    """A column this kind of record doesn't have."""
    return type_coerce(null(), String).label(name)


def _best_matches(records, wanted: str) -> dict:
    """Compared here, not in the database, because SQLite ignores case only from A to Z."""
    text = wanted.casefold()
    matches = [record for record in records if text in record["name"].casefold()]
    matches.sort(
        key=lambda record: (
            not record["name"].casefold().startswith(text),
            _alphabetical(record["name"]),
            # Postgres gives edited rows in another order.
            record["id"],
        )
    )
    return {"total": len(matches), "shown": matches[:SHOWN]}


def _alphabetical(name: str) -> str:
    """Puts É beside E, where people look for it, and not after Z."""
    letters = unicodedata.normalize("NFD", name.casefold())
    return "".join(letter for letter in letters if not unicodedata.combining(letter))
