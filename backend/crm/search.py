"""The search in the top bar: organizations, contacts, deals and active products by name (R49, R50)."""

import unicodedata
from typing import Annotated

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import BigInteger, String, cast, false, literal, null, select, union_all

from backend.crm.names import comparable
from backend.crm.schemas import Stage
from backend.db.database import Db
from backend.db.tables import contacts, deals, organizations, products

router = APIRouter(prefix="/api/search")

SHOWN = 5
LONGEST_NAME = 200
# What the second lines are made from. Each kind of record has some of these columns.
SECOND_LINES = {"industry": String, "organization_name": String, "stage": String, "unit_price_cents": BigInteger}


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


class ProductFound(BaseModel):
    id: int
    name: str
    unit_price_cents: int


class Found[Record](BaseModel):
    total: int  # every match, not only those shown
    shown: list[Record]


class SearchResults(BaseModel):
    organizations: Found[OrganizationFound]
    contacts: Found[ContactFound]
    deals: Found[DealFound]
    products: Found[ProductFound]


@router.get("", response_model=SearchResults)
def search(q: Annotated[str, Query(max_length=LONGEST_NAME)], db: Db):
    wanted = q.strip()
    records = _every_record(db) if wanted else []
    return {
        table.name: _best_matches([record for record in records if record["kind"] == table.name], wanted)
        for table in (organizations, contacts, deals, products)
    }


def _every_record(db: Db):
    """Every kind in one query, because each query is another trip to the team's database."""
    its_organization = organizations.c.name
    query = union_all(
        _records(organizations, industry=organizations.c.industry),
        _records(contacts, organization_name=its_organization).outerjoin(organizations),
        _records(deals, organization_name=its_organization, stage=deals.c.stage).outerjoin(organizations),
        _records(products, unit_price_cents=products.c.unit_price_cents).where(products.c.archived.is_(false())),
    )
    with db.read() as connection:
        return connection.execute(query).mappings().all()


def _records(table, **its_columns):
    """Blank in the columns this kind of record doesn't have. Postgres takes a blank without a type for text, which
    it can't then put in one column with a price."""
    second_line = [its_columns.get(name, cast(null(), its_type)).label(name) for name, its_type in SECOND_LINES.items()]
    return select(literal(table.name, String).label("kind"), table.c.id, table.c.name, *second_line).select_from(table)


def _best_matches(records, wanted: str) -> dict:
    """Compared here, not in the database, because SQLite ignores case only from A to Z."""
    text = comparable(wanted)
    matches = [record for record in records if text in comparable(record["name"])]
    matches.sort(
        key=lambda record: (
            not comparable(record["name"]).startswith(text),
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
