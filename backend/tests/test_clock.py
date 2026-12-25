import subprocess
import sys
from datetime import date, datetime

from backend import clock


def test_fixed_date(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_NOW", "2027-01-01T00:30:00")
    assert clock.now() == datetime(2027, 1, 1, 0, 30)
    assert clock.today() == date(2027, 1, 1)


def test_today_is_the_local_date_when_utc_has_another(monkeypatch):
    """A zone 14 hours ahead and one 12 hours behind never share a date, so at
    least one of them differs from UTC whenever this runs."""
    code = (
        "from datetime import datetime, timezone; from backend import clock;"
        "print(clock.today(), datetime.now().date(), datetime.now(timezone.utc).date())"
    )
    differs = 0
    for zone in ("AAA-14", "BBB+12"):
        monkeypatch.setenv("TZ", zone)
        monkeypatch.delenv("ACCOUNTABLE_NOW", raising=False)
        result = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=True)
        today, local, utc = result.stdout.split()
        assert today == local
        differs += today != utc
    assert differs >= 1
