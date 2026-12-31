import asyncio
import socket

import psycopg
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from uvicorn.config import Config
from uvicorn.lifespan.on import LifespanOn

from backend import startup
from backend.config import SettingError
from backend.main import create_app
from backend.tests.conftest import open_app


def assert_error_shape(response, status):
    assert response.status_code == status
    body = response.json()
    assert set(body) == {"message", "fields"}
    assert body["message"] and isinstance(body["fields"], dict)


@pytest.mark.parametrize(
    "connect",
    [
        lambda: socket.create_connection(("192.0.2.1", 443), timeout=0.2),
        lambda: socket.create_connection(("database.example", 443), timeout=0.2),
        lambda: psycopg.connect("postgresql://postgres@192.0.2.1/postgres", connect_timeout=2),
        lambda: psycopg.connect(host="database.example", connect_timeout=2),
    ],
)
def test_the_tests_cannot_reach_another_computer(connect, refused_connections):
    with pytest.raises(ConnectionRefusedError, match="Tests can't connect to"):
        connect()
    assert len(refused_connections) == 1
    refused_connections.clear()


def test_the_app_does_not_start_without_the_team_settings(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_PRACTICE")
    with pytest.raises(SettingError, match="SUPABASE_URL is missing"), TestClient(create_app()):
        pass


def test_local_requests_are_answered(client):
    assert client.get("/api/health").json() == {"ok": True}
    assert client.get("/api/health", headers={"host": "localhost:5173"}).status_code == 200
    assert client.get("/api/health", headers={"origin": "http://127.0.0.1:8000"}).status_code == 200


def test_other_hosts_are_refused_except_to_ask_if_the_app_is_ready(client):
    for host in ("evil.example", "127.0.0.1.evil.example", "192.168.1.20:8000", ""):
        assert_error_shape(client.get("/api/sign-in-settings", headers={"host": host}), 400)
        assert client.get("/api/health", headers={"host": host}).json() == {"ok": True}


def test_other_origins_are_refused(client):
    for origin in ("https://evil.example", "http://localhost:3000", "null"):
        assert_error_shape(client.get("/api/health", headers={"origin": origin}), 403)


def test_requests_that_are_not_json_are_refused(client):
    for content_type in ("text/plain", "application/x-www-form-urlencoded", ""):
        response = client.post("/api/health", content="{}", headers={"content-type": content_type})
        assert_error_shape(response, 415)


def test_unknown_addresses_and_methods_use_the_error_shape(client):
    assert_error_shape(client.get("/api/nothing"), 404)
    assert_error_shape(client.post("/api/health", json={}), 405)


def test_unexpected_errors_use_the_error_shape_and_hide_the_details(client):
    @client.app.get("/api/broken")
    def broken():
        raise RuntimeError("secret detail")

    response = client.get("/api/broken")
    assert_error_shape(response, 500)
    assert "secret" not in response.text


def test_a_failed_commit_is_reported_as_an_error(client):
    """The reply must come after the save, never before it."""
    database = client.app.state.database

    def fail(connection):
        raise RuntimeError("disk full")

    before = len(client.get("/api/organizations").json())
    event.listen(database.engine, "commit", fail)
    response = client.post("/api/organizations", json={"name": "Never saved"})
    event.remove(database.engine, "commit", fail)
    assert_error_shape(response, 500)
    assert len(client.get("/api/organizations").json()) == before


def test_field_problems_use_the_error_shape(client):
    assert_error_shape(client.post("/api/organizations", json={}), 422)
    assert_error_shape(client.post("/api/organizations", json=[1]), 422)
    assert_error_shape(client.get("/api/deals/abc"), 422)


def test_on_render_only_its_own_address_is_accepted(team_settings, monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")
    own = {"host": "accountable.onrender.com"}
    with open_app() as app:
        assert app.get("/api/sign-in-settings", headers=own).status_code == 200
        assert app.get("/", headers=own | {"origin": "https://accountable.onrender.com"}).status_code == 200
        for origin in ("http://accountable.onrender.com", "https://evil.onrender.com", "null"):
            assert_error_shape(app.get("/", headers=own | {"origin": origin}), 403)
        others = ("127.0.0.1:8000", "localhost", "evil.onrender.com", "accountable.onrender.com.evil.example", "")
        for host in (*others, "not-accountable.onrender.com"):
            assert_error_shape(app.get("/api/sign-in-settings", headers={"host": host}), 400)
        assert app.get("/api/health", headers={"host": "10.0.0.1:10000"}).json() == {"ok": True}


def test_practice_answers_only_on_this_computer_whatever_render_sets(monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")
    with open_app() as app:
        assert app.get("/api/sign-in-settings").status_code == 200
        host = {"host": "accountable.onrender.com"}
        assert_error_shape(app.get("/api/sign-in-settings", headers=host), 400)


def start(app, caplog) -> str:
    """Starts the app as uvicorn does, and returns what it shows."""
    lifespan = LifespanOn(Config(app, log_config=None))
    asyncio.run(lifespan.startup())
    assert lifespan.should_exit, "uvicorn stops, with an exit code that isn't zero"
    return caplog.text


def test_a_wrong_setting_stops_the_app_with_only_its_message(monkeypatch, caplog):
    monkeypatch.delenv("ACCOUNTABLE_PRACTICE")
    monkeypatch.setenv("DATABASE_URL", "mysql://someone:made-up-password@db.example/crm")
    shown = start(create_app(), caplog)
    assert "DATABASE_URL isn't a Postgres connection string" in shown
    assert "SUPABASE_URL is missing" in shown
    assert "Traceback" not in shown and "made-up-password" not in shown


def test_a_missing_build_stops_the_app_with_only_its_message(team_settings, build, caplog):
    (build / "index.html").unlink()
    shown = start(create_app(), caplog)
    assert "frontend/dist" in shown and "Traceback" not in shown


def test_an_unexpected_start_problem_keeps_its_details(monkeypatch, caplog):
    def fail(_):
        raise RuntimeError("the cause")

    monkeypatch.setattr(startup, "prepare", fail)
    shown = start(create_app(), caplog)
    assert "Traceback" in shown and "the cause" in shown
