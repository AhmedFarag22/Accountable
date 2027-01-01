"""Gets the database ready: up to date, and filled with sample data when new."""

from sqlalchemy import Connection, delete, insert, select

from backend import clock
from backend.company import sample_data as sample_company
from backend.crm import sample_data
from backend.db import migrate
from backend.db.database import Database, continue_ids
from backend.db.tables import RECORD_TABLES, app_meta, company_settings
from backend.products import sample_data as sample_products

SET_UP = "set_up"


def is_set_up(connection: Connection) -> bool:
    return connection.scalar(select(app_meta.c.value).where(app_meta.c.key == SET_UP)) is not None


def mark_set_up(connection: Connection) -> None:
    """Recorded with the data it describes, so a cleared database is never refilled."""
    connection.execute(delete(app_meta).where(app_meta.c.key == SET_UP))
    connection.execute(insert(app_meta).values(key=SET_UP, value=clock.now().isoformat()))


def fill_with_sample_data(connection: Connection) -> None:
    sample_data.fill(connection, clock.now())
    sample_products.fill(connection, clock.now())
    sample_company.fill(connection, clock.now())
    continue_ids(connection)


def replace_records(database: Database, with_sample_data: bool) -> None:
    """The company settings too. In one transaction, so a failure leaves everything as it was (R38)."""
    with database.write() as connection:
        migrate.migrate(connection)
        for table in (company_settings, *reversed(RECORD_TABLES)):
            connection.execute(delete(table))
        if with_sample_data:
            fill_with_sample_data(connection)
        mark_set_up(connection)


def prepare(database: Database) -> None:
    """In one transaction, so two copies starting together can't both do it."""
    with database.write() as connection:
        migrate.migrate(connection)
        if not is_set_up(connection):
            fill_with_sample_data(connection)
            mark_set_up(connection)
