"""Works out who a token belongs to: Supabase's for the team, our own for practice.

Expiry uses the real time, never backend.clock, which tests set to a fixed date.
"""

import logging
import secrets
import time
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from sqlalchemy import insert, select

from backend import config
from backend.db.database import Database
from backend.db.tables import app_meta

logger = logging.getLogger("accountable")

PUBLIC_KEY_SIGNATURES = ["ES256", "RS256"]
SIGNED_IN = "authenticated"
KEEP_KEYS_SECONDS = 300
FETCH_SECONDS = 5
PAUSE_AFTER_FAILURE_SECONDS = 5
# This computer's clock and Supabase's can differ a little.
CLOCK_DIFFERENCE = timedelta(seconds=30)

PRACTICE_KEY = "practice_key"
PRACTICE_SIGNATURE = "HS256"
PRACTICE_AUDIENCE = "accountable-practice"
PRACTICE_SESSION = timedelta(days=30)


class TokenRefused(Exception):
    """The token isn't valid, so the person has to sign in."""


class KeysUnavailable(Exception):
    """The token couldn't be checked, so it may still be good."""


def _email_in(claims: dict[str, Any]) -> str:
    email = claims.get("email")
    if not isinstance(email, str) or not email.strip():
        raise TokenRefused
    return email


class _SupabaseKeys(jwt.PyJWKClient):
    """Keeps the keys, and looks for a new one at most every 30 seconds, whatever tokens arrive."""

    def __init__(self, address: str):
        super().__init__(address, lifespan=KEEP_KEYS_SECONDS, timeout=FETCH_SECONDS)
        self._paused_until = 0.0

    def fetch_data(self) -> Any:
        """After a failure, pauses, so requests don't queue up behind a service that isn't answering."""
        if time.monotonic() < self._paused_until:
            raise KeysUnavailable
        try:
            return super().fetch_data()
        except (jwt.PyJWTError, OSError, ValueError) as error:
            logger.warning("Supabase's signing keys couldn't be fetched: %s", error)
            self._paused_until = time.monotonic() + PAUSE_AFTER_FAILURE_SECONDS
            raise KeysUnavailable from error


class SupabaseTokens:
    def __init__(self, project_address: str):
        self._issuer = f"{project_address}/auth/v1"
        self._keys = _SupabaseKeys(f"{self._issuer}/.well-known/jwks.json")

    def email_from(self, token: str) -> str:
        try:
            claims = self._claims(token)
        except jwt.PyJWTError as error:
            raise TokenRefused from error
        if claims.get("role") != SIGNED_IN:
            raise TokenRefused
        return _email_in(claims)

    def _claims(self, token: str) -> dict[str, Any]:
        header = jwt.get_unverified_header(token)
        signature, key_id = header.get("alg"), header.get("kid")
        if signature == "HS256":
            logger.warning(
                "A sign-in was refused because its token is signed with a shared secret. If nobody can sign in, "
                "open JWT Keys in the Supabase project's settings and move to the new signing keys."
            )
        if signature not in PUBLIC_KEY_SIGNATURES or not key_id:
            raise TokenRefused
        return jwt.decode(
            token,
            self._keys.get_signing_key(key_id),
            algorithms=PUBLIC_KEY_SIGNATURES,
            audience=SIGNED_IN,
            issuer=self._issuer,
            leeway=CLOCK_DIFFERENCE,
            options={"require": ["exp", "aud", "iss"]},
        )


class PracticeTokens:
    """Signed with a key that only this practice database has, so they work nowhere else."""

    def __init__(self, database: Database):
        self._key = _practice_key(database)

    def token_for(self, email: str) -> str:
        expires = datetime.now(UTC) + PRACTICE_SESSION
        claims = {"email": email, "aud": PRACTICE_AUDIENCE, "exp": expires}
        return jwt.encode(claims, self._key, algorithm=PRACTICE_SIGNATURE)

    def email_from(self, token: str) -> str:
        try:
            claims = jwt.decode(
                token,
                self._key,
                algorithms=[PRACTICE_SIGNATURE],
                audience=PRACTICE_AUDIENCE,
                options={"require": ["exp", "aud"]},
            )
        except jwt.PyJWTError as error:
            raise TokenRefused from error
        return _email_in(claims)


def _practice_key(database: Database) -> str:
    """Made once and kept, so a restart signs nobody out."""
    with database.write() as connection:
        key = connection.scalar(select(app_meta.c.value).where(app_meta.c.key == PRACTICE_KEY))
        if key is None:
            key = secrets.token_hex(32)
            connection.execute(insert(app_meta).values(key=PRACTICE_KEY, value=key))
    return key


Tokens = SupabaseTokens | PracticeTokens


def tokens_for(database: Database) -> Tokens:
    return PracticeTokens(database) if config.is_practice() else SupabaseTokens(config.supabase_url())
