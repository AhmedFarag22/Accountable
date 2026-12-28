from datetime import date

from fastapi import APIRouter
from sqlalchemy import Connection, bindparam, delete, select, update

from backend import clock
from backend.auth.guard import CurrentPerson
from backend.crm import schemas
from backend.crm.activities import add_stage_entry, count_for_delete
from backend.crm.contacts import find_or_create as find_or_create_contact
from backend.crm.organizations import find_or_create as find_or_create_organization
from backend.crm.stages import OPEN_STAGES, StageFields, StageResult, apply_stage
from backend.db.database import Db, add_row
from backend.db.tables import activities, contacts, deals, organizations
from backend.errors import not_found

router = APIRouter(prefix="/api/deals")


def is_late(today: date):
    """The one place that decides whether a deal is late."""
    return deals.c.stage.in_(OPEN_STAGES) & (deals.c.close_date < today)


def deals_query():
    return (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
            is_late(clock.today()).label("is_late"),
        )
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.contact_id)
        .order_by(deals.c.position, deals.c.id)
    )


def _get(connection: Connection, deal_id: int):
    row = connection.execute(deals_query().where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise not_found("deal")
    return row


def _stage_fields(deal) -> StageFields:
    return StageFields(**{key: deal[key] for key in StageFields.__dataclass_fields__})


def _links(
    connection: Connection, body: schemas.DealIn, result: StageResult, saved_pair: tuple, saved_by: str
) -> dict[str, int]:
    organization_id = find_or_create_organization(
        connection, body.organization_id, body.new_organization_name, saved_by
    )
    # Added as a customer from the start, so that a new contact doesn't count as changed (R51).
    new_status = "Customer" if result.contact_becomes_customer else "Lead"
    contact_id = find_or_create_contact(
        connection, body.contact_id, body.new_contact_name, new_status, organization_id, saved_pair, saved_by
    )
    return {"organization_id": organization_id, "contact_id": contact_id}


def _record_stage_change(
    connection: Connection, deal_id: int, from_stage: str | None, result: StageResult, saved_by: str
) -> None:
    """The timeline entry, and a won deal's contact becoming a customer."""
    if result.timeline_entry and from_stage is not None:
        add_stage_entry(connection, deal_id, result.timeline_entry, from_stage, result.fields.stage, saved_by)
    if result.contact_becomes_customer:
        contact_id = select(deals.c.contact_id).where(deals.c.id == deal_id).scalar_subquery()
        # Someone who is already a customer isn't changed by this (R51).
        new_customer = (contacts.c.id == contact_id) & (contacts.c.status != "Customer")
        connection.execute(update(contacts).where(new_customer).values(status="Customer", updated_by=saved_by))


def _column(connection: Connection, stage: str) -> list[int]:
    ordered = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return list(connection.scalars(ordered))


def _renumber(connection: Connection, ordered_ids: list[int]) -> None:
    if ordered_ids:
        connection.execute(
            update(deals).where(deals.c.id == bindparam("deal_id")).values(position=bindparam("place")),
            [{"deal_id": deal_id, "place": place} for place, deal_id in enumerate(ordered_ids)],
        )


def _put_first(connection: Connection, deal_id: int, stage: str) -> None:
    others = [other for other in _column(connection, stage) if other != deal_id]
    _renumber(connection, [deal_id, *others])


def _put_before(connection: Connection, deal_id: int, stage: str, before_id: int | None) -> None:
    """Puts the deal right above `before_id`, or at the end if that deal isn't in this column."""
    column = [other for other in _column(connection, stage) if other != deal_id]
    place = column.index(before_id) if before_id in column else len(column)
    _renumber(connection, [*column[:place], deal_id, *column[place:]])


@router.get("", response_model=list[schemas.Deal])
def list_deals(db: Db):
    with db.read() as connection:
        return connection.execute(deals_query()).mappings().all()


@router.post("", response_model=schemas.Deal, status_code=201)
def create_deal(body: schemas.DealIn, db: Db, person: CurrentPerson):
    with db.write() as connection:
        result = apply_stage(None, body.stage, clock.today(), body.probability, body.close_date)
        links = _links(connection, body, result, saved_pair=(), saved_by=person.email)
        values = {"name": body.name, "value_cents": body.value_cents, "position": 0}
        added = {"created_at": clock.now(), "created_by": person.email}
        deal_id = add_row(connection, deals, values | added | links | vars(result.fields))
        _put_first(connection, deal_id, body.stage)
        _record_stage_change(connection, deal_id, None, result, person.email)
        saved = _get(connection, deal_id)
    return saved


@router.get("/{deal_id}", response_model=schemas.Deal)
def get_deal(deal_id: int, db: Db):
    with db.read() as connection:
        return _get(connection, deal_id)


@router.patch("/{deal_id}", response_model=schemas.Deal)
def update_deal(deal_id: int, body: schemas.DealIn, db: Db, person: CurrentPerson):
    with db.write() as connection:
        before = _get(connection, deal_id)
        result = apply_stage(_stage_fields(before), body.stage, clock.today(), body.probability, body.close_date)
        links = _links(connection, body, result, (before["organization_id"], before["contact_id"]), person.email)
        values = {"name": body.name, "value_cents": body.value_cents, "updated_by": person.email}
        connection.execute(update(deals).where(deals.c.id == deal_id).values(values | links | vars(result.fields)))
        if before["stage"] != body.stage:
            _put_first(connection, deal_id, body.stage)
        _record_stage_change(connection, deal_id, before["stage"], result, person.email)
        saved = _get(connection, deal_id)
    return saved


@router.post("/{deal_id}/move", response_model=schemas.Deal)
def move_deal(deal_id: int, body: schemas.Move, db: Db, person: CurrentPerson):
    """Moves a card on the board. It isn't an edit, so a blank link doesn't matter (R18)."""
    with db.write() as connection:
        before = _get(connection, deal_id)
        result = apply_stage(_stage_fields(before), body.stage, clock.today())
        if before["stage"] != body.stage:
            values = vars(result.fields) | {"updated_by": person.email}
            connection.execute(update(deals).where(deals.c.id == deal_id).values(values))
            _renumber(connection, _column(connection, before["stage"]))
        _put_before(connection, deal_id, body.stage, body.before_deal_id)
        _record_stage_change(connection, deal_id, before["stage"], result, person.email)
        saved = _get(connection, deal_id)
    return saved


@router.get("/{deal_id}/delete-impact", response_model=schemas.DealImpact)
def deal_delete_impact(deal_id: int, db: Db):
    with db.read() as connection:
        _get(connection, deal_id)
        return count_for_delete(connection, activities.c.deal_id == deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, db: Db) -> None:
    with db.write() as connection:
        _get(connection, deal_id)
        connection.execute(delete(deals).where(deals.c.id == deal_id))
