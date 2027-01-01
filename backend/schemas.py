"""What the requests and responses of every business area are made from."""

import re
from datetime import date
from typing import Annotated
from urllib.parse import urlsplit

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field

from backend.auth.people import name_of

MAX_CENTS = 100_000_000_000_00  # $100 billion, which JavaScript still adds up exactly
EMAIL = re.compile(r"[^\s@]+@[^\s@.]+(\.[^\s@.]+)+")


def _tidy(value: object) -> object:
    """Trims text, and treats empty text as nothing."""
    return (value.strip() or None) if isinstance(value, str) else value


def _email(value: str | None) -> str | None:
    if value is not None and not EMAIL.fullmatch(value):
        raise ValueError("Enter an email address like name@company.com.")
    return value


def _website(value: str | None) -> str | None:
    if value is None:
        return None
    address = value if "://" in value else f"https://{value}"
    problem = ValueError("Enter a web address like company.com.")
    try:
        parts = urlsplit(address)
        _ = parts.port
    except ValueError:
        raise problem from None
    host = parts.hostname or ""
    if parts.scheme.lower() not in ("http", "https") or parts.username is not None:
        raise problem
    if re.search(r"\s", address) or not re.fullmatch(r"[^.\s]+(\.[^.\s]+)+", host):
        raise problem
    return address


def _cents(value: object) -> object:
    if type(value) is not int or not 0 <= value <= MAX_CENTS:
        raise ValueError("Enter an amount of $0 or more, with up to two decimals.")
    return value


def _full_year(value: date | None) -> date | None:
    """Date fields accept a year typed as 27, which means the year 27."""
    if value is not None and value.year < 1900:
        raise ValueError("Enter the year in full, such as 2027.")
    return value


Tidy = BeforeValidator(_tidy)
FullYear = AfterValidator(_full_year)
Name = Annotated[str, Field(max_length=200), Tidy]
ShortText = Annotated[str | None, Field(max_length=200), Tidy]
LongText = Annotated[str | None, Field(max_length=10_000), Tidy]
Email = Annotated[str | None, Field(max_length=320), AfterValidator(_email), Tidy]
Website = Annotated[str | None, Field(max_length=2_000), AfterValidator(_website), Tidy]
Cents = Annotated[int, BeforeValidator(_cents)]


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _name_if_any(email: str | None) -> str | None:
    return None if email is None else name_of(email)


# Who last changed something, worked out from the email saved with the row. The email is never sent.
ChangedByName = Annotated[str | None, Field(validation_alias="updated_by"), BeforeValidator(_name_if_any)]


class WhoAddedIt(BaseModel):
    """The names of the people behind a record (R51)."""

    created_by_name: Annotated[str, Field(validation_alias="created_by"), BeforeValidator(name_of)]
    updated_by_name: ChangedByName
