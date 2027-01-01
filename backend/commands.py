"""npm run seed and clear, for the team database, and their practice versions.
All are safe while the app is running (R39)."""

import os
import re
import sys

from sqlalchemy import URL

from backend import config, startup
from backend.config import SettingError
from backend.db.database import Database, DatabaseError

REFRESH = "If Accountable is open, refresh the browser to see the result."
UNCHANGED = "Nothing was changed. Your data is as it was."
USAGE = "Use one of: npm run seed, npm run clear, npm run seed:practice, npm run clear:practice"


def _project(url: URL) -> str | None:
    """Supabase puts the project in the pooler's user name, or in the server's own name."""
    found = re.search(r"\.([a-z0-9]+)$", url.username or "") or re.match(r"db\.([a-z0-9]+)\.", url.host or "")
    return found[1] if found else None


def _describe(url: URL) -> str:
    project = _project(url)
    return f"  Server:  {url.host}" + (f"\n  Project: {project}" if project else "")


def _confirmed(with_sample_data: bool) -> bool:
    """Asks before changing the team's real records (R53)."""
    replaced = " and replaced with the sample data" if with_sample_data else ""
    print(f"This changes the team database:\n{_describe(config.database_url())}\n")
    print(
        f"Every record and the company settings will be deleted for the whole team{replaced}. "
        "They can't be brought back."
    )
    if not sys.stdin.isatty():
        print("It needs someone to type yes, so run it in a terminal.")
        return False
    try:
        return input("Type yes to go ahead: ").strip() == "yes"
    except (EOFError, KeyboardInterrupt):
        print()
        return False


def _replace(with_sample_data: bool) -> None:
    database = Database(config.database_url())
    try:
        startup.replace_records(database, with_sample_data)
    finally:
        database.close()
    result = "now has the sample data" if with_sample_data else "is now empty and ready for your own data"
    print(f"Accountable {result}. {REFRESH}")


def _run(with_sample_data: bool, practice: bool) -> int:
    # The command's name alone decides which database it changes (R52).
    os.environ[config.PRACTICE] = "1" if practice else "0"
    config.check()
    if not practice and not _confirmed(with_sample_data):
        print(UNCHANGED)
        return 1
    _replace(with_sample_data)
    return 0


def main(arguments: list[str]) -> int:
    match arguments:
        case ["seed" | "clear" | "seed:practice" | "clear:practice" as command]:
            name, _, kind = command.partition(":")
        case _:
            print(USAGE)
            return 2
    try:
        return _run(with_sample_data=name == "seed", practice=kind == "practice")
    except Exception as error:  # noqa: BLE001 - whatever goes wrong, say in plain words that the data is safe
        is_plain = isinstance(error, (SettingError, DatabaseError))
        reason = str(error) if is_plain else f"Something went wrong ({error})."
        print(f"{reason}\n{UNCHANGED}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
