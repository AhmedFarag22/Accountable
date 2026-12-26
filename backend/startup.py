"""Gets the database ready: up to date, and filled with sample data when new."""

from sqlalchemy import Connection, delete, insert, select

from backend import clock
from backend.crm import sample_data
from backend.db import copies, migrate
from backend.db.database import Database
from backend.db.tables import RECORD_TABLES, app_meta

SET_UP = "set_up"


def is_set_up(connection: Connection) -> bool:
    return connection.scalar(select(app_meta.c.value).where(app_meta.c.key == SET_UP)) is not None


def mark_set_up(connection: Connection) -> None:
    """Recorded with the data it describes, so a cleared database is never refilled."""
    connection.execute(delete(app_meta).where(app_meta.c.key == SET_UP))
    connection.execute(insert(app_meta).values(key=SET_UP, value=clock.now().isoformat()))


def bring_up_to_date(database: Database) -> None:
    """Applies new migrations, after saving a copy of any existing data."""
    database.path.parent.mkdir(parents=True, exist_ok=True)
    version = migrate.current_version(database.path)
    if version == migrate.versions()[0]:
        return
    if version is not None:
        copies.save_copy(database.path)
    migrate.migrate(database.path)


def replace_records(database: Database, with_sample_data: bool) -> None:
    """In one transaction, so a failure leaves the records as they were."""
    with database.write() as connection:
        for table in reversed(RECORD_TABLES):
            connection.execute(delete(table))
        if with_sample_data:
            sample_data.fill(connection, clock.now())
        mark_set_up(connection)


def prepare(database: Database) -> None:
    bring_up_to_date(database)
    with database.read() as connection:
        ready = is_set_up(connection)
    if not ready:
        replace_records(database, with_sample_data=True)
