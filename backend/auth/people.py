"""People are known by their email, and named from it (R47)."""

import re
from dataclasses import dataclass

SAMPLE = "sample"


@dataclass(frozen=True)
class Person:
    email: str
    name: str
    initials: str


def _words(email: str) -> list[str]:
    mailbox = email.split("@")[0]
    words = re.findall(r"[^\s._-]+", mailbox.split("+")[0])
    return [word.capitalize() for word in words] or [mailbox]


def name_of(email: str) -> str:
    return "Sample data" if email == SAMPLE else " ".join(_words(email))


def person_from(email: str) -> Person:
    words = _words(email)
    ends = words if len(words) == 1 else [words[0], words[-1]]
    return Person(email=email, name=name_of(email), initials="".join(word[0] for word in ends))


# The only people in practice, where nobody needs a password.
TEAMMATES = [person_from(f"{name}@example.com") for name in ("alex.rivera", "jordan.lee", "sam.patel")]
