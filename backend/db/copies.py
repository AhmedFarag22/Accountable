"""Saved copies of the database, made and loaded with SQLite's own backup
function, which is safe while the app has the file open."""

import sqlite3
from contextlib import closing
from pathlib import Path

from sqlalchemy import func, select

from backend import clock, config
from backend.db.database import BUSY_SECONDS, open_engine
from backend.db.tables import metadata

NAME_PATTERN = "accountable-*.db"


class CopyError(Exception):
    """A copy couldn't be saved, read or restored."""


def _is_damaged(error: Exception) -> bool:
    code = getattr(error, "sqlite_errorcode", None)
    return code is not None and code & 0xFF in (sqlite3.SQLITE_CORRUPT, sqlite3.SQLITE_NOTADB)


def _load(source: Path, target: Path) -> None:
    """Replaces everything in `target` with `source`, in one step."""
    with (
        closing(sqlite3.connect(f"{source.resolve().as_uri()}?mode=ro", uri=True, timeout=BUSY_SECONDS)) as from_file,
        closing(sqlite3.connect(target, timeout=BUSY_SECONDS)) as to_file,
    ):
        from_file.backup(to_file)


def save_copy(database: Path) -> Path:
    """Saves a dated copy in data/backups. It gets its final name only once
    it's complete, so a half-made copy is never listed."""
    folder = config.backups_dir()
    stamp = clock.now().strftime("%Y-%m-%d-%H%M%S")
    unfinished = folder / f"unfinished-{stamp}.tmp"
    try:
        folder.mkdir(parents=True, exist_ok=True)
        unfinished.unlink(missing_ok=True)
        _load(database, unfinished)
        target, number = folder / f"accountable-{stamp}.db", 2
        while target.exists():
            target, number = folder / f"accountable-{stamp}-{number}.db", number + 1
        unfinished.rename(target)
    except (OSError, sqlite3.Error) as error:
        if _is_damaged(error):
            raise CopyError(
                f"Your data file is damaged, so a copy of it couldn't be saved ({error}).\n"
                f"To go back to a saved copy, stop Accountable, move {database} to another folder, "
                "then run npm run restore <file>."
            ) from error
        raise CopyError(f"A copy of your data couldn't be saved in {folder} ({error}).") from error
    return target


def list_copies() -> list[Path]:
    """Newest first."""
    return sorted(config.backups_dir().glob(NAME_PATTERN), key=lambda file: file.stat().st_mtime_ns, reverse=True)


def find_copy(name: str) -> Path:
    """Finds a copy by its name in data/backups, or by its full path."""
    for candidate in (config.backups_dir() / name, Path(name)):
        if candidate.is_file():
            return candidate
    raise CopyError(f'There is no saved copy called "{name}".')


def load_into(source: Path, target: Path) -> None:
    try:
        _load(source, target)
    except (OSError, sqlite3.Error) as error:
        raise CopyError(f"{source.name} couldn't be read as a database ({error}).") from error


def check_undamaged(file: Path, name: str) -> None:
    """Refuses a file that SQLite finds a fault in, or with a record that can't
    be read. It needs the current tables, so migrate it first."""
    engine = open_engine(file)
    try:
        with engine.connect() as connection:
            check = func.pragma_integrity_check().table_valued("integrity_check")
            sound = connection.scalars(select(check.c.integrity_check)).all() == ["ok"]
            for table in metadata.sorted_tables:
                connection.execute(select(table)).all()
    except Exception as error:
        raise CopyError(f"{name} is damaged, so it can't be restored ({error}).") from error
    finally:
        engine.dispose()
    if not sound:
        raise CopyError(f"{name} is damaged, so it can't be restored.")
