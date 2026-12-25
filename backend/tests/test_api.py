from fastapi.testclient import TestClient
from sqlalchemy import event

from backend.main import create_app


def assert_error_shape(response, status):
    assert response.status_code == status
    body = response.json()
    assert set(body) == {"message", "fields"}
    assert body["message"] and isinstance(body["fields"], dict)


def test_local_requests_are_answered(client):
    assert client.get("/api/health").json() == {"ok": True}
    assert client.get("/api/health", headers={"host": "localhost:5173"}).status_code == 200
    assert client.get("/api/health", headers={"origin": "http://127.0.0.1:8000"}).status_code == 200


def test_other_hosts_are_refused(client):
    for host in ("evil.example", "127.0.0.1.evil.example", "192.168.1.20:8000", ""):
        assert_error_shape(client.get("/api/health", headers={"host": host}), 400)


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


def test_unexpected_errors_use_the_error_shape_and_hide_the_details():
    app = create_app()

    @app.get("/api/broken")
    def broken():
        raise RuntimeError("secret detail")

    with TestClient(app, base_url="http://127.0.0.1:8000", raise_server_exceptions=False) as client:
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
