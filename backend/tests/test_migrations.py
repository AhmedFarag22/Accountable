from datetime import date, datetime

import pytest
from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from sqlalchemy import CheckConstraint, func, insert, inspect, select

from backend import config, startup
from backend.db import copies, migrate
from backend.db.database import Database
from backend.db.tables import activities, contacts, deals, metadata, organizations

NOW = datetime(2026, 12, 25, 10)


@pytest.fixture
def path():
    config.data_dir().mkdir(parents=True)
    return config.database_path()


def test_migrations_build_the_same_tables_as_tables_py(path):
    migrate.migrate(path)
    database = Database(path)
    with database.read() as connection:
        assert compare_metadata(MigrationContext.configure(connection), metadata) == []
        # Alembic doesn't compare checks or what happens on a delete, so this does.
        inspector = inspect(connection)
        for table in metadata.tables.values():
            checks = {c.name for c in table.constraints if isinstance(c, CheckConstraint)}
            assert {c["name"] for c in inspector.get_check_constraints(table.name)} == checks
            links = {f.parent.name: f.ondelete for f in table.foreign_keys}
            found = {f["constrained_columns"][0]: f["options"].get("ondelete") for f in inspector.get_foreign_keys(table.name)}  # fmt: skip
            assert found == links
    database.close()


def test_links_and_checks_are_enforced(path):
    migrate.migrate(path)
    database = Database(path)
    with pytest.raises(Exception, match="FOREIGN KEY"), database.write() as connection:
        connection.execute(insert(contacts).values(name="A", status="Lead", created_at=NOW, organization_id=99))
    with pytest.raises(Exception, match="CHECK"), database.write() as connection:
        connection.execute(insert(contacts).values(name="A", status="Other", created_at=NOW))
    with pytest.raises(Exception, match="CHECK"), database.write() as connection:
        connection.execute(insert(activities).values(type="note", description="No parent", created_at=NOW, occurred_at=NOW))  # fmt: skip
    database.close()


@pytest.fixture
def next_migration(tmp_path, monkeypatch):
    """A made-up later version that rebuilds the organizations table."""
    scripts = tmp_path / "migrations"
    (scripts / "versions").mkdir(parents=True)
    for file in ("env.py", "script.py.mako", "versions/0001_the_first_five_tables.py"):
        (scripts / file).write_text((migrate.SCRIPTS / file).read_text(encoding="utf-8"), encoding="utf-8")
    (scripts / "versions" / "0002_later.py").write_text(
        """
import sqlalchemy as sa
from alembic import op
revision, down_revision, branch_labels, depends_on = "0002", "0001", None, None

def upgrade():
    with op.batch_alter_table("organizations", recreate="always") as batch:
        batch.add_column(sa.Column("region", sa.String(50)))
""",
        encoding="utf-8",
    )
    monkeypatch.setattr(migrate, "SCRIPTS", scripts)
    return scripts


def add_linked_records(database):
    with database.write() as connection:
        connection.execute(insert(organizations).values(id=1, name="Org", created_at=NOW))
        connection.execute(insert(contacts).values(id=1, name="Con", status="Lead", organization_id=1, created_at=NOW))
        connection.execute(insert(deals).values(id=1, name="Deal", organization_id=1, contact_id=1, stage="New", position=0, value_cents=1, probability=10, close_date=date(2027, 1, 1), created_at=NOW))  # fmt: skip
        connection.execute(insert(activities).values(type="note", description="Hi", contact_id=1, created_at=NOW, occurred_at=NOW))  # fmt: skip


def test_a_later_migration_saves_a_copy_first_and_keeps_linked_records(path, next_migration):
    migrate.migrate(path, to="0001")
    database = Database(path)
    add_linked_records(database)
    assert copies.list_copies() == []

    startup.bring_up_to_date(database)

    assert migrate.current_version(path) == "0002"
    assert [migrate.current_version(copy) for copy in copies.list_copies()] == ["0001"]
    with database.read() as connection:
        assert connection.scalar(select(contacts.c.organization_id)) == 1
        assert connection.scalar(select(deals.c.organization_id)) == 1
        assert connection.scalar(select(func.count()).select_from(activities)) == 1
        assert "region" in {column["name"] for column in inspect(connection).get_columns("organizations")}
    startup.bring_up_to_date(database)
    assert len(copies.list_copies()) == 1
    database.close()


def test_a_migration_that_fails_partway_changes_nothing(path, next_migration):
    later = next_migration / "versions" / "0002_later.py"
    later.write_text(later.read_text(encoding="utf-8") + '    raise RuntimeError("stopped")\n', encoding="utf-8")
    migrate.migrate(path, to="0001")
    database = Database(path)
    add_linked_records(database)
    with pytest.raises(RuntimeError, match="stopped"):
        startup.bring_up_to_date(database)
    assert migrate.current_version(path) == "0001"
    with database.read() as connection:
        assert "region" not in {column["name"] for column in inspect(connection).get_columns("organizations")}
        assert connection.scalar(select(contacts.c.organization_id)) == 1
    database.close()


