"""The company's details for its documents, one set for the whole team (R59)."""

from fastapi import APIRouter
from sqlalchemy import Connection, insert, select, update

from backend import clock
from backend.auth.guard import CurrentPerson
from backend.company import schemas
from backend.db.database import Db
from backend.db.tables import company_settings

router = APIRouter(prefix="/api/company-settings")


def _get(connection: Connection):
    row = connection.execute(select(company_settings)).mappings().first()
    return dict.fromkeys(company_settings.columns.keys()) if row is None else row


@router.get("", response_model=schemas.CompanySettings)
def get_company_settings(db: Db):
    with db.read() as connection:
        return _get(connection)


@router.patch("", response_model=schemas.CompanySettings)
def save_company_settings(body: schemas.CompanySettingsIn, db: Db, person: CurrentPerson):
    with db.write() as connection:
        values = body.model_dump() | {"updated_at": clock.now(), "updated_by": person.email}
        if connection.execute(update(company_settings).values(values)).rowcount == 0:
            connection.execute(insert(company_settings).values(values))
        saved = _get(connection)
    return saved
