"""The shapes of the company settings' request and reply, with the limits in R60."""

import re
from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, BeforeValidator, Field

from backend.auth.people import SAMPLE
from backend.schemas import ChangedByName, Email, Name, Request, ShortText, Tidy

MAX_RATE = 100_000  # 100%, in thousandths of a percent
MAX_DAYS = 365


def _whole_number(highest: int, problem: str) -> BeforeValidator:
    """From 0 to the highest. Blank is allowed, and stays apart from 0."""

    def check(value: object) -> object:
        if value is not None and (type(value) is not int or not 0 <= value <= highest):
            raise ValueError(problem)
        return value

    return BeforeValidator(check)


def _prefix(example: str) -> AfterValidator:
    def check(value: str | None) -> str | None:
        if value is not None and not re.fullmatch(r"[A-Za-z0-9-]{1,10}", value):
            raise ValueError(f"Use up to 10 letters, digits and hyphens, such as {example}.")
        return value

    return AfterValidator(check)


TaxRate = _whole_number(MAX_RATE, "Enter a tax rate from 0 to 100, with up to three decimals.")
PaymentTerms = _whole_number(MAX_DAYS, "Enter a whole number of days from 0 to 365.")


class CompanySettingsIn(Request):
    """Every field must be sent, so a partial request can't blank the others. Null means blank."""

    name: Name
    address: Annotated[str | None, Field(max_length=500), Tidy]
    email: Email
    phone: ShortText
    tax_label: Annotated[str | None, Field(max_length=50), Tidy]
    tax_rate_thousandths: Annotated[int | None, TaxRate, Tidy]
    payment_terms_days: Annotated[int | None, PaymentTerms, Tidy]
    quote_prefix: Annotated[str | None, _prefix("QT-"), Tidy]
    invoice_prefix: Annotated[str | None, _prefix("INV-"), Tidy]


def _is_sample(updated_by: str | None) -> bool:
    return updated_by == SAMPLE


class CompanySettings(BaseModel):
    """Blank until someone fills the settings in."""

    name: str | None
    address: str | None
    email: str | None
    phone: str | None
    tax_label: str | None
    tax_rate_thousandths: int | None
    payment_terms_days: int | None
    quote_prefix: str | None
    invoice_prefix: str | None
    updated_at: datetime | None
    updated_by_name: ChangedByName
    is_sample: Annotated[bool, Field(validation_alias="updated_by"), BeforeValidator(_is_sample)]
