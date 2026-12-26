"""The connection to the SQLite file."""

import sqlite3
import threading
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends, Request
from sqlalchemy import Connection, Engine, Table, create_engine, event, insert

BUSY_SECONDS = 15


def open_engine(path: Path, enforce_links: bool = True) -> Engine:
    """With autocommit=False, everything in a transaction can be undone,
    including changes to the tables themselves."""
    engine = create_engine(
        f"sqlite:///{path.as_posix()}",
        connect_args={"autocommit": False, "timeout": BUSY_SECONDS},
    )

    @event.listens_for(engine, "connect")
    def set_links(connection: sqlite3.Connection, _) -> None:
        connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, enforce_links)

    return engine


class Database:
    def __init__(self, path: Path):
        self.path = path
        self.engine = open_engine(path)
        self._writing = threading.Lock()

    @contextmanager
    def read(self) -> Generator[Connection]:
        with self.engine.connect() as connection:
            yield connection

    @contextmanager
    def write(self) -> Generator[Connection]:
        """One transaction, saved when the block ends and undone if it fails.

        Leave the block before replying, so a failed save is reported. One
        write runs at a time, as SQLite allows only one.
        """
        with self._writing, self.engine.begin() as connection:
            yield connection

    def close(self) -> None:
        self.engine.dispose()


def add_row(connection: Connection, table: Table, values: dict[str, Any]) -> int:
    """Returns the new row's id."""
    return connection.execute(insert(table).values(values).returning(table.c.id)).scalar_one()


def _of_this_app(request: Request) -> Database:
    return request.app.state.database


Db = Annotated[Database, Depends(_of_this_app)]
