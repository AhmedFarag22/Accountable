"""Brings a database file up to date with tables.py."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import inspect

from backend.db.database import open_engine

SCRIPTS = Path(__file__).parent / "migrations"


def _config() -> Config:
    config = Config()
    # Alembic reads % as the start of a setting's name.
    config.set_main_option("script_location", str(SCRIPTS).replace("%", "%%"))
    return config


def versions() -> list[str]:
    """Every version, newest first."""
    return [script.revision for script in ScriptDirectory.from_config(_config()).walk_revisions()]


def current_version(path: Path) -> str | None:
    """None for a file with no Accountable tables, including a missing one."""
    if not path.exists():
        return None
    engine = open_engine(path)
    try:
        with engine.connect() as connection:
            if not inspect(connection).has_table("app_meta"):
                return None
            return MigrationContext.configure(connection).get_current_revision()
    finally:
        engine.dispose()


def migrate(path: Path, to: str = "head") -> None:
    """All in one transaction, so a failure leaves the file as it was. Links
    are off, because rebuilding a table would otherwise delete the records
    linked to it."""
    engine = open_engine(path, enforce_links=False)
    config = _config()
    try:
        with engine.begin() as connection:
            config.attributes["connection"] = connection
            command.upgrade(config, to)
    finally:
        engine.dispose()
