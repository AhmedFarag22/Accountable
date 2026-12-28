import traceback
from zoneinfo import ZoneInfo

import pytest

from backend import config
from backend.config import SettingError

SECRET = "s3cr3t"
POOLER = "aws-0-us-east-1.pooler.supabase.com:5432/postgres"
GOOD = {
    "DATABASE_URL": f"postgresql://postgres.abcdefgh:{SECRET}@{POOLER}",
    "SUPABASE_URL": "https://abcdefgh.supabase.co",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_example",
    "ACCOUNTABLE_TIME_ZONE": "America/New_York",
}

READERS = {
    "DATABASE_URL": config.database_url,
    "SUPABASE_URL": config.supabase_url,
    "SUPABASE_PUBLISHABLE_KEY": config.publishable_key,
    "ACCOUNTABLE_TIME_ZONE": config.time_zone,
}


@pytest.fixture
def team(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_PRACTICE")
    for name, value in GOOD.items():
        monkeypatch.setenv(name, value)


def problem(read=config.check) -> str:
    """What a person could see of the error, with every error behind it."""
    with pytest.raises(SettingError) as caught:
        read()
    return "".join(traceback.format_exception(caught.value))


def test_the_right_settings_are_accepted(team):
    config.check()
    url = config.database_url()
    assert (url.drivername, url.password) == ("postgresql+psycopg", SECRET)
    assert url.host == "aws-0-us-east-1.pooler.supabase.com"
    assert config.supabase_url() == "https://abcdefgh.supabase.co"
    assert config.publishable_key() == "sb_publishable_example"
    assert config.time_zone() == ZoneInfo("America/New_York")


@pytest.mark.parametrize("name", ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"])
@pytest.mark.parametrize("value", [None, "", "  "])
def test_a_missing_setting_is_named(team, monkeypatch, name, value):
    if value is None:
        monkeypatch.delenv(name)
    else:
        monkeypatch.setenv(name, value)
    assert f"{name} is missing" in problem()


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("DATABASE_URL", SECRET),
        ("DATABASE_URL", f"mysql://postgres:{SECRET}@{POOLER}"),
        ("DATABASE_URL", f"{SECRET}://postgres:password@{POOLER}"),
        ("DATABASE_URL", f"postgresql://postgres:{SECRET}"),
        ("DATABASE_URL", f"postgresql://postgres@{SECRET}/postgres"),
        ("DATABASE_URL", f"postgresql://postgres:pass@{SECRET}@{POOLER}"),
        ("DATABASE_URL", f"postgresql://postgres:password@server:{SECRET}/postgres"),
        ("DATABASE_URL", f"postgresql://postgres:{SECRET}@{POOLER}?host=elsewhere.example"),
        ("DATABASE_URL", f"postgresql://postgres.{SECRET}:[YOUR-PASSWORD]@{POOLER}"),
        ("SUPABASE_URL", f"{SECRET}.supabase.co"),
        ("SUPABASE_URL", f"http://{SECRET}.supabase.co"),
        ("SUPABASE_URL", f"https://supabase.com/dashboard/project/{SECRET}"),
        ("SUPABASE_URL", f"https://[{SECRET}"),
        ("SUPABASE_PUBLISHABLE_KEY", f"sb_secret_{SECRET}"),
        ("SUPABASE_PUBLISHABLE_KEY", f"sb_publishable_{SECRET} and more"),
        ("ACCOUNTABLE_TIME_ZONE", f"America/{SECRET}"),
        ("ACCOUNTABLE_TIME_ZONE", f"../{SECRET}"),
    ],
)
def test_a_wrong_setting_is_named_and_its_value_never_shown(team, monkeypatch, name, value):
    monkeypatch.setenv(name, value)
    for shown in (problem(), problem(READERS[name])):
        assert name in shown
        assert SECRET not in shown


def test_every_problem_is_reported_at_once(team, monkeypatch):
    monkeypatch.delenv("DATABASE_URL")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "wrong")
    shown = problem()
    assert "DATABASE_URL" in shown and "SUPABASE_PUBLISHABLE_KEY" in shown and "SUPABASE_URL" not in shown


def test_practice_ignores_the_supabase_settings(monkeypatch):
    for name in ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"):
        monkeypatch.setenv(name, "wrong")
    config.check()
    url = config.database_url()
    assert url.drivername == "sqlite"
    assert url.database == str(config.data_dir() / "practice.db")


@pytest.mark.parametrize("value", [None, "", "0", "true", "yes"])
def test_only_1_turns_practice_on(team, monkeypatch, value):
    if value is not None:
        monkeypatch.setenv("ACCOUNTABLE_PRACTICE", value)
    assert not config.is_practice()
    assert config.database_url().drivername == "postgresql+psycopg"


def test_the_team_never_falls_back_to_the_practice_file(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_PRACTICE")
    with pytest.raises(SettingError):
        config.database_url()


def test_a_wrong_time_zone_stops_practice_too(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", "Mars/Base")
    assert "ACCOUNTABLE_TIME_ZONE" in problem()


def test_without_a_time_zone_the_computers_own_is_used():
    assert config.time_zone() is None
