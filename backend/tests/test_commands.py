import sqlite3
from datetime import datetime

import pytest
from sqlalchemy import func, insert, select

from backend import commands, config, startup
from backend.crm import sample_data
from backend.db import copies, migrate
from backend.db.database import Database
from backend.db.tables import RECORD_TABLES, contacts, organizations

SAMPLE = [25, 60, 70, 200]
EMPTY = [0, 0, 0, 0]


def counts(database):
    with database.read() as connection:
        return [connection.scalar(select(func.count()).select_from(table)) for table in RECORD_TABLES]


def names(database):
    with database.read() as connection:
        return connection.scalars(select(organizations.c.name)).all()


@pytest.fixture
def app_open():
    """The database as the running app has it: open, with a connection in use."""
    database = Database(config.database_path())
    startup.prepare(database)
    counts(database)
    yield database
    database.close()


def add_own_record(database, name="My first customer"):
    with database.write() as connection:
        connection.execute(insert(organizations).values(name=name, created_at=datetime(2026, 12, 25)))


def test_a_new_database_gets_sample_data(app_open):
    assert counts(app_open) == SAMPLE
    assert copies.list_copies() == []


def test_seed_while_the_app_is_open(app_open, capsys):
    add_own_record(app_open)
    assert commands.main(["seed"]) == 0
    assert counts(app_open) == SAMPLE
    [copy] = copies.list_copies()
    assert copy.name == "accountable-2026-12-25-100000.db"
    assert str(copy) in capsys.readouterr().out


def test_clear_stays_empty_after_a_restart(app_open):
    assert commands.main(["clear"]) == 0
    assert counts(app_open) == EMPTY
    app_open.close()
    restarted = Database(config.database_path())
    startup.prepare(restarted)
    assert counts(restarted) == EMPTY
    restarted.close()


def test_restore_brings_back_the_copy_and_saves_the_current_data(app_open, capsys):
    add_own_record(app_open)
    commands.main(["clear"])
    [copy] = copies.list_copies()
    add_own_record(app_open, "Added after clearing")
    capsys.readouterr()

    assert commands.main(["restore"]) == 0
    assert copy.name in capsys.readouterr().out

    assert commands.main(["restore", copy.name]) == 0
    assert "My first customer" in names(app_open)
    assert counts(app_open) == [26, 60, 70, 200]

    newest = next(file for file in copies.list_copies() if file != copy)
    assert commands.main(["restore", str(newest)]) == 0
    assert names(app_open) == ["Added after clearing"]


def test_commands_work_before_the_app_has_ever_started(capsys):
    assert commands.main(["restore"]) == 0
    assert "no saved copies yet" in capsys.readouterr().out
    assert commands.main(["clear"]) == 0
    database = Database(config.database_path())
    startup.prepare(database)
    assert counts(database) == EMPTY
    database.close()


@pytest.mark.parametrize("arguments", [["seed"], ["clear"], ["restore"]])
def test_a_failed_copy_changes_nothing(app_open, capsys, arguments):
    add_own_record(app_open)
    if arguments == ["restore"]:
        other = config.data_dir() / "elsewhere.db"
        copies.load_into(config.database_path(), other)
        arguments = ["restore", str(other)]
        add_own_record(app_open, "Newer")
    before = counts(app_open)
    # A file where the folder should be, so nothing can be saved in it.
    config.backups_dir().write_text("in the way")
    assert commands.main(arguments) == 1
    error = capsys.readouterr().err
    assert "couldn't be saved" in error and "Nothing was changed" in error
    assert counts(app_open) == before


def test_a_seed_that_fails_partway_changes_nothing(app_open, capsys, monkeypatch):
    add_own_record(app_open)
    before = counts(app_open)
    rows = sample_data.build(datetime(2026, 12, 25, 10))
    rows["activities"][-1]["type"] = "not allowed"
    monkeypatch.setattr(sample_data, "build", lambda now: rows)
    assert commands.main(["seed"]) == 1
    assert "Nothing was changed" in capsys.readouterr().err
    assert counts(app_open) == before
    assert "My first customer" in names(app_open)


def test_a_restore_that_fails_partway_changes_nothing(app_open, capsys, monkeypatch):
    commands.main(["seed"])
    [copy] = copies.list_copies()
    add_own_record(app_open)

    def stop(path, to="head"):
        raise RuntimeError("stopped")

    monkeypatch.setattr(migrate, "migrate", stop)
    assert commands.main(["restore", copy.name]) == 1
    assert "My first customer" in names(app_open)
    assert not list(config.data_dir().glob("restoring-*"))


