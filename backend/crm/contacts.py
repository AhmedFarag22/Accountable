from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, select, update

from backend import clock
from backend.auth.guard import CurrentPerson
from backend.crm import schemas
from backend.crm.activities import count_for_delete
from backend.crm.names import comparable
from backend.crm.organizations import find_or_create as find_or_create_organization
from backend.db.database import Db, add_row
from backend.db.tables import activities, contacts, deals, organizations
from backend.errors import field_error, not_found

router = APIRouter(prefix="/api/contacts")


def _query():
    return (
        select(contacts, organizations.c.name.label("organization_name"))
        .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        .order_by(contacts.c.id)
    )


def _get(connection: Connection, contact_id: int):
    row = connection.execute(_query().where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        raise not_found("contact")
    return row


def _values(connection: Connection, body: schemas.ContactIn, saved_by: str) -> dict:
    values = body.model_dump(exclude={"organization_id", "new_organization_name"})
    values["organization_id"] = find_or_create_organization(
        connection, body.organization_id, body.new_organization_name, saved_by
    )
    return values


def find_or_create(
    connection: Connection,
    contact_id: int | None,
    new_name: str | None,
    new_status: schemas.Status,
    organization_id: int,
    saved_pair: tuple,
    saved_by: str,
) -> int:
    """The main contact chosen in a deal's form, who must be at its organization.

    A deal keeps the contact it was saved with after they move, so a pair that
    hasn't changed since the last save is allowed. When its contact has no
    organization, as after a delete, they join the one chosen for the deal.
    """
    if contact_id is not None:
        contact = connection.execute(select(contacts).where(contacts.c.id == contact_id)).first()
        if contact is None:
            raise field_error("contact_id", "This contact no longer exists. Choose another.")
        if contact.organization_id == organization_id or saved_pair == (organization_id, contact_id):
            return contact_id
        if contact.organization_id is not None or contact_id not in saved_pair[1:]:
            raise field_error("contact_id", f"{contact.name} isn't at this organization. Choose one of its contacts.")
        joined = {"organization_id": organization_id, "updated_by": saved_by}
        connection.execute(update(contacts).where(contacts.c.id == contact_id).values(joined))
        return contact_id
    if new_name is None:
        raise field_error("contact_id", "Choose a contact, or type a new name.")
    colleagues = select(contacts.c.id, contacts.c.name).where(contacts.c.organization_id == organization_id)
    for row in connection.execute(colleagues.order_by(contacts.c.id)):
        if comparable(row.name) == comparable(new_name):
            return row.id
    values = {"name": new_name, "status": new_status, "organization_id": organization_id}
    return add_row(connection, contacts, values | {"created_at": clock.now(), "created_by": saved_by})


@router.get("", response_model=list[schemas.Contact])
def list_contacts(db: Db):
    with db.read() as connection:
        return connection.execute(_query()).mappings().all()


@router.post("", response_model=schemas.Contact, status_code=201)
def create_contact(body: schemas.ContactIn, db: Db, person: CurrentPerson):
    with db.write() as connection:
        values = _values(connection, body, person.email) | {"created_at": clock.now(), "created_by": person.email}
        new_id = add_row(connection, contacts, values)
        saved = _get(connection, new_id)
    return saved


@router.get("/{contact_id}", response_model=schemas.Contact)
def get_contact(contact_id: int, db: Db):
    with db.read() as connection:
        return _get(connection, contact_id)


@router.patch("/{contact_id}", response_model=schemas.Contact)
def update_contact(contact_id: int, body: schemas.ContactIn, db: Db, person: CurrentPerson):
    with db.write() as connection:
        _get(connection, contact_id)
        values = _values(connection, body, person.email) | {"updated_by": person.email}
        connection.execute(update(contacts).where(contacts.c.id == contact_id).values(values))
        saved = _get(connection, contact_id)
    return saved


@router.get("/{contact_id}/delete-impact", response_model=schemas.ContactImpact)
def contact_delete_impact(contact_id: int, db: Db):
    with db.read() as connection:
        _get(connection, contact_id)
        count = select(func.count()).select_from(deals).where(deals.c.contact_id == contact_id)
        return count_for_delete(connection, activities.c.contact_id == contact_id) | {"deals": connection.scalar(count)}


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, db: Db) -> None:
    with db.write() as connection:
        _get(connection, contact_id)
        connection.execute(delete(contacts).where(contacts.c.id == contact_id))
