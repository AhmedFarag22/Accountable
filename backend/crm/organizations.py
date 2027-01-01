from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, select, update

from backend import clock
from backend.auth.guard import CurrentPerson
from backend.crm import schemas
from backend.crm.names import comparable
from backend.crm.stages import OPEN_STAGES
from backend.db.database import Db, add_row
from backend.db.tables import contacts, deals, organizations
from backend.errors import field_error, not_found

router = APIRouter(prefix="/api/organizations")


def _query():
    people = (
        select(contacts.c.organization_id, func.count().label("contact_count"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    is_open, is_won = deals.c.stage.in_(OPEN_STAGES), deals.c.stage == "Won"
    sales = (
        select(
            deals.c.organization_id,
            func.count().filter(is_open).label("open_deal_count"),
            func.sum(deals.c.value_cents).filter(is_open).label("open_value_cents"),
            func.sum(deals.c.value_cents).filter(is_won).label("won_value_cents"),
        )
        .group_by(deals.c.organization_id)
        .subquery()
    )
    return (
        select(
            organizations,
            func.coalesce(people.c.contact_count, 0).label("contact_count"),
            *(
                func.coalesce(sales.c[name], 0).label(name)
                for name in ("open_deal_count", "open_value_cents", "won_value_cents")
            ),
        )
        .outerjoin(people, people.c.organization_id == organizations.c.id)
        .outerjoin(sales, sales.c.organization_id == organizations.c.id)
        .order_by(organizations.c.id)
    )


def _get(connection: Connection, organization_id: int):
    row = connection.execute(_query().where(organizations.c.id == organization_id)).mappings().first()
    if row is None:
        raise not_found("organization")
    return row


def find_or_create(connection: Connection, organization_id: int | None, new_name: str | None, saved_by: str) -> int:
    """The organization chosen in a form: an existing one, or a new name.

    A new name that's already in use, ignoring case and how accents are stored,
    means the existing one, so a double click can't create two.
    """
    if organization_id is not None:
        if connection.scalar(select(organizations.c.id).where(organizations.c.id == organization_id)) is None:
            raise field_error("organization_id", "This organization no longer exists. Choose another.")
        return organization_id
    if new_name is None:
        raise field_error("organization_id", "Choose an organization, or type a new name.")
    for row in connection.execute(select(organizations.c.id, organizations.c.name).order_by(organizations.c.id)):
        if comparable(row.name) == comparable(new_name):
            return row.id
    return add_row(connection, organizations, {"name": new_name, "created_at": clock.now(), "created_by": saved_by})


@router.get("", response_model=list[schemas.Organization])
def list_organizations(db: Db):
    with db.read() as connection:
        return connection.execute(_query()).mappings().all()


@router.post("", response_model=schemas.Organization, status_code=201)
def create_organization(body: schemas.OrganizationIn, db: Db, person: CurrentPerson):
    with db.write() as connection:
        values = body.model_dump() | {"created_at": clock.now(), "created_by": person.email}
        new_id = add_row(connection, organizations, values)
        saved = _get(connection, new_id)
    return saved


@router.get("/{organization_id}", response_model=schemas.Organization)
def get_organization(organization_id: int, db: Db):
    with db.read() as connection:
        return _get(connection, organization_id)


@router.patch("/{organization_id}", response_model=schemas.Organization)
def update_organization(organization_id: int, body: schemas.OrganizationIn, db: Db, person: CurrentPerson):
    with db.write() as connection:
        _get(connection, organization_id)
        values = body.model_dump() | {"updated_by": person.email}
        connection.execute(update(organizations).where(organizations.c.id == organization_id).values(values))
        saved = _get(connection, organization_id)
    return saved


@router.get("/{organization_id}/delete-impact", response_model=schemas.OrganizationImpact)
def organization_delete_impact(organization_id: int, db: Db):
    with db.read() as connection:
        _get(connection, organization_id)
        return {
            table.name: connection.scalar(
                select(func.count()).select_from(table).where(table.c.organization_id == organization_id)
            )
            for table in (contacts, deals)
        }


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, db: Db) -> None:
    with db.write() as connection:
        _get(connection, organization_id)
        connection.execute(delete(organizations).where(organizations.c.id == organization_id))
