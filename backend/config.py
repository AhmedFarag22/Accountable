"""Where the app keeps its data."""

import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def data_dir() -> Path:
    """The folder with the database and its copies. Tests set their own."""
    return Path(os.environ.get("ACCOUNTABLE_DATA_DIR") or PROJECT_ROOT / "data")


def database_path() -> Path:
    return data_dir() / "accountable.db"


def backups_dir() -> Path:
    return data_dir() / "backups"
