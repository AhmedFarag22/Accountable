"""What the app would send to Postgres. The tests have no Postgres to send it to."""

import re
import socketserver
import struct
import threading
import traceback
from contextlib import contextmanager
from datetime import datetime

import pytest
from sqlalchemy import BigInteger, insert, make_url
from sqlalchemy.dialects import postgresql

from backend import startup
from backend.db import migrate
from backend.db.database import Database, DatabaseError
from backend.db.tables import RECORD_TABLES, activities, contacts, deals, metadata, organizations

NOW = datetime(2026, 12, 25, 10)


class Recorder:
    """Stands in for the engine and its connection, and notes each statement."""

    dialect = postgresql.dialect()

    def __init__(self):
        self.sent: list[str] = []

    @contextmanager
    def begin(self):
        yield self

    def execute(self, statement, rows=None):
        compiled = statement.compile(dialect=self.dialect)
        self.sent.append(f"{compiled} {rows or compiled.params}")


@pytest.fixture
def postgres(monkeypatch):
    database = Database(make_url("postgresql+psycopg://postgres:password@127.0.0.1/postgres"))
    monkeypatch.setattr(database, "engine", Recorder())
    return database


def position(sent: list[str], *words: str) -> int:
    [found] = [i for i, statement in enumerate(sent) if all(word in statement for word in words)]
    return found


def test_every_table_gets_row_level_security():
    sql = migrate.postgres_sql()
    created = set(re.findall(r"CREATE TABLE (\w+)", sql))
    assert created == {*metadata.tables, "alembic_version"}
    assert set(re.findall(r"ALTER TABLE (\w+) ENABLE ROW LEVEL SECURITY", sql)) == created


def test_money_is_64_bit():
    money = [c for table in metadata.tables.values() for c in table.columns if c.name.endswith("_cents")]
    assert money and all(isinstance(column.type, BigInteger) for column in money)
    sql = migrate.postgres_sql()
    assert "ALTER TABLE deals ALTER COLUMN value_cents TYPE BIGINT" in sql
    assert "unit_price_cents BIGINT NOT NULL" in sql


def test_existing_records_get_a_person_before_one_is_required():
    """Products came later, and have needed one from the start."""
    sql = migrate.postgres_sql()
    for table in (organizations, contacts, deals, activities):
        steps = [
            f"ALTER TABLE {table.name} ADD COLUMN created_by TEXT;",
            f"ALTER TABLE {table.name} ADD COLUMN updated_by TEXT;",
            f"UPDATE {table.name} SET created_by='sample';",
            f"ALTER TABLE {table.name} ALTER COLUMN created_by SET NOT NULL;",
        ]
        places = [sql.index(step) for step in steps]
        assert places == sorted(places)


def test_a_write_takes_the_lock_first(postgres):
    with postgres.write() as connection:
        connection.execute(
            insert(organizations).values(name="Harbor Foods", created_at=NOW, created_by="jane.smith@example.com")
        )
    sent = postgres.engine.sent
    lock = position(sent, "pg_advisory_xact_lock")
    assert position(sent, "lock_timeout") < lock < position(sent, "INSERT INTO organizations")


def test_seeding_moves_the_id_counters_on(postgres, monkeypatch):
    monkeypatch.setattr(migrate, "migrate", lambda connection: None)
    startup.replace_records(postgres, with_sample_data=True)
    sent = postgres.engine.sent
    for table in RECORD_TABLES:
        moved = position(sent, "setval", f"max({table.name}.id)", f"'{table.name}'")
        assert position(sent, f"INSERT INTO {table.name} ") < moved
        # Postgres never undoes a move, so going back would outlast a seed that fails.
        assert re.search(r"setval\(.*greatest\(.*nextval\(", sent[moved], re.DOTALL)


def test_the_company_settings_have_no_id_counter():
    """The app sets the id, so there's no counter for seeding to move on."""
    [table] = re.findall(r"CREATE TABLE company_settings \((.*?)\n\);", migrate.postgres_sql(), re.DOTALL)
    assert re.search(r"^\s*id INTEGER NOT NULL,", table)
    assert "SERIAL" not in table and "IDENTITY" not in table


def test_seeding_replaces_the_company_settings(postgres, monkeypatch):
    monkeypatch.setattr(migrate, "migrate", lambda connection: None)
    startup.replace_records(postgres, with_sample_data=True)
    sent = postgres.engine.sent
    assert position(sent, "DELETE FROM company_settings") < position(sent, "INSERT INTO company_settings", "Larkfield")
    assert not any("setval" in statement and "company_settings" in statement for statement in sent)


class RefuseEncryption(socketserver.BaseRequestHandler):
    """A server that answers as Postgres does without encryption, so the connection fails."""

    def handle(self):
        self.request.recv(8)
        self.request.sendall(b"N")


@contextmanager
def answering(handler):
    """Runs a stand-in server on this computer, and gives its port."""
    with socketserver.TCPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True).start()
        yield server.server_address[1]
        server.shutdown()


def test_a_failed_connection_never_shows_the_address():
    with answering(RefuseEncryption) as port:
        database = Database(make_url(f"postgresql+psycopg://some.user:s3cr3t@127.0.0.1:{port}/some_name"))
        with pytest.raises(DatabaseError) as caught, database.write():
            pass
    shown = "".join(traceback.format_exception(caught.value))
    assert "DATABASE_URL" in shown
    for part in ("s3cr3t", "some.user", "127.0.0.1", str(port), "some_name"):
        assert part not in shown


def message(kind: bytes, body: bytes) -> bytes:
    return kind + struct.pack("!i", len(body) + 4) + body


class BreakARule(socketserver.StreamRequestHandler):
    """A server that accepts anyone, then fails each statement as Postgres does
    when a row breaks a rule, with the row's values in the details."""

    READY = message(b"Z", b"I")
    ERROR = message(b"E", b"SERROR\0C23514\0Mbreaks a rule\0DFailing row contains (Dana Reyes).\0\0")

    def handle(self):
        [length] = struct.unpack("!i", self.rfile.read(4))
        self.rfile.read(length - 4)
        encoding = message(b"S", b"client_encoding\0UTF8\0")
        self.wfile.write(message(b"R", struct.pack("!i", 0)) + encoding + self.READY)
        while (kind := self.rfile.read(1)) not in (b"", b"X"):
            [length] = struct.unpack("!i", self.rfile.read(4))
            body = self.rfile.read(length - 4)
            if kind == b"Q" and body.startswith((b"BEGIN", b"ROLLBACK")):
                self.wfile.write(message(b"C", body) + self.READY)
            elif kind in (b"Q", b"S"):
                self.wfile.write(self.ERROR + self.READY)


def test_an_error_from_postgres_never_shows_the_row():
    with answering(BreakARule) as port:
        database = Database(
            make_url(f"postgresql+psycopg://postgres:password@127.0.0.1:{port}/postgres?sslmode=disable")
        )
        with pytest.raises(Exception, match="breaks a rule") as caught, database.write():
            pass
        database.close()
    assert "Dana Reyes" not in "".join(traceback.format_exception(caught.value))
