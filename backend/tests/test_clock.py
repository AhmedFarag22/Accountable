from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest

from backend import clock


def test_fixed_date(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_NOW", "2027-01-01T00:30:00")
    assert clock.now() == datetime(2027, 1, 1, 0, 30)
    assert clock.today() == date(2027, 1, 1)


@pytest.fixture
def real_time(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_NOW")


def test_today_is_the_teams_date_when_the_server_has_another(real_time, monkeypatch):
    """A zone 14 hours ahead and one 12 hours behind never share a date, so at
    least one of them differs from this computer's whenever this runs."""
    dates = []
    for zone in ("Pacific/Kiritimati", "Etc/GMT+12"):
        monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", zone)
        dates.append(clock.today())
        assert datetime.now(ZoneInfo(zone)).replace(tzinfo=None) - clock.now() < timedelta(seconds=5)
    ahead, behind = dates
    assert ahead > behind


def test_without_a_time_zone_the_computers_own_is_used(real_time):
    assert abs(datetime.now() - clock.now()) < timedelta(seconds=5)


def test_times_have_no_zone_or_fractions(real_time, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", "America/New_York")
    assert clock.now().tzinfo is None
    assert clock.now().microsecond == 0
