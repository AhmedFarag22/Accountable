"""What the app refuses without a token, and practice sign-in (R45)."""

import re
from datetime import timedelta

from fastapi.routing import iter_route_contexts

from backend import startup
from backend.auth import tokens
from backend.auth.tokens import KeysUnavailable
from backend.tests.conftest import another_browser, open_app, sign_in_headers

ALEX = "alex.rivera@example.com"
OPEN = {("GET", "/api/health"), ("GET", "/api/sign-in-settings"), ("POST", "/api/practice/sign-in")}


def addresses(client) -> list[tuple[str, str]]:
    """Every method and address the app itself has. Its OpenAPI page lists them too, but is slow to build."""
    listed = []
    for route in iter_route_contexts(client.app.routes):
        assert route.path and route.methods, "a route this test can't check"
        listed += [(method, re.sub(r"\{\w+\}", "1", route.path)) for method in route.methods]
    return listed


def test_every_address_but_the_open_ones_refuses_a_request_with_no_token(client):
    del client.headers["authorization"]
    listed = addresses(client)
    assert OPEN < set(listed)
    assert ("POST", "/api/deals/1/move") in listed and ("GET", "/api/dashboard") in listed
    for method, address in set(listed) - OPEN:
        response = client.request(method, address, json={})
        assert response.status_code == 401, f"{method} {address}"
        assert set(response.json()) == {"message", "fields"}


def test_unknown_addresses_and_methods_are_refused_too(signed_out):
    for method, address in [
        ("GET", "/api"),
        ("GET", "/api/nothing"),
        ("GET", "/api/health/"),
        ("GET", "/api/health/../deals"),
        ("OPTIONS", "/api/deals"),
        ("HEAD", "/api/deals"),
        ("DELETE", "/api/me"),
    ]:
        assert signed_out.request(method, address).status_code == 401, f"{method} {address}"


def test_the_open_addresses_answer_without_a_token(signed_out):
    assert signed_out.get("/api/health").status_code == 200
    assert signed_out.get("/api/sign-in-settings").status_code == 200
    assert signed_out.post("/api/practice/sign-in", json={"email": ALEX}).status_code == 200


def test_a_header_that_is_not_a_good_token_is_refused(client, signed_out):
    token = client.headers["authorization"].removeprefix("Bearer ")
    for header in ("", "Bearer", "Bearer ", token, f"Basic {token}", f"Bearer {token}x", "Bearer made-up"):
        assert signed_out.get("/api/me", headers={"authorization": header}).status_code == 401, header


def test_me_is_the_person_in_the_token(client, jordan):
    assert client.get("/api/me").json() == {"name": "Alex Rivera", "email": ALEX, "initials": "AR", "time_zone": ""}
    assert jordan.get("/api/me", params={"email": ALEX}).json()["name"] == "Jordan Lee"


def test_me_gives_the_teams_time_zone(client, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", "America/New_York")
    assert client.get("/api/me").json()["time_zone"] == "America/New_York"


def test_practice_offers_three_teammates_and_nobody_else(signed_out):
    settings = signed_out.get("/api/sign-in-settings").json()
    assert settings["practice"] is True
    assert [person["name"] for person in settings["teammates"]] == ["Alex Rivera", "Jordan Lee", "Sam Patel"]
    for person in settings["teammates"]:
        headers = sign_in_headers(signed_out, person["email"])
        assert signed_out.get("/api/me", headers=headers).json() == person | {"time_zone": ""}
    for email in ("someone@example.com", "ALEX.RIVERA@example.com", "sample", ""):
        assert signed_out.post("/api/practice/sign-in", json={"email": email}).status_code == 422, email


def test_practice_tokens_work_after_a_restart_and_a_reset(client):
    startup.replace_records(client.app.state.database, with_sample_data=False)
    with open_app() as restarted:
        assert restarted.get("/api/me", headers=client.headers).status_code == 200


def test_practice_tokens_work_only_with_their_own_database(client, monkeypatch, tmp_path):
    monkeypatch.setenv("ACCOUNTABLE_DATA_DIR", str(tmp_path / "another"))
    with open_app() as another:
        assert another.get("/api/me", headers=client.headers).status_code == 401


def test_practice_tokens_run_out_by_the_real_clock(client, signed_out, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_NOW", "2001-01-01T10:00:00")
    assert signed_out.get("/api/me", headers=sign_in_headers(client, ALEX)).status_code == 200
    monkeypatch.setattr(tokens, "PRACTICE_SESSION", timedelta(minutes=-5))
    assert signed_out.get("/api/me", headers=sign_in_headers(client, ALEX)).status_code == 401


def test_the_team_has_no_practice_sign_in(client, team_app):
    signed_in = another_browser(team_app, {"authorization": client.headers["authorization"]})
    assert signed_in.get("/api/me").status_code == 401
    assert team_app.post("/api/practice/sign-in", json={"email": ALEX}).status_code == 401
    listed = addresses(team_app)
    assert ("GET", "/api/me") in listed
    assert ("POST", "/api/practice/sign-in") not in listed


def test_the_team_settings_hold_only_what_a_browser_may_see(team_app):
    assert team_app.get("/api/sign-in-settings").json() == {
        "practice": False,
        "supabase_url": "https://project.example",
        "publishable_key": "sb_publishable_example",
    }


def test_a_sign_in_that_cannot_be_checked_is_not_a_refusal(client, monkeypatch):
    def unavailable(_):
        raise KeysUnavailable

    monkeypatch.setattr(client.app.state.tokens, "email_from", unavailable)
    response = client.get("/api/me")
    assert response.status_code == 503
    assert set(response.json()) == {"message", "fields"}
