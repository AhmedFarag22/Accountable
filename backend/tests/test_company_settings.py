"""The company's details for its documents (R59 to R63)."""

from datetime import datetime

import pytest
from sqlalchemy import func, insert, select, update
from sqlalchemy.exc import IntegrityError

from backend.db.tables import company_settings

ADDRESS = "/api/company-settings"
NOW = datetime(2026, 12, 25, 10)
LATER = "2027-01-04T09:40:00"
FORM = {
    "name": "Northwind Trading",
    "address": "12 Long Lane\nAlbany, NY 12207",
    "email": "hello@northwind.example.com",
    "phone": "(518) 555-0100",
    "tax_label": "VAT",
    "tax_rate_thousandths": 8_100,
    "payment_terms_days": 45,
    "quote_prefix": "Q-",
    "invoice_prefix": "Bill-27-",
}
BLANK = dict.fromkeys(FORM)
RATE = "Enter a tax rate from 0 to 100, with up to three decimals."
DAYS = "Enter a whole number of days from 0 to 365."
QUOTE = "Use up to 10 letters, digits and hyphens, such as QT-."
INVOICE = "Use up to 10 letters, digits and hyphens, such as INV-."
EMAIL = "Enter an email address like name@company.com."
REQUIRED = "This is required."


def get(client) -> dict:
    response = client.get(ADDRESS)
    assert response.status_code == 200, response.text
    return response.json()


def save(client, **changes) -> dict:
    response = client.patch(ADDRESS, json=FORM | changes)
    assert response.status_code == 200, response.text
    return response.json()


def refusal(client, body: dict) -> dict[str, str]:
    """What's said beside each field, after checking that nothing was saved."""
    before = get(client)
    response = client.patch(ADDRESS, json=body)
    assert response.status_code == 422, response.text
    assert get(client) == before
    return response.json()["fields"]


def details(settings: dict) -> dict:
    return {name: settings[name] for name in FORM}


@pytest.fixture
def blank(client):
    """A database with no settings, as after a clear."""
    with client.app.state.database.write() as connection:
        connection.execute(company_settings.delete())
    return client


def test_a_new_database_has_the_made_up_companys(client):
    settings = get(client)
    assert settings["name"] == "Larkfield Business Systems"
    assert "New York" in settings["address"]
    assert settings["email"].endswith(".example.com") and "555-01" in settings["phone"]
    assert (settings["tax_label"], settings["tax_rate_thousandths"]) == ("Sales tax", 8_875)
    assert settings["payment_terms_days"] == 30
    assert (settings["quote_prefix"], settings["invoice_prefix"]) == ("QT-", "INV-")
    assert settings["is_sample"] is True
    assert (settings["updated_by_name"], settings["updated_at"]) == ("Sample data", "2026-12-25T10:00:00")


def test_the_made_up_companys_settings_can_be_saved_as_they_are(client):
    settings = get(client)
    assert details(save(client, **details(settings))) == details(settings)


def test_with_nobody_having_filled_them_in_everything_is_blank(blank):
    nobody = {"updated_at": None, "updated_by_name": None, "is_sample": False}
    assert get(blank) == BLANK | nobody


def test_every_field_is_saved_and_a_teammate_gets_the_same(client, jordan):
    saved = save(client)
    assert details(saved) == FORM
    assert get(client) == get(jordan) == saved


def test_the_last_save_wins(client, jordan):
    save(client, phone="1")
    save(jordan, phone="2", tax_label=None)
    assert details(get(client)) == FORM | {"phone": "2", "tax_label": None}


@pytest.mark.parametrize("rate", [0, 1, 8_875, 100_000])
def test_tax_rates_are_kept_exactly(client, rate):
    save(client, tax_rate_thousandths=rate)
    assert get(client)["tax_rate_thousandths"] == rate


@pytest.mark.parametrize("rate", [100_001, 150_000, -1, 8_875.5, 8_875.0, "8875", True])
def test_other_tax_rates_are_refused(client, rate):
    assert refusal(client, FORM | {"tax_rate_thousandths": rate}) == {"tax_rate_thousandths": RATE}


@pytest.mark.parametrize("days", [0, 30, 365])
def test_payment_terms_are_kept(client, days):
    save(client, payment_terms_days=days)
    assert get(client)["payment_terms_days"] == days


@pytest.mark.parametrize("days", [-1, 366, 400, 1.5, "30", False])
def test_other_payment_terms_are_refused(client, days):
    assert refusal(client, FORM | {"payment_terms_days": days}) == {"payment_terms_days": DAYS}


@pytest.mark.parametrize(
    ("field", "longest"), [("name", 200), ("address", 500), ("phone", 200), ("tax_label", 50), ("quote_prefix", 10)]
)
def test_text_can_be_as_long_as_its_limit(client, field, longest):
    assert save(client, **{field: "a" * longest})[field] == "a" * longest


@pytest.mark.parametrize(("field", "longest"), [("name", 200), ("address", 500), ("phone", 200), ("tax_label", 50)])
def test_longer_text_is_refused(client, field, longest):
    assert refusal(client, FORM | {field: "a" * (longest + 1)}) == {field: f"Use {longest} characters or fewer."}


@pytest.mark.parametrize("email", ["hello", "hello@northwind", "@northwind.com", "a b@northwind.com"])
def test_an_email_has_to_look_like_one(client, email):
    assert refusal(client, FORM | {"email": email}) == {"email": EMAIL}


