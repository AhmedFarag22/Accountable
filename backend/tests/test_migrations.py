import shutil
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime

import pytest
from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from sqlalchemy import CheckConstraint, MetaData, Table, func, insert, inspect, select
from sqlalchemy.exc import IntegrityError

from backend import config, startup
from backend.crm import sample_data
from backend.db import migrate
from backend.db.database import Database, DatabaseError
from backend.db.tables import RECORD_TABLES, activities, contacts, deals, metadata, organizations, products

NOW = datetime(2026, 12, 25, 10)
JANE = "jane.smith@example.com"
SAMPLE = [25, 60, 70, 200, 12]
# The tables from before products. Migration 0003 gave these a person, and products starts with one.
FIRST_TABLES = (organizations, contacts, deals, activities)


@pytest.fixture
def database():
    database = Database(config.database_url())
    yield database
    database.close()


def migrate_to(database, version="head"):
    with database.write() as connection:
        migrate.migrate(connection, version)


def version_of(database):
    with database.read() as connection:
        return migrate.current_version(connection)


def rows_of(database, name):
    """Every row, read with the columns the table has now, whatever tables.py says."""
    with database.read() as connection:
        return connection.execute(select(Table(name, MetaData(), autoload_with=connection))).mappings().all()


def counts(database):
    with database.read() as connection:
        return [connection.scalar(select(func.count()).select_from(table)) for table in RECORD_TABLES]


def test_migrations_build_the_same_tables_as_tables_py(database):
    migrate_to(database)
    with database.read() as connection:
        context = MigrationContext.configure(connection, opts={"compare_server_default": True})
        assert compare_metadata(context, metadata) == []
        # Alembic doesn't compare checks or what happens on a delete, so this does.
        inspector = inspect(connection)
        for table in metadata.tables.values():
            checks = sorted(str(c.name) for c in table.constraints if isinstance(c, CheckConstraint))
            assert sorted(str(c["name"]) for c in inspector.get_check_constraints(table.name)) == checks
            links = {f.parent.name: f.ondelete for f in table.foreign_keys}
            found = {f["constrained_columns"][0]: f["options"].get("ondelete") for f in inspector.get_foreign_keys(table.name)}  # fmt: skip
            assert found == links


def test_links_and_checks_are_enforced(database):
    """In the same transaction as the migrations, which turn links off while they run."""
    with pytest.raises(Exception, match="FOREIGN KEY"), database.write() as connection:
        migrate.migrate(connection)
        connection.execute(
            insert(contacts).values(name="A", status="Lead", created_at=NOW, created_by=JANE, organization_id=99)
        )
    migrate_to(database)
    with pytest.raises(Exception, match="CHECK"), database.write() as connection:
        connection.execute(insert(contacts).values(name="A", status="Other", created_at=NOW, created_by=JANE))
    with pytest.raises(Exception, match="CHECK"), database.write() as connection:
        connection.execute(insert(activities).values(type="note", description="No parent", created_at=NOW, created_by=JANE, occurred_at=NOW))  # fmt: skip


def test_money_beyond_32_bits_is_kept(database):
    startup.prepare(database)
    with database.write() as connection:
        connection.execute(deals.update().where(deals.c.id == 1).values(value_cents=900_000_000_000))
    with database.read() as connection:
        assert connection.scalar(select(deals.c.value_cents).where(deals.c.id == 1)) == 900_000_000_000


FIRST_RECORDS = {
    "organizations": {"id": 1, "name": "Org", "created_at": NOW},
    "contacts": {"id": 1, "name": "Con", "status": "Lead", "organization_id": 1, "created_at": NOW},
    "deals": {"id": 1, "name": "Deal", "organization_id": 1, "contact_id": 1, "stage": "New", "position": 0,
              "value_cents": 1, "probability": 10, "close_date": date(2027, 1, 1), "created_at": NOW},
    "activities": {"id": 1, "type": "note", "description": "Hi", "deal_id": 1, "done": True,
                   "created_at": NOW, "occurred_at": NOW},
}  # fmt: skip

PRODUCT = {"id": 1, "name": "Crew app license", "unit_price_cents": 12_400, "created_at": NOW}


@pytest.fixture
def first_version(database):
    """A database from before the team had one, with a linked record of each kind."""
    migrate_to(database, "0001")
    with database.write() as connection:
        for name, values in FIRST_RECORDS.items():
            connection.execute(insert(Table(name, MetaData(), autoload_with=connection)).values(values))
    return database


def assert_records_kept(database):
    for name, values in FIRST_RECORDS.items():
        [row] = rows_of(database, name)
        assert {key: row[key] for key in values} == values


