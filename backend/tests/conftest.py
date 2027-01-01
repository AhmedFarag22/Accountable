import sys

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg.conninfo import conninfo_to_dict
from sqlalchemy import URL

from backend import config, pages, startup
from backend.main import create_app

TEAM_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "ACCOUNTABLE_TIME_ZONE")
RENDER_HOST = "RENDER_EXTERNAL_HOSTNAME"
THIS_COMPUTER = {"127.0.0.1", "::1", "localhost", "", None}
refused_hosts: list[str] = []


def refuse_unless_local(host: object) -> None:
    if host not in THIS_COMPUTER:
        refused_hosts.append(str(host))
        raise ConnectionRefusedError(f"Tests can't connect to {host}.")


def watch_sockets(event: str, arguments: tuple) -> None:
    """Python calls this before it looks up a host's name or connects to it."""
    if event == "socket.getaddrinfo":
        refuse_unless_local(arguments[0])
    elif event == "socket.connect" and isinstance(arguments[1], tuple):
        refuse_unless_local(arguments[1][0])


sys.addaudithook(watch_sockets)
connect_to_postgres = psycopg.connect


def connect_to_local_postgres(conninfo: str = "", **options):
    """Postgres connects through a C library, which Python doesn't watch."""
    address = conninfo_to_dict(conninfo) | options
    refuse_unless_local(address.get("host"))
    refuse_unless_local(address.get("hostaddr"))
    return connect_to_postgres(conninfo, **options)


@pytest.fixture(autouse=True)
def refused_connections(monkeypatch):
    """Fails a test that tried to reach another computer, even if the app handled the refusal."""
    monkeypatch.setattr(psycopg, "connect", connect_to_local_postgres)
    refused_hosts.clear()
    yield refused_hosts
    assert not refused_hosts, f"This test tried to connect to {refused_hosts}."


@pytest.fixture(autouse=True)
def practice_with_own_data_and_date(tmp_path, monkeypatch):
    """Every test gets its own practice database and the same date, whatever this computer's settings are."""
    for setting in (*TEAM_SETTINGS, RENDER_HOST):
        monkeypatch.delenv(setting, raising=False)
    monkeypatch.setenv("ACCOUNTABLE_PRACTICE", "1")
    monkeypatch.setenv("ACCOUNTABLE_DATA_DIR", str(tmp_path / "data"))
    monkeypatch.setenv("ACCOUNTABLE_NOW", "2026-12-25T10:00:00")


def open_app() -> TestClient:
    return TestClient(create_app(), base_url="http://127.0.0.1:8000", raise_server_exceptions=False)


@pytest.fixture
def client():
    """Signed in as Alex Rivera."""
    with open_app() as client:
        client.headers.update(sign_in_headers(client, "alex.rivera@example.com"))
        yield client


@pytest.fixture
def signed_out(client):
    """Another browser with the same app, where nobody is signed in."""
    return another_browser(client)


@pytest.fixture
def jordan(client):
    """Another browser with the same app, signed in as Jordan Lee."""
    return another_browser(client, sign_in_headers(client, "jordan.lee@example.com"))


@pytest.fixture
def build(tmp_path, monkeypatch):
    """A made-up build of the frontend, so no test needs a real one."""
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<title>The app</title>")
    (folder / "favicon.svg").write_text("<svg/>")
    (folder / "assets" / "index-Ab12Cd34.js").write_text("run()")
    monkeypatch.setattr(pages, "BUILD", folder)
    return folder


@pytest.fixture
def team_settings(monkeypatch, tmp_path, build):
    """The team's settings, with a file in place of Postgres."""
    monkeypatch.delenv("ACCOUNTABLE_PRACTICE")
    monkeypatch.setenv("SUPABASE_URL", "https://project.example")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_example")
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", "America/New_York")
    monkeypatch.setattr(config, "database_url", lambda: URL.create("sqlite", database=str(tmp_path / "team.db")))


@pytest.fixture
def team_app(team_settings):
    """The app as the team runs it, with nobody signed in."""
    with open_app() as client:
        yield client


def another_browser(client: TestClient, headers: dict[str, str] | None = None) -> TestClient:
    return TestClient(client.app, base_url=str(client.base_url), headers=headers, raise_server_exceptions=False)


def sign_in_headers(client: TestClient, email: str) -> dict[str, str]:
    response = client.post("/api/practice/sign-in", json={"email": email})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['token']}"}


@pytest.fixture
def empty(client):
    """The API with no records. Returns helpers that add one and check it was saved."""
    startup.replace_records(client.app.state.database, with_sample_data=False)
    return Records(client)


class Records:
    def __init__(self, client: TestClient):
        self.client = client

    def add(self, kind: str, **values) -> dict:
        response = self.client.post(f"/api/{kind}", json=values)
        assert response.status_code == 201, response.text
        return response.json()

    def organization(self, name="Harbor Foods", **values) -> dict:
        return self.add("organizations", name=name, **values)

    def contact(self, organization: dict, name="Dana Reyes", **values) -> dict:
        return self.add("contacts", name=name, organization_id=organization["id"], **values)

    def deal(self, contact: dict, name="Kitchen refit", stage="New", value_cents=100_000, **values) -> dict:
        if stage not in ("Won", "Lost"):
            values.setdefault("close_date", "2027-01-31")
        links = {"organization_id": contact["organization_id"], "contact_id": contact["id"]}
        return self.add("deals", name=name, stage=stage, value_cents=value_cents, **links | values)

    def product(self, name="Crew app license", unit_price_cents=124_00, **values) -> dict:
        return self.add("products", name=name, unit_price_cents=unit_price_cents, **values)

    def get(self, path: str):
        response = self.client.get(f"/api/{path}")
        assert response.status_code == 200, response.text
        return response.json()

    def edit(self, kind: str, record: dict, **changes):
        """Saves a record the way its form does: every field, with some changed."""
        fields = {
            "organizations": ["name", "website", "industry", "notes"],
            "contacts": ["name", "email", "phone", "job_title", "status", "organization_id"],
            "deals": ["name", "organization_id", "contact_id", "stage", "value_cents", "probability", "close_date"],
            "products": ["name", "description", "unit_price_cents"],
        }[kind]
        return self.client.patch(f"/api/{kind}/{record['id']}", json={key: record[key] for key in fields} | changes)
