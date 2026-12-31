from datetime import datetime

from fastapi import APIRouter
from sqlalchemy import Connection, delete, func, insert, or_, select, update

from backend import clock
from backend.auth.guard import CurrentPerson
from backend.crm import schemas
from backend.db.database import Db, add_row
from backend.db.tables import activities, contacts, deals, organizations
from backend.errors import AppError, field_error, not_found

router = APIRouter(prefix="/api")


def activities_query():
    """Newest first, even when several happened in the same minute."""
    return (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
            organizations.c.name.label("organization_name"),
        )
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .outerjoin(
            organizations, organizations.c.id == func.coalesce(contacts.c.organization_id, deals.c.organization_id)
        )
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    )


def _get(connection: Connection, activity_id: int):
    row = connection.execute(activities_query().where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise not_found("activity")
    return row


def _get_editable(connection: Connection, activity_id: int):
    row = _get(connection, activity_id)
    if row["type"] == "stage_change":
        raise AppError("Stage changes are a record of what happened, so they can't be changed or deleted.")
    return row


def _check_exists(connection: Connection, table, record_id: int, kind: str) -> None:
    if connection.scalar(select(table.c.id).where(table.c.id == record_id)) is None:
        raise not_found(kind)


def _not_in_the_future(moment: datetime) -> datetime:
    if moment > clock.now():
        raise field_error("occurred_at", "This can't be in the future. Use the follow-up date for what's next.")
    return moment


def add_stage_entry(
    connection: Connection, deal_id: int, text: str, from_stage: str, to_stage: str, saved_by: str
) -> None:
    now = clock.now()
    connection.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal_id,
            description=text,
            from_stage=from_stage,
            to_stage=to_stage,
            occurred_at=now,
            created_at=now,
            created_by=saved_by,
        )
    )


def count_for_delete(connection: Connection, parent) -> dict[str, int]:
    """What goes with a contact or deal when it's deleted. `parent` picks its activities."""
    is_stage_entry = activities.c.type == "stage_change"
    waiting = activities.c.follow_up_date.is_not(None) & activities.c.done.is_(False)
    row = connection.execute(
        select(
            func.count().filter(~is_stage_entry).label("activities"),
            func.count().filter(waiting).label("follow_ups"),
            func.count().filter(is_stage_entry).label("stage_entries"),
        )
        .select_from(activities)
        .where(parent)
    )
    return dict(row.mappings().one())


@router.get("/contacts/{contact_id}/timeline", response_model=list[schemas.Activity])
def contact_timeline(contact_id: int, db: Db):
    """Their own activities, and those on deals where they are the main contact."""
    with db.read() as connection:
        _check_exists(connection, contacts, contact_id, "contact")
        theirs = or_(activities.c.contact_id == contact_id, deals.c.contact_id == contact_id)
        return connection.execute(activities_query().where(theirs)).mappings().all()


@router.get("/deals/{deal_id}/timeline", response_model=list[schemas.Activity])
def deal_timeline(deal_id: int, db: Db):
    with db.read() as connection:
        _check_exists(connection, deals, deal_id, "deal")
        return connection.execute(activities_query().where(activities.c.deal_id == deal_id)).mappings().all()


@router.post("/activities", response_model=schemas.Activity, status_code=201)
def create_activity(body: schemas.ActivityIn, db: Db, person: CurrentPerson):
    if (body.contact_id is None) == (body.deal_id is None):
        raise AppError("An activity belongs to one contact or one deal.")
    with db.write() as connection:
        if body.contact_id is not None:
            _check_exists(connection, contacts, body.contact_id, "contact")
        if body.deal_id is not None:
            _check_exists(connection, deals, body.deal_id, "deal")
        now = clock.now()
        occurred_at = _not_in_the_future(body.occurred_at or now)
        added = {"occurred_at": occurred_at, "created_at": now, "created_by": person.email}
        new_id = add_row(connection, activities, body.model_dump() | added)
        saved = _get(connection, new_id)
    return saved


@router.patch("/activities/{activity_id}", response_model=schemas.Activity)
def update_activity(activity_id: int, body: schemas.ActivityPatch, db: Db, person: CurrentPerson):
    changes = body.model_dump(exclude_unset=True)
    with db.write() as connection:
        before = _get_editable(connection, activity_id)
        if "occurred_at" in changes:
            if changes["occurred_at"] is None:
                raise field_error("occurred_at", "This is required.")
            _not_in_the_future(changes["occurred_at"])
        follow_up_date = changes.get("follow_up_date", before["follow_up_date"])
        if follow_up_date is None:
            # Without a follow-up there is nothing to have done.
            changes["done"] = False
        elif follow_up_date != before["follow_up_date"]:
            # A new date is something new to do.
            changes.setdefault("done", False)
        changes["updated_by"] = person.email
        connection.execute(update(activities).where(activities.c.id == activity_id).values(changes))
        saved = _get(connection, activity_id)
    return saved


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: int, db: Db) -> None:
    with db.write() as connection:
        _get_editable(connection, activity_id)
        connection.execute(delete(activities).where(activities.c.id == activity_id))