def test_files_that_are_not_copies_are_refused(app_open, capsys):
    text = config.data_dir() / "notes.db"
    text.write_text("This is not a database, however long it goes on. " * 50)
    other = config.data_dir() / "other.db"
    with sqlite3.connect(other) as connection:
        connection.execute("CREATE TABLE things (id INTEGER)")
    connection.close()
    empty = config.data_dir() / "empty.db"
    empty.touch()
    before = counts(app_open)
    for file in (text, other, empty, config.data_dir() / "missing.db"):
        assert commands.main(["restore", str(file)]) == 1
        assert "Nothing was changed" in capsys.readouterr().err
    assert counts(app_open) == before
    assert copies.list_copies() == []


def damage(file, first_page, last_page):
    data = bytearray(file.read_bytes())
    data[first_page * 4096 : last_page * 4096] = b"\xff" * ((last_page - first_page) * 4096)
    file.write_bytes(data)


def test_a_damaged_copy_is_refused(app_open, capsys):
    commands.main(["seed"])
    [copy] = copies.list_copies()
    whole = copy.read_bytes()
    add_own_record(app_open)
    before = counts(app_open)

    pages = len(whole) // 4096
    for page in range(1, pages):
        copy.write_bytes(whole)
        damage(copy, page, page + 1)
        assert commands.main(["restore", copy.name]) == 1, f"page {page}"
        assert "Nothing was changed" in capsys.readouterr().err

    # Sound as far as SQLite is concerned, but the app couldn't show it.
    copy.write_bytes(whole)
    with sqlite3.connect(copy) as connection:
        connection.execute("UPDATE deals SET close_date = 'soon' WHERE id = 1")
    connection.close()
    assert commands.main(["restore", copy.name]) == 1
    assert "is damaged" in capsys.readouterr().err

    assert counts(app_open) == before
    assert "My first customer" in names(app_open)
    assert copies.list_copies() == [copy]


@pytest.mark.parametrize("contents", [b"A" * 40_960, None], ids=["not a database", "cut in half"])
def test_damaged_data_can_be_moved_away_and_a_copy_restored(capsys, contents):
    commands.main(["seed"])
    commands.main(["seed"])
    [copy] = copies.list_copies()
    live = config.database_path()
    whole = live.read_bytes()
    damaged = contents or whole[: len(whole) // 8192 * 4096]
    live.write_bytes(damaged)
    capsys.readouterr()

    assert commands.main(["restore", copy.name]) == 1
    error = capsys.readouterr().err
    assert "Your data file is damaged" in error and str(live) in error
    assert live.read_bytes() == damaged

    live.rename(live.with_name("damaged.db"))
    assert commands.main(["restore", copy.name]) == 0
    database = Database(live)
    assert counts(database) == SAMPLE
    database.close()


def test_a_copy_from_a_newer_version_is_refused(app_open, capsys):
    newer = config.data_dir() / "newer.db"
    copies.load_into(config.database_path(), newer)
    with sqlite3.connect(newer) as connection:
        connection.execute("UPDATE alembic_version SET version_num = '9999'")
    connection.close()
    assert commands.main(["restore", str(newer)]) == 1
    assert "newer version" in capsys.readouterr().err


def test_an_older_copy_is_updated(app_open, tmp_path, monkeypatch):
    """A copy from version 0001 is restored into an app with a version 0002."""
    commands.main(["seed"])
    [copy] = copies.list_copies()
    scripts = tmp_path / "migrations"
    (scripts / "versions").mkdir(parents=True)
    for file in ("env.py", "versions/0001_the_first_five_tables.py"):
        (scripts / file).write_text((migrate.SCRIPTS / file).read_text(encoding="utf-8"), encoding="utf-8")
    (scripts / "versions" / "0002_later.py").write_text(
        "import sqlalchemy as sa\nfrom alembic import op\n"
        'revision, down_revision, branch_labels, depends_on = "0002", "0001", None, None\n'
        'def upgrade():\n    op.add_column("contacts", sa.Column("birthday", sa.Date()))\n',
        encoding="utf-8",
    )
    monkeypatch.setattr(migrate, "SCRIPTS", scripts)
    assert commands.main(["restore", copy.name]) == 0
    assert migrate.current_version(config.database_path()) == "0002"
    assert migrate.current_version(copy) == "0001"
    assert counts(app_open) == SAMPLE
    with app_open.read() as connection:
        assert connection.scalar(select(func.count()).select_from(contacts)) == 60


def test_an_unknown_command_explains_itself(capsys):
    assert commands.main(["restart"]) == 2
    assert "npm run seed" in capsys.readouterr().out
