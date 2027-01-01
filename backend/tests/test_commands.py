import io
import os
import threading
import traceback
from datetime import datetime

import pytest
from sqlalchemy import func, insert, select, update
from sqlalchemy.exc import IntegrityError

from backend import commands, config, startup
from backend.company import sample_data as sample_company
from backend.crm import sample_data
from backend.db.database import Database
from backend.db.tables import RECORD_TABLES, app_meta, company_settings, contacts, organizations

SAMPLE = [25, 60, 70, 200, 12]
EMPTY = [0, 0, 0, 0, 0]
SAMPLE_COMPANY = "Larkfield Business Systems"
OWN_COMPANY = "My own company"
SERVER = "aws-0-us-east-1.pooler.supabase.com"


def counts(database):
    with database.read() as connection:
        return [connection.scalar(select(func.count()).select_from(table)) for table in RECORD_TABLES]


def names(database):
    with database.read() as connection:
        return connection.scalars(select(organizations.c.name)).all()


def company(database):
    """The company name in the settings, or None when they're blank."""
    with database.read() as connection:
        return connection.scalar(select(company_settings.c.name))


def add_own_record(connection, name="My first customer"):
    connection.execute(
        insert(organizations).values(name=name, created_at=datetime(2026, 12, 25), created_by="jane.smith@example.com")
    )


@pytest.fixture
def app_open():
    """The database as the running app has it: open, with a connection in use."""
    database = Database(config.database_url())
    startup.prepare(database)
    with database.write() as connection:
        add_own_record(connection)
        connection.execute(update(company_settings).values(name=OWN_COMPANY, updated_by="jane.smith@example.com"))
    yield database
    database.close()


class Terminal(io.StringIO):
    """Somewhere a person can type."""

    def isatty(self):
        return True


@pytest.fixture
def team(app_open, monkeypatch):
    """Team settings. A file stands in for the team database, because the tests have no Postgres."""
    stand_in = config.database_url()
    monkeypatch.setattr(commands, "Database", lambda url: Database(stand_in))
    monkeypatch.setenv("DATABASE_URL", f"postgresql://postgres.abcdefgh:s3cr3t@{SERVER}:5432/postgres")
    monkeypatch.setenv("SUPABASE_URL", "https://abcdefgh.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_abc")
    return app_open


def test_a_new_database_gets_sample_data():
    database = Database(config.database_url())
    startup.prepare(database)
    assert counts(database) == SAMPLE
    assert company(database) == SAMPLE_COMPANY
    database.close()


def test_practice_seed_while_the_app_is_open(app_open, capsys):
    assert commands.main(["seed:practice"]) == 0
    assert counts(app_open) == SAMPLE
    assert "My first customer" not in names(app_open)
    assert company(app_open) == SAMPLE_COMPANY
    assert "sample data" in capsys.readouterr().out


def test_practice_clear_stays_empty_after_a_restart(app_open):
    assert commands.main(["clear:practice"]) == 0
    assert counts(app_open) == EMPTY
    assert company(app_open) is None
    app_open.close()
    restarted = Database(config.database_url())
    startup.prepare(restarted)
    assert counts(restarted) == EMPTY
    assert company(restarted) is None
    restarted.close()


def test_commands_work_before_the_app_has_ever_started():
    assert commands.main(["clear:practice"]) == 0
    database = Database(config.database_url())
    startup.prepare(database)
    assert counts(database) == EMPTY
    database.close()


def test_a_command_waits_for_a_save_in_progress(app_open):
    saving = threading.Event()

    def save():
        with app_open.write() as connection:
            add_own_record(connection, "Saved just before")
            saving.set()
            threading.Event().wait(0.2)

    saver = threading.Thread(target=save)
    saver.start()
    saving.wait()
    assert commands.main(["clear:practice"]) == 0
    saver.join()
    assert counts(app_open) == EMPTY


def test_other_saved_values_are_left_alone(app_open):
    """The key that signs practice tokens is one, so nobody is signed out."""
    with app_open.write() as connection:
        connection.execute(insert(app_meta).values(key="other", value="kept"))
    assert commands.main(["seed:practice"]) == 0
    with app_open.read() as connection:
        assert connection.scalar(select(app_meta.c.value).where(app_meta.c.key == "other")) == "kept"


