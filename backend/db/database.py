"""The connection to the team's Postgres or the practice SQLite file."""

import sqlite3
import threading
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path
from typing import Annotated, Any

import psycopg
from fastapi import Depends, Request
from sqlalchemy import URL, Connection, Engine, Table, create_engine, event, false, func, insert, select, update
from sqlalchemy.exc import OperationalError

from backend.db.tables import RECORD_TABLES, app_meta

WAIT_SECONDS = 15
CONNECT_SECONDS = 10
# Supabase's free plan allows 15 at once, and a deploy, npm start and a command can overlap.
CONNECTIONS = 3
# Any number does, as long as every copy of the app uses the same one.
WRITE_LOCK = 20261225


class DatabaseError(Exception):
    """A problem with the whole database, in words that never hold its address."""


def _sqlite_engine(url: URL) -> Engine:
    """With autocommit=False, everything in a transaction can be undone,
    including changes to the tables themselves."""
    if url.database:
        Path(url.database).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(url, hide_parameters=True, connect_args={"autocommit": False, "timeout": WAIT_SECONDS})

    @event.listens_for(engine, "connect")
    def enforce_links(connection: sqlite3.Connection, _) -> None:
        connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)

    return engine


class _PrivateCursor(psycopg.Cursor):
    """Postgres adds the row's values to some errors, and errors are logged.
    This keeps only the first line, such as which rule was broken."""

    def execute(self, *arguments, **options):
        with _without_details():
            return super().execute(*arguments, **options)

    def executemany(self, *arguments, **options):
        with _without_details():
            return super().executemany(*arguments, **options)


@contextmanager
def _without_details() -> Generator[None]:
    try:
        yield
    except psycopg.Error as error:
        if error.diag.message_primary:
            error.args = (error.diag.message_primary,)
        raise


def _postgres_engine(url: URL) -> Engine:
    if "sslmode" not in url.query:
        url = url.update_query_dict({"sslmode": "require"})
    engine = create_engine(
        url,
        hide_parameters=True,
        pool_size=CONNECTIONS,
        max_overflow=0,
        pool_pre_ping=True,
        connect_args={
            "connect_timeout": CONNECT_SECONDS,
            "cursor_factory": _PrivateCursor,
            # A pooler can hand each transaction to another connection, which has no statements prepared.
            "prepare_threshold": None,
        },
    )

    @event.listens_for(engine, "do_connect")
    def connect(dialect, _, arguments, options):
        try:
            return dialect.connect(*arguments, **options)
        except Exception:  # noqa: BLE001 - the original error holds the server, the user or more, so it's dropped
            raise DatabaseError(
                "Accountable couldn't connect to the team database. This computer may be offline, the Supabase "
                "project may be paused, or DATABASE_URL may have the wrong password or server."
            ) from None

    return engine


def _take_write_lock(connection: Connection) -> None:
    """Held until the transaction ends, so it's let go even if the app crashes."""
    if connection.dialect.name == "postgresql":
        connection.execute(select(func.set_config("lock_timeout", f"{WAIT_SECONDS}s", True)))
        connection.execute(select(func.pg_advisory_xact_lock(WRITE_LOCK)))
        return
    try:
        # Changes no row. After reading first, SQLite would refuse a second writer instead of letting it wait.
        connection.execute(update(app_meta).where(false()).values(value=""))
    except OperationalError:
        # A new file has no tables yet. A file still locked fails again at the first change.
        pass


class Database:
    def __init__(self, url: URL):
        self.engine = _sqlite_engine(url) if url.get_backend_name() == "sqlite" else _postgres_engine(url)
        self._writing = threading.Lock()

    @contextmanager
    def read(self) -> Generator[Connection]:
        """Everything read in the block is as of the same moment."""
        engine = self.engine
        if engine.dialect.name == "postgresql":
            engine = engine.execution_options(isolation_level="REPEATABLE READ", postgresql_readonly=True)
        with engine.connect() as connection:
            yield connection

    @contextmanager
    def write(self) -> Generator[Connection]:
        """One transaction, saved when the block ends and undone if it fails.

        Leave the block before replying, so a failed save is reported. One
        write runs at a time, between every copy of the app and the commands.
        """
        with self._writing, self.engine.begin() as connection:
            _take_write_lock(connection)
            yield connection

    def close(self) -> None:
        self.engine.dispose()


def add_row(connection: Connection, table: Table, values: dict[str, Any]) -> int:
    """Returns the new row's id."""
    return connection.execute(insert(table).values(values).returning(table.c.id)).scalar_one()


def continue_ids(connection: Connection) -> None:
    """After adding rows with ids of their own. Postgres counts apart from the
    rows, so it would give the next record an id already in use.

    Postgres doesn't undo this if the transaction fails, so a count never goes
    back: the old records, with their higher ids, would still be there (R38)."""
    if connection.dialect.name != "postgresql":
        return
    for table in RECORD_TABLES:
        counter = func.pg_get_serial_sequence(table.name, "id")
        after_rows = select(func.coalesce(func.max(table.c.id), 0) + 1).scalar_subquery()
        next_id = func.greatest(after_rows, func.nextval(counter))
        connection.execute(select(func.setval(counter, next_id, false())))


def _of_this_app(request: Request) -> Database:
    return request.app.state.database


Db = Annotated[Database, Depends(_of_this_app)]
