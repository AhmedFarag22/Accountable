"""The built frontend, served beside the API (technical.md, Overview)."""

import asyncio
import sys
from urllib.parse import unquote

import pytest

from backend import pages
from backend.tests.conftest import open_app

PAGE = "<title>The app</title>"
SECRET = "outside the build"


def assert_page(response):
    assert response.status_code == 200
    assert response.text == PAGE
    assert response.headers["content-type"].startswith("text/html")


@pytest.fixture
def signed_in(team_app, monkeypatch):
    monkeypatch.setattr(team_app.app.state.tokens, "email_from", lambda _: "jane.smith@acme.com")
    team_app.headers["authorization"] = "Bearer made-up"
    return team_app


def test_files_are_served_to_anyone(team_app):
    script = team_app.get("/assets/index-Ab12Cd34.js")
    assert script.text == "run()"
    assert script.headers["content-type"].startswith("text/javascript")
    assert team_app.get("/favicon.svg").text == "<svg/>"


def test_any_other_address_gets_the_page(team_app):
    for address in ("/", "/index.html", "/deals", "/deals/1", "/no/such/page", "/apiary", "/assets", "/assets/old.js"):
        assert_page(team_app.get(address))


def test_only_files_with_a_hash_in_their_name_are_kept_for_good(team_app):
    assert "immutable" in team_app.get("/assets/index-Ab12Cd34.js").headers["cache-control"]
    for address in ("/", "/deals/1", "/favicon.svg", "/assets/old.js"):
        assert team_app.get(address).headers["cache-control"] == "no-cache", address


def test_the_api_never_gives_the_page(signed_in):
    addresses = ("/api", "/api/", "/api/nothing", "/api/deals/1/nothing", "/api/index.html")
    for address in addresses:
        for method in ("GET", "DELETE"):
            response = signed_in.request(method, address)
            assert response.status_code == 404, f"{method} {address}"
            assert set(response.json()) == {"message", "fields"}
    del signed_in.headers["authorization"]
    for address in addresses:
        assert signed_in.get(address).status_code == 401, address


def test_pages_can_only_be_read(team_app):
    assert team_app.head("/deals").status_code == 200
    assert team_app.head("/deals").text == ""
    for method in ("POST", "PUT", "PATCH", "DELETE", "OPTIONS"):
        assert team_app.request(method, "/deals", json={}).status_code == 405, method


def test_pages_are_only_for_the_apps_own_host(team_app):
    assert team_app.get("/", headers={"host": "evil.example"}).status_code == 400


def get_as_written(app, address: str) -> tuple[int, str]:
    """TestClient tidies "../" away, so this hands the app an address as uvicorn does."""
    sent = []
    request = iter([{"type": "http.request", "body": b"", "more_body": False}])
    scope = {
        "type": "http",
        "method": "GET",
        "path": unquote(address),
        "raw_path": address.encode(),
        "query_string": b"",
        "root_path": "",
        "headers": [(b"host", b"127.0.0.1:8000")],
    }

    async def receive():
        return next(request, None) or await asyncio.Event().wait()

    async def send(message):
        sent.append(message)

    asyncio.run(app(scope, receive, send))
    return sent[0]["status"], b"".join(message.get("body", b"") for message in sent).decode()


def link(place, target):
    """A link to a folder. Windows allows only this kind without special rights."""
    if sys.platform == "win32":
        import _winapi

        _winapi.CreateJunction(str(target), str(place))
    else:
        place.symlink_to(target)


def test_nothing_outside_the_build_can_be_read(team_settings, build):
    outside = build.parent / "outside"
    outside.mkdir()
    (outside / "secret.txt").write_text(SECRET)
    (build.parent / "secret.txt").write_text(SECRET)
    link(build / "linked", outside)
    absolute = (outside / "secret.txt").as_posix()
    with open_app() as client:
        assert get_as_written(client.app, "/favicon.svg") == (200, "<svg/>")
        for address in [
            "/../secret.txt",
            "/assets/../../secret.txt",
            "/%2e%2e/secret.txt",
            "/..%2fsecret.txt",
            "/%252e%252e/secret.txt",
            "/..\\secret.txt",
            "/..%5csecret.txt",
            "/linked/secret.txt",
            f"/{absolute}",
            f"//{absolute}",
            f"/file:///{absolute}",
            "/favicon.svg%00",
            "/index.html%00.js",
        ]:
            assert get_as_written(client.app, address) == (200, PAGE), address


def test_hidden_files_are_not_served(team_settings, build):
    (build / ".accountable-built").write_text(SECRET)
    (build / ".hidden").mkdir()
    (build / ".hidden" / "file.txt").write_text(SECRET)
    with open_app() as client:
        assert_page(client.get("/.accountable-built"))
        assert_page(client.get("/.hidden/file.txt"))


def test_the_team_app_does_not_start_without_the_build(team_settings, build, tmp_path):
    (build / "index.html").unlink()
    with pytest.raises(pages.BuildMissing, match="npm start"), open_app():
        pass
    assert not (tmp_path / "team.db").exists(), "the database is left alone"


def test_practice_serves_no_pages(client):
    assert client.get("/").status_code == 404