def test_a_seed_after_a_clear_brings_the_made_up_company_back(app_open):
    assert commands.main(["clear:practice"]) == 0
    assert commands.main(["seed:practice"]) == 0
    assert company(app_open) == SAMPLE_COMPANY


def test_a_seed_that_fails_at_the_settings_changes_nothing(app_open, monkeypatch):
    monkeypatch.setitem(sample_company.LARKFIELD, "payment_terms_days", 400)
    before = counts(app_open)
    assert commands.main(["seed:practice"]) == 1
    assert counts(app_open) == before
    assert company(app_open) == OWN_COMPANY


def test_a_seed_that_fails_partway_changes_nothing(app_open, capsys, monkeypatch):
    rows = sample_data.build(datetime(2026, 12, 25, 10))
    rows["activities"][-1]["type"] = "not allowed"
    monkeypatch.setattr(sample_data, "build", lambda now: rows)
    before = counts(app_open)
    assert commands.main(["seed:practice"]) == 1
    assert "Nothing was changed" in capsys.readouterr().err
    assert counts(app_open) == before
    assert "My first customer" in names(app_open)
    assert company(app_open) == OWN_COMPANY


def test_a_failed_save_never_shows_what_was_being_saved(app_open):
    with pytest.raises(IntegrityError, match="CHECK") as caught, app_open.write() as connection:
        connection.execute(
            insert(contacts).values(
                name="Dana Reyes",
                status="Other",
                created_at=datetime(2026, 12, 25),
                created_by="jane.smith@example.com",
            )
        )
    assert "Dana Reyes" not in "".join(traceback.format_exception(caught.value))


@pytest.mark.parametrize(
    ("command", "left", "left_company"), [("seed", SAMPLE, SAMPLE_COMPANY), ("clear", EMPTY, None)]
)
def test_yes_changes_the_team_database(team, monkeypatch, capsys, command, left, left_company):
    monkeypatch.setattr("sys.stdin", Terminal("yes\n"))
    assert commands.main([command]) == 0
    assert counts(team) == left
    assert company(team) == left_company
    shown = capsys.readouterr().out
    assert SERVER in shown and "abcdefgh" in shown
    assert "Every record and the company settings will be deleted for the whole team" in shown
    assert "They can't be brought back." in shown
    assert "s3cr3t" not in shown


@pytest.mark.parametrize("command", ["seed", "clear"])
@pytest.mark.parametrize("answer", ["no\n", "\n", "y\n", "YES\n", "yes please\n", ""])
def test_any_other_answer_changes_nothing(team, monkeypatch, capsys, command, answer):
    before = counts(team)
    monkeypatch.setattr("sys.stdin", Terminal(answer))
    assert commands.main([command]) == 1
    assert counts(team) == before
    assert company(team) == OWN_COMPANY
    assert "Nothing was changed" in capsys.readouterr().out


@pytest.mark.parametrize("command", ["seed", "clear"])
def test_nowhere_to_type_changes_nothing(team, monkeypatch, capsys, command):
    before = counts(team)
    monkeypatch.setattr("sys.stdin", io.StringIO("yes\n"))
    assert commands.main([command]) == 1
    assert counts(team) == before
    assert "run it in a terminal" in capsys.readouterr().out


@pytest.mark.parametrize("command", ["seed", "clear"])
def test_team_commands_never_use_the_practice_database(app_open, monkeypatch, capsys, command):
    """Even in a terminal where practice was turned on."""
    before = counts(app_open)
    monkeypatch.setattr("sys.stdin", Terminal("yes\n"))
    assert os.environ["ACCOUNTABLE_PRACTICE"] == "1"
    assert commands.main([command]) == 1
    assert "DATABASE_URL is missing" in capsys.readouterr().err
    assert counts(app_open) == before


def test_practice_commands_never_use_the_team_database(app_open, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_PRACTICE", "0")
    monkeypatch.setenv("DATABASE_URL", "wrong")
    assert commands.main(["clear:practice"]) == 0
    assert counts(app_open) == EMPTY


@pytest.mark.parametrize("arguments", [[], ["restart"], ["restore"], ["seed", "now"]])
def test_an_unknown_command_explains_itself(capsys, arguments):
    assert commands.main(arguments) == 2
    assert "npm run seed:practice" in capsys.readouterr().out