@pytest.mark.parametrize("version", ["0002", "0003", "0004", "0005"])
def test_existing_records_keep_their_links(first_version, version):
    migrate_to(first_version, version)
    assert version_of(first_version) == version
    assert_records_kept(first_version)


@pytest.mark.parametrize("version", ["0003", "0004"])
def test_a_database_already_in_use_gets_blank_company_settings(first_version, version):
    """Never the made-up company's, which could end up on a real invoice (R63)."""
    migrate_to(first_version, version)
    with first_version.write() as connection:
        startup.mark_set_up(connection)
    startup.prepare(first_version)
    assert version_of(first_version) == "0005"
    assert rows_of(first_version, "company_settings") == []
    assert_records_kept(first_version)


def test_existing_records_become_sample_data_that_nobody_has_changed(first_version):
    migrate_to(first_version)
    for table in FIRST_TABLES:
        [row] = rows_of(first_version, table.name)
        assert (row["created_by"], row["updated_by"]) == ("sample", None)


@pytest.mark.parametrize("table", RECORD_TABLES, ids=lambda table: table.name)
def test_a_record_without_the_person_who_added_it_is_refused(database, table):
    migrate_to(database)
    refused = pytest.raises(IntegrityError, match=f"NOT NULL constraint failed: {table.name}.created_by")
    with refused, database.write() as connection:
        connection.execute(insert(table).values((FIRST_RECORDS | {"products": PRODUCT})[table.name]))


def test_a_product_with_a_negative_price_is_refused(database):
    migrate_to(database)
    with pytest.raises(IntegrityError, match="ck_products_unit_price"), database.write() as connection:
        connection.execute(insert(products).values(PRODUCT | {"created_by": JANE, "unit_price_cents": -1}))


def test_a_database_from_before_products_keeps_its_records_and_gets_no_sample_products(database):
    """Like the team's, which mustn't get invented prices (R37)."""
    migrate_to(database, "0003")
    with database.write() as connection:
        for name, values in FIRST_RECORDS.items():
            table = Table(name, MetaData(), autoload_with=connection)
            connection.execute(insert(table).values(values | {"created_by": JANE}))
        startup.mark_set_up(connection)
    startup.prepare(database)
    assert version_of(database) == "0005"
    assert_records_kept(database)
    assert counts(database) == [1, 1, 1, 1, 0]


@pytest.fixture
def broken_migration(tmp_path, monkeypatch):
    """A made-up next version that rebuilds a table, then fails."""
    scripts = tmp_path / "migrations"
    shutil.copytree(migrate.SCRIPTS, scripts, ignore=shutil.ignore_patterns("__pycache__"))
    latest = max(file.name[:4] for file in (scripts / "versions").glob("*.py"))
    (scripts / "versions" / "9999_broken.py").write_text(
        f"""
import sqlalchemy as sa
from alembic import op
revision, down_revision, branch_labels, depends_on = "9999", "{latest}", None, None

def upgrade():
    with op.batch_alter_table("organizations", recreate="always") as batch:
        batch.add_column(sa.Column("region", sa.String(50)))
    raise RuntimeError("stopped")
""",
        encoding="utf-8",
    )
    monkeypatch.setattr(migrate, "SCRIPTS", scripts)


def test_a_migration_that_fails_partway_changes_nothing(first_version, broken_migration):
    with pytest.raises(RuntimeError, match="stopped"):
        startup.prepare(first_version)
    assert version_of(first_version) == "0001"
    assert "region" not in rows_of(first_version, "organizations")[0]
    assert_records_kept(first_version)


def test_a_first_start_that_fails_partway_is_done_again(database, monkeypatch):
    def stop(now):
        raise RuntimeError("stopped")

    with monkeypatch.context() as patch:
        patch.setattr(sample_data, "build", stop)
        with pytest.raises(RuntimeError, match="stopped"):
            startup.prepare(database)
    assert version_of(database) is None
    startup.prepare(database)
    assert counts(database) == SAMPLE


def test_two_copies_starting_at_once_take_turns(database):
    migrate_to(database, "0001")
    other = Database(config.database_url())
    with ThreadPoolExecutor() as pool:
        list(pool.map(startup.prepare, (database, other)))
    assert counts(other) == SAMPLE
    other.close()


def test_a_database_from_a_newer_version_is_refused(database):
    startup.prepare(database)
    with database.write() as connection:
        versions = Table("alembic_version", MetaData(), autoload_with=connection)
        connection.execute(versions.update().values(version_num="9999"))
    with pytest.raises(DatabaseError, match="newer version"):
        startup.prepare(database)
