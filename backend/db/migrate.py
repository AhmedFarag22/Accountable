"""Brings a database up to date with tables.py."""

import io
import sqlite3
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import Connection

from backend.db.database import DatabaseError

SCRIPTS = Path(__file__).parent / "migrations"


def _config(output: io.StringIO | None = None) -> Config:
    config = Config(output_buffer=output)
    # Alembic reads % as the start of a setting's name.
    config.set_main_option("script_location", str(SCRIPTS).replace("%", "%%"))
    return config


def current_version(connection: Connection) -> str | None:
    """None for a new database."""
    return MigrationContext.configure(connection).get_current_revision()


def _check_not_newer(connection: Connection) -> None:
    known = {script.revision for script in ScriptDirectory.from_config(_config()).walk_revisions()}
    if current_version(connection) not in known | {None}:
        raise DatabaseError("The database was last used by a newer version of Accountable. Update this one first.")


@contextmanager
def _links_off(connection: Connection) -> Generator[None]:
    """Rebuilding a table, which only SQLite needs, would otherwise delete the
    records linked to it."""
    file = connection.connection.driver_connection
    if not isinstance(file, sqlite3.Connection):
        yield
        return
    file.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, False)
    try:
        yield
    finally:
        file.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)


def migrate(connection: Connection, to: str = "head") -> None:
    """Part of the caller's transaction, so a failure there undoes this too."""
    _check_not_newer(connection)
    config = _config()
    config.attributes["connection"] = connection
    with _links_off(connection):
        command.upgrade(config, to)


def postgres_sql() -> str:
    """What every migration would run on Postgres, without needing one."""
    output = io.StringIO()
    command.upgrade(_config(output), "head", sql=True)
    return output.getvalue()