@pytest.mark.parametrize("prefix", ["QT-", "qt27-", "-", "0", "ABCDEFGH-1"])
def test_prefixes_keep_their_capitals(client, prefix):
    saved = save(client, quote_prefix=prefix, invoice_prefix=prefix)
    assert (saved["quote_prefix"], saved["invoice_prefix"]) == (prefix, prefix)


@pytest.mark.parametrize("prefix", ["Q T", "QTÉ-", "QT_", "QT/", "٣", "QT\n-", "ABCDEFGH-12"])
def test_other_prefixes_are_refused(client, prefix):
    sent = FORM | {"quote_prefix": prefix, "invoice_prefix": prefix}
    assert refusal(client, sent) == {"quote_prefix": QUOTE, "invoice_prefix": INVOICE}


def test_every_problem_is_named_at_once(client):
    wrong = {"name": " ", "email": "hello", "tax_rate_thousandths": 150_000, "payment_terms_days": 400}
    assert refusal(client, FORM | wrong) == {
        "name": REQUIRED,
        "email": EMAIL,
        "tax_rate_thousandths": RATE,
        "payment_terms_days": DAYS,
    }


def test_a_refused_save_does_not_count_as_a_change(client, jordan, monkeypatch):
    before = save(client)
    monkeypatch.setenv("ACCOUNTABLE_NOW", LATER)
    assert jordan.patch(ADDRESS, json=FORM | {"payment_terms_days": 400}).status_code == 422
    assert get(client) == before


def test_only_the_company_name_is_required(blank):
    assert details(save(blank, **BLANK | {"name": "Northwind"})) == BLANK | {"name": "Northwind"}


@pytest.mark.parametrize("name", [None, "", "   "])
def test_the_company_name_cannot_be_blank(blank, name):
    assert refusal(blank, FORM | {"name": name}) == {"name": REQUIRED}


def test_spaces_at_either_end_are_removed_and_spaces_alone_are_blank(client):
    saved = save(client, name="  Northwind ", address="\n12 Long Lane\nAlbany \n", quote_prefix=" Q- ", phone="  ")
    assert saved["name"] == "Northwind"
    assert saved["address"] == "12 Long Lane\nAlbany"
    assert (saved["quote_prefix"], saved["phone"]) == ("Q-", None)


def test_blank_is_kept_apart_from_0(client):
    """No tax and payment at once are decisions. Blank means nobody has decided."""
    numbers = ("tax_rate_thousandths", "payment_terms_days")
    for value in (0, None):
        save(client, **dict.fromkeys(numbers, value))
        settings = get(client)
        assert [settings[name] for name in numbers] == [value, value]
        with client.app.state.database.read() as connection:
            row = connection.execute(select(company_settings)).mappings().one()
        assert [row[name] for name in numbers] == [value, value]


@pytest.mark.parametrize("field", FORM)
def test_a_field_left_out_is_refused(client, field):
    """Otherwise a partial request would blank the rest."""
    body = {name: value for name, value in FORM.items() if name != field}
    assert refusal(client, body) == {field: REQUIRED}


@pytest.mark.parametrize("field", ["updated_by", "updated_by_name", "updated_at", "is_sample", "id"])
def test_a_request_cannot_set_who_or_when(client, field):
    assert list(refusal(client, FORM | {field: "2020-01-01T00:00:00"})) == [field]


def test_who_and_when_come_from_the_person_signed_in_and_the_teams_clock(client, jordan, monkeypatch):
    saved = save(client)
    assert (saved["updated_by_name"], saved["updated_at"]) == ("Alex Rivera", "2026-12-25T10:00:00")
    assert saved["is_sample"] is False
    monkeypatch.setenv("ACCOUNTABLE_NOW", LATER)
    # Nothing is different, and it still counts.
    save(jordan)
    settings = get(client)
    assert details(settings) == FORM
    assert (settings["updated_by_name"], settings["updated_at"]) == ("Jordan Lee", LATER)
    assert "jordan.lee" not in str(settings)


def test_the_first_save_adds_the_only_row(blank):
    save(blank)
    save(blank, name="Renamed")
    assert get(blank)["name"] == "Renamed"
    with blank.app.state.database.read() as connection:
        assert connection.scalar(select(func.count()).select_from(company_settings)) == 1


@pytest.mark.parametrize(("values", "rule"), [({}, "UNIQUE"), ({"id": 2}, "one_row")])
def test_the_database_refuses_a_second_row(client, values, rule):
    row = {"name": "Another", "updated_at": NOW, "updated_by": "jane.smith@example.com"}
    with pytest.raises(IntegrityError, match=rule), client.app.state.database.write() as connection:
        connection.execute(insert(company_settings).values(row | values))
    assert get(client)["name"] == "Larkfield Business Systems"


@pytest.mark.parametrize(
    ("column", "value", "rule"),
    [
        ("tax_rate_thousandths", 100_001, "tax_rate"),
        ("tax_rate_thousandths", -1, "tax_rate"),
        ("payment_terms_days", 366, "payment_terms"),
        ("payment_terms_days", -1, "payment_terms"),
    ],
)
def test_the_database_checks_the_ranges_too(client, column, value, rule):
    with (
        pytest.raises(IntegrityError, match=f"ck_company_settings_{rule}"),
        client.app.state.database.write() as connection,
    ):
        connection.execute(update(company_settings).values({column: value}))
