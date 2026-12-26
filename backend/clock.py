"""The date and time, in the computer's local time zone.

Tests set ACCOUNTABLE_NOW, such as 2026-12-25T10:00:00, to fix both.
"""

import os
from datetime import date, datetime


def now() -> datetime:
    fixed = os.environ.get("ACCOUNTABLE_NOW")
    moment = datetime.fromisoformat(fixed) if fixed else datetime.now()
    return moment.replace(microsecond=0, tzinfo=None)


def today() -> date:
    return now().date()
