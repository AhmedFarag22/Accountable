"""npm run seed, clear and restore. All are safe while the app is running."""

import sys
import tempfile
from pathlib import Path

from sqlalchemy.exc import SQLAlchemyError

from backend import config, startup
from backend.db import copies, migrate
from backend.db.copies import CopyError
from backend.db.database import Database

REFRESH = "If Accountable is open, refresh the browser to see the result."


def _save_current() -> None:
    path = config.database_path()
    if path.exists():
        print(f"A copy of your data was saved: {copies.save_copy(path)}")


def _replace(with_sample_data: bool) -> None:
    _save_current()
    database = Database(config.database_path())
    try:
        startup.bring_up_to_date(database)
        startup.replace_records(database, with_sample_data)
    finally:
        database.close()


def seed() -> None:
    _replace(with_sample_data=True)
    print(f"Accountable now has the sample data. {REFRESH}")


def clear() -> None:
    _replace(with_sample_data=False)
    print(f"Accountable is now empty and ready for your own data. {REFRESH}")


def show_copies() -> None:
    found = copies.list_copies()
    if not found:
        print("There are no saved copies yet. Each reset, clear and restore saves one.")
        return
    print(f"Saved copies in {config.backups_dir()}, newest first:\n")
    for file in found:
        print(f"  {file.name}")
    print(f"\nTo restore one: npm run restore {found[0].name}")


def _checked_version(file: Path) -> str:
    """The version of the tables in a copy, refusing files that aren't one."""
    try:
        version = migrate.current_version(file)
    except SQLAlchemyError as error:
        raise CopyError(f"{file.name} isn't a copy of Accountable's data.") from error
    if version is None:
        raise CopyError(f"{file.name} isn't a copy of Accountable's data.")
    if version not in migrate.versions():
        raise CopyError(f"{file.name} was saved by a newer version of Accountable, so this one can't open it.")
    return version


def restore(name: str) -> None:
    chosen = copies.find_copy(name)
    config.data_dir().mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=config.data_dir(), prefix="restoring-") as folder:
        # All the work is done on a temporary version, never on the saved copy.
        temporary = Path(folder) / chosen.name
        copies.load_into(chosen, temporary)
        _checked_version(temporary)
        migrate.migrate(temporary)
        copies.check_undamaged(temporary, chosen.name)
        _save_current()
        copies.load_into(temporary, config.database_path())
    print(f"Restored {chosen.name}. {REFRESH}")


def main(arguments: list[str]) -> int:
    try:
        match arguments:
            case ["seed"]:
                seed()
            case ["clear"]:
                clear()
            case ["restore"]:
                show_copies()
            case ["restore", name]:
                restore(name)
            case _:
                print("Use one of: npm run seed, npm run clear, npm run restore, npm run restore <file>")
                return 2
    except Exception as error:  # noqa: BLE001 - whatever goes wrong, say in plain words that the data is safe
        reason = str(error) if isinstance(error, CopyError) else f"Something went wrong ({error})."
        print(f"{reason}\nNothing was changed. Your data is as it was.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
