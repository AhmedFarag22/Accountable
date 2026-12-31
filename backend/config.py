"""Whether the app runs for the team or for practice, and its settings (R52).

No message here repeats a setting's value, because DATABASE_URL holds a password.
"""

import os
import re
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import URL, make_url

PROJECT_ROOT = Path(__file__).resolve().parent.parent
PRACTICE = "ACCOUNTABLE_PRACTICE"
POSTGRES = {"postgres", "postgresql", "postgresql+psycopg"}
COPY_AGAIN = (
    "Copy the session pooler's connection string from your Supabase project again, and put your password in it."
)


class SettingError(Exception):
    """A setting is missing or wrong. Says which one and how to fix it."""


def is_practice() -> bool:
    return os.environ.get(PRACTICE) == "1"


def data_dir() -> Path:
    """The folder with the practice database. Tests set their own."""
    return Path(os.environ.get("ACCOUNTABLE_DATA_DIR") or PROJECT_ROOT / "data")


def _required(name: str, what: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise SettingError(f"{name} is missing. Set it to {what}.")
    return value


def database_url() -> URL:
    if is_practice():
        return URL.create("sqlite", database=str(data_dir() / "practice.db"))
    return _team_database_url()


def _team_database_url() -> URL:
    text = _required("DATABASE_URL", "the connection string of your Supabase project's session pooler")
    if "[YOUR-PASSWORD]" in text:
        raise SettingError("DATABASE_URL still has Supabase's placeholder where your database password goes.")
    if text.count("@") > 1:
        # Otherwise part of the password would be read, and shown, as the server's name.
        raise SettingError("DATABASE_URL has more than one @. If one is in the password, write it as %40.")
    try:
        url = make_url(text)
    except Exception:  # noqa: BLE001 - the original error can repeat the address, so it's dropped
        url = None
    if url is None or url.drivername not in POSTGRES:
        raise SettingError(f"DATABASE_URL isn't a Postgres connection string. {COPY_AGAIN}")
    if not (url.username and url.password and url.host and url.database):
        raise SettingError(f"DATABASE_URL needs a user, a password, a server and a database name. {COPY_AGAIN}")
    if set(url.query) - {"sslmode"}:
        # Some of them replace the server, so the one shown before a reset would be wrong (R53).
        raise SettingError("DATABASE_URL has options after the ? that Accountable doesn't use. Remove them.")
    return url.set(drivername="postgresql+psycopg")


def supabase_url() -> str:
    text = _required("SUPABASE_URL", "your Supabase project's address").rstrip("/")
    try:
        parts = urlsplit(text)
        is_address = text == f"https://{parts.netloc}"
    except ValueError:
        is_address = False
    if not is_address:
        raise SettingError("SUPABASE_URL isn't a project's address. It looks like https://<project>.supabase.co")
    return text


def publishable_key() -> str:
    key = _required("SUPABASE_PUBLISHABLE_KEY", "your Supabase project's publishable key")
    # Every browser gets this one, so a secret key must never be taken for it.
    if not re.fullmatch(r"sb_publishable_[\w-]+", key):
        raise SettingError(
            "SUPABASE_PUBLISHABLE_KEY isn't a publishable key. The right one starts with sb_publishable_"
        )
    return key


def time_zone() -> ZoneInfo | None:
    """The team's time zone (R4). None is the computer's own."""
    name = os.environ.get("ACCOUNTABLE_TIME_ZONE", "").strip()
    if not name:
        return None
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        raise SettingError(
            "ACCOUNTABLE_TIME_ZONE isn't a time zone's name. Use one such as America/New_York, or leave it out."
        ) from None


def check() -> None:
    """Reports every problem at once, so they can all be fixed together."""
    needed = [time_zone] if is_practice() else [database_url, supabase_url, publishable_key, time_zone]
    problems = []
    for setting in needed:
        try:
            setting()
        except SettingError as error:
            problems.append(str(error))
    if problems:
        raise SettingError("\n".join(problems))
