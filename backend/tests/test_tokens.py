"""Supabase's tokens, with a stand-in project that has real keys and serves them on this computer."""

import json
import threading
from datetime import UTC, datetime, timedelta
from http.server import BaseHTTPRequestHandler
from socketserver import ThreadingTCPServer

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from jwt.algorithms import ECAlgorithm, RSAAlgorithm

from backend.auth import tokens
from backend.auth.tokens import KeysUnavailable, SupabaseTokens, TokenRefused

EMAIL = "jane.smith@acme.com"
SHARED_SECRET = "an-old-shared-secret-made-up-for-tests"


class Project:
    def __init__(self):
        self.key = ec.generate_private_key(ec.SECP256R1())
        self.reply: bytes = self.key_set(ECAlgorithm.to_jwk(self.key.public_key(), as_dict=True), "ES256")
        self.status = 200
        self.fetches = 0
        self.address = ""

    def key_set(self, key: dict, signature: str) -> bytes:
        return json.dumps({"keys": [key | {"kid": "current", "alg": signature, "use": "sig"}]}).encode()

    def token(self, key=None, signature="ES256", key_id="current", without=(), **changes) -> str:
        claims = {
            "iss": f"{self.address}/auth/v1",
            "aud": "authenticated",
            "role": "authenticated",
            "email": EMAIL,
            "exp": datetime.now(UTC) + timedelta(hours=1),
        } | changes
        kept = {name: value for name, value in claims.items() if name not in without}
        return jwt.encode(kept, key or self.key, algorithm=signature, headers={"kid": key_id})


@pytest.fixture
def project():
    project = Project()

    class KeysPage(BaseHTTPRequestHandler):
        def do_GET(self):
            project.fetches += 1
            found = self.path == "/auth/v1/.well-known/jwks.json"
            self.send_response(project.status if found else 404)
            self.end_headers()
            self.wfile.write(project.reply)

        def log_message(self, format, *args):
            pass

    with ThreadingTCPServer(("127.0.0.1", 0), KeysPage) as server:
        project.address = f"http://127.0.0.1:{server.server_address[1]}"
        threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True).start()
        yield project
        server.shutdown()


@pytest.fixture
def checker(project):
    return SupabaseTokens(project.address)


def test_a_good_token_gives_the_email(project, checker):
    assert checker.email_from(project.token()) == EMAIL


def test_a_project_can_sign_with_rsa(project, checker):
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    project.reply = project.key_set(RSAAlgorithm.to_jwk(key.public_key(), as_dict=True), "RS256")
    assert checker.email_from(project.token(key=key, signature="RS256")) == EMAIL


@pytest.mark.parametrize(
    "changes",
    [
        {"exp": datetime.now(UTC) - timedelta(minutes=5)},
        {"without": ["exp"]},
        {"iss": "https://another.supabase.co/auth/v1"},
        {"without": ["iss"]},
        {"aud": "somewhere-else"},
        {"without": ["aud"]},
        {"role": "anon"},
        {"role": "service_role"},
        {"without": ["role"]},
        {"email": ""},
        {"email": None},
        {"without": ["email"]},
        {"key": ec.generate_private_key(ec.SECP256R1())},
        {"key_id": "unknown"},
    ],
    ids=str,
)
def test_a_token_that_is_wrong_in_one_way_is_refused(project, checker, changes):
    token = project.token(**changes)
    with pytest.raises(TokenRefused):
        checker.email_from(token)


def test_a_changed_token_is_refused(project, checker):
    header, _, signature = project.token().split(".")
    _, claims, _ = project.token(email="someone.else@acme.com").split(".")
    with pytest.raises(TokenRefused):
        checker.email_from(f"{header}.{claims}.{signature}")


def test_text_that_is_not_a_token_is_refused(checker):
    for text in ("x", "a.b.c", "é.é.é", "e30.e30.", "null.null.null", "." * 5000):
        with pytest.raises(TokenRefused):
            checker.email_from(text)


def test_unsigned_tokens_are_refused(project, checker):
    claims = jwt.decode(project.token(), options={"verify_signature": False})
    unsigned = jwt.encode(claims, "", algorithm="none", headers={"kid": "current"})
    with pytest.raises(TokenRefused):
        checker.email_from(unsigned)


def test_the_log_explains_a_project_that_signs_the_old_way(project, checker, caplog):
    project.reply = b'{"keys": []}'
    token = project.token(key=SHARED_SECRET, signature="HS256")
    with pytest.raises(TokenRefused):
        checker.email_from(token)
    assert "move to the new signing keys" in caplog.text
    assert not any(part in caplog.text for part in [*token.split("."), EMAIL])


def test_the_keys_are_kept_between_requests(project, checker):
    for _ in range(5):
        checker.email_from(project.token())
    assert project.fetches == 1


def test_unknown_keys_cannot_make_the_app_fetch_every_time(project, checker):
    checker.email_from(project.token())
    for number in range(20):
        with pytest.raises(TokenRefused):
            checker.email_from(project.token(key_id=f"made-up-{number}"))
    assert project.fetches == 1


@pytest.mark.parametrize(("status", "reply"), [(500, b""), (200, b"<html>Not the keys</html>"), (200, b'{"keys": []}')])
def test_a_failed_fetch_is_not_a_refusal(project, checker, monkeypatch, status, reply):
    working = project.reply
    project.status, project.reply = status, reply
    for _ in range(5):
        with pytest.raises(KeysUnavailable):
            checker.email_from(project.token())
    assert project.fetches == 1, "a service that's down is left alone for a while"

    project.status, project.reply = 200, working
    monkeypatch.setattr(tokens.time, "monotonic", lambda now=tokens.time.monotonic: now() + 10)
    assert checker.email_from(project.token()) == EMAIL
