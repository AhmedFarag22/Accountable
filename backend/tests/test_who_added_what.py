"""R51's table of actions. Alex adds the records, and Jordan does what each test is about."""

import pytest

from backend.tests.conftest import Records

ALEX, JORDAN = "Alex Rivera", "Jordan Lee"
ADDED_BY_ALEX, CHANGED_BY_JORDAN, ADDED_BY_JORDAN = (ALEX, None), (ALEX, JORDAN), (JORDAN, None)
KINDS = ("organizations", "contacts", "deals")


def who(record: dict) -> tuple[str, str | None]:
    return record["created_by_name"], record["updated_by_name"]


@pytest.fixture
def org(empty):
    return empty.organization()


@pytest.fixture
def dana(empty, org):
    return empty.contact(org)


@pytest.fixture
def deal(empty, dana):
    return empty.deal(dana)


@pytest.fixture
def as_jordan(empty, jordan):
    return Records(jordan)


@pytest.fixture
def now_on(empty):
    """Who added and last changed a saved record, read again."""
    return lambda kind, record: who(empty.get(f"{kind}/{record['id']}"))


def edit(records, kind, record, **changes) -> dict:
    response = records.edit(kind, record, **changes)
    assert response.status_code == 200, response.text
    return response.json()


def move(records, deal, stage, before=None) -> dict:
    body = {"stage": stage, "before_deal_id": before and before["id"]}
    response = records.client.post(f"/api/deals/{deal['id']}/move", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def test_a_new_record_has_been_added_and_not_changed(org, dana, deal, now_on):
    for kind, record in zip(KINDS, (org, dana, deal), strict=True):
        assert who(record) == now_on(kind, record) == ADDED_BY_ALEX


def test_saving_an_edit_form(empty, as_jordan, org, dana, deal, now_on):
    for kind, record in zip(KINDS, (org, dana, deal), strict=True):
        assert who(edit(as_jordan, kind, record, name="Renamed")) == CHANGED_BY_JORDAN
        assert now_on(kind, record) == CHANGED_BY_JORDAN
        assert who(edit(empty, kind, record, name="Again")) == (ALEX, ALEX)


def test_saving_a_form_changes_only_that_record(as_jordan, org, dana, deal, now_on):
    edit(as_jordan, "deals", deal, name="Renamed")
    assert now_on("contacts", dana) == now_on("organizations", org) == ADDED_BY_ALEX
    edit(as_jordan, "contacts", dana, name="Renamed")
    assert now_on("organizations", org) == ADDED_BY_ALEX


def test_creating_an_organization_or_contact_inside_another_form(as_jordan, dana, now_on):
    new = as_jordan.add("deals", name="Refit", new_organization_name="Juniper Hotels", new_contact_name="Tomas Lind",
                        stage="New", value_cents=1, close_date="2027-01-31")  # fmt: skip
    assert now_on("organizations", {"id": new["organization_id"]}) == ADDED_BY_JORDAN
    assert now_on("contacts", {"id": new["contact_id"]}) == ADDED_BY_JORDAN
    moved = edit(as_jordan, "contacts", dana, organization_id=None, new_organization_name="Lakeside Dental")
    assert now_on("organizations", {"id": moved["organization_id"]}) == ADDED_BY_JORDAN


def test_typing_a_name_that_exists_changes_nothing_on_that_record(as_jordan, org, dana, now_on):
    as_jordan.add("deals", name="Refit", new_organization_name="HARBOR foods", new_contact_name="dana REYES",
                  stage="New", value_cents=1, close_date="2027-01-31")  # fmt: skip
    assert now_on("organizations", org) == now_on("contacts", dana) == ADDED_BY_ALEX


def test_moving_a_deal_to_another_stage(empty, as_jordan, dana, deal, now_on):
    other = empty.deal(dana, "Other", stage="Proposal")
    assert who(move(as_jordan, deal, "Proposal", before=other)) == CHANGED_BY_JORDAN
    [entry] = empty.get(f"deals/{deal['id']}/timeline")
    assert (entry["type"], who(entry)) == ("stage_change", ADDED_BY_JORDAN)
    assert now_on("deals", other) == now_on("contacts", dana) == ADDED_BY_ALEX


def test_changing_the_stage_in_the_form_adds_the_entry_too(empty, as_jordan, deal):
    assert who(edit(as_jordan, "deals", deal, stage="Proposal", probability=None)) == CHANGED_BY_JORDAN
    [entry] = empty.get(f"deals/{deal['id']}/timeline")
    assert who(entry) == ADDED_BY_JORDAN


def test_moving_a_card_within_its_column_records_nothing(empty, as_jordan, dana, deal, now_on):
    top = empty.deal(dana, "Top")
    assert who(move(as_jordan, deal, "New", before=top)) == ADDED_BY_ALEX
    assert [row["name"] for row in empty.get("deals")] == [deal["name"], "Top"]
    assert now_on("deals", top) == ADDED_BY_ALEX
    assert empty.get(f"deals/{deal['id']}/timeline") == []


def win_on_the_board(records, deal):
    move(records, deal, "Won")


def win_in_the_form(records, deal):
    edit(records, "deals", deal, stage="Won", probability=None, close_date=None)


@pytest.mark.parametrize("win", [win_on_the_board, win_in_the_form])
def test_a_deal_making_its_contact_a_customer(as_jordan, dana, deal, now_on, win):
    win(as_jordan, deal)
    assert now_on("contacts", dana) == CHANGED_BY_JORDAN


def create_as_won(records, deal, **contact):
    return records.add(
        "deals", name="Refit", organization_id=deal["organization_id"], stage="Won", value_cents=1, **contact
    )


def edit_to_won(records, deal, **contact):
    return edit(records, "deals", deal, stage="Won", probability=None, close_date=None, contact_id=None, **contact)


@pytest.mark.parametrize("save", [create_as_won, edit_to_won])
def test_a_contact_typed_in_a_won_deals_form_is_added_as_a_customer(empty, as_jordan, deal, now_on, save):
    contact = {"id": save(as_jordan, deal, new_contact_name="Tomas Lind")["contact_id"]}
    assert empty.get(f"contacts/{contact['id']}")["status"] == "Customer"
    assert now_on("contacts", contact) == ADDED_BY_JORDAN


@pytest.mark.parametrize("save", [create_as_won, edit_to_won])
def test_typing_an_existing_contacts_name_in_a_won_deals_form_changes_them(empty, as_jordan, dana, deal, now_on, save):
    assert save(as_jordan, deal, new_contact_name="dana REYES")["contact_id"] == dana["id"]
    assert empty.get(f"contacts/{dana['id']}")["status"] == "Customer"
    assert now_on("contacts", dana) == CHANGED_BY_JORDAN


def test_a_contact_who_is_already_a_customer_has_not_changed(empty, as_jordan, org, now_on):
    customer = empty.contact(org, "Omar", status="Customer")
    move(as_jordan, empty.deal(customer), "Won")
    assert now_on("contacts", customer) == ADDED_BY_ALEX


def test_a_deals_save_making_its_contact_join_an_organization(empty, as_jordan, org, dana, deal, now_on):
    other = empty.organization("Juniper Hotels")
    empty.client.delete(f"/api/organizations/{org['id']}")
    edit(as_jordan, "deals", deal, organization_id=other["id"])
    assert empty.get(f"contacts/{dana['id']}")["organization_id"] == other["id"]
    assert now_on("contacts", dana) == CHANGED_BY_JORDAN
    assert now_on("organizations", other) == ADDED_BY_ALEX


def test_marking_a_follow_up_done_or_not_done(empty, as_jordan, dana, now_on):
    call = empty.add("activities", type="call", description="Hi", contact_id=dana["id"], follow_up_date="2026-12-30")
    assert who(call) == ADDED_BY_ALEX
    mark = lambda records, done: records.client.patch(f"/api/activities/{call['id']}", json={"done": done}).json()
    assert who(mark(as_jordan, True)) == CHANGED_BY_JORDAN
    assert who(mark(empty, False)) == (ALEX, ALEX)
    assert now_on("contacts", dana) == ADDED_BY_ALEX


def test_logging_an_activity_changes_neither_the_contact_nor_the_deal(as_jordan, dana, deal, now_on):
    for kind, link, record in (("contacts", "contact_id", dana), ("deals", "deal_id", deal)):
        note = as_jordan.add("activities", type="note", description="Hi", **{link: record["id"]})
        assert who(note) == ADDED_BY_JORDAN
        assert now_on(kind, record) == ADDED_BY_ALEX


def archive_or_restore(records, product, action) -> dict:
    response = records.client.post(f"/api/products/{product['id']}/{action}", json={})
    assert response.status_code == 200, response.text
    return response.json()


def test_adding_and_editing_a_product(empty, as_jordan, now_on):
    product = empty.product()
    assert who(product) == now_on("products", product) == ADDED_BY_ALEX
    assert who(edit(as_jordan, "products", product, unit_price_cents=1)) == CHANGED_BY_JORDAN
    assert now_on("products", product) == CHANGED_BY_JORDAN


def test_archiving_and_restoring_a_product(empty, as_jordan, now_on):
    product = empty.product()
    assert who(archive_or_restore(as_jordan, product, "archive")) == CHANGED_BY_JORDAN
    assert now_on("products", product) == CHANGED_BY_JORDAN
    assert who(archive_or_restore(empty, product, "restore")) == (ALEX, ALEX)
    assert now_on("products", product) == (ALEX, ALEX)


def test_archiving_or_restoring_again_records_nobody(empty, as_jordan, now_on):
    product = empty.product()
    assert who(archive_or_restore(as_jordan, product, "restore")) == ADDED_BY_ALEX
    archive_or_restore(empty, product, "archive")
    assert who(archive_or_restore(as_jordan, product, "archive")) == (ALEX, ALEX)
    assert now_on("products", product) == (ALEX, ALEX)


def test_deleting_a_record_records_nothing_on_those_that_are_kept(empty, as_jordan, org, dana, deal, now_on):
    assert as_jordan.client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert now_on("contacts", dana) == now_on("deals", deal) == ADDED_BY_ALEX
    assert as_jordan.client.delete(f"/api/contacts/{dana['id']}").status_code == 204
    assert empty.get(f"deals/{deal['id']}")["contact_id"] is None
    assert now_on("deals", deal) == ADDED_BY_ALEX


@pytest.mark.parametrize("field", ["created_by", "updated_by", "created_by_name", "updated_by_name"])
def test_a_request_cannot_set_the_person(empty, org, dana, deal, field):
    note = empty.add("activities", type="note", description="Hi", contact_id=dana["id"])
    product = empty.product()
    link = {"organization_id": org["id"]}
    forms = {
        "organizations": {"name": "A"},
        "contacts": {"name": "A"} | link,
        "deals": {"name": "A", "stage": "New", "value_cents": 1, "close_date": "2027-01-31", "contact_id": dana["id"]}
        | link,
        "activities": {"type": "note", "description": "A", "contact_id": dana["id"]},
        "products": {"name": "A", "unit_price_cents": 1},
    }
    read = lambda: [empty.get(kind) for kind in (*KINDS, "products")] + [empty.get(f"contacts/{dana['id']}/timeline")]
    before, sent = read(), {field: "jordan.lee@example.com"}
    requests = [("POST", kind, form) for kind, form in forms.items()]
    requests += [
        ("PATCH", f"{kind}/{record['id']}", forms[kind]) for kind, record in zip(KINDS, (org, dana, deal), strict=True)
    ]
    requests += [
        ("PATCH", f"activities/{note['id']}", {"description": "A"}),
        ("PATCH", f"products/{product['id']}", forms["products"]),
        ("POST", f"deals/{deal['id']}/move", {"stage": "Won"}),
    ]
    for method, path, body in requests:
        response = empty.client.request(method, f"/api/{path}", json=body | sent)
        assert (response.status_code, list(response.json().get("fields", {}))) == (422, [field]), (method, path)
    assert read() == before


def test_lists_timelines_and_the_dashboard_have_names_and_no_emails(empty, as_jordan, dana, deal):
    edit(as_jordan, "deals", deal, stage="Proposal", probability=None, close_date="2026-12-26")
    as_jordan.add("activities", type="call", description="Hi", contact_id=dana["id"], follow_up_date="2026-12-30")
    dashboard = empty.get("dashboard")
    assert [who(entry) for entry in dashboard["recent"]] == [ADDED_BY_JORDAN] * 2
    assert [who(entry) for entry in dashboard["follow_ups"]] == [ADDED_BY_JORDAN]
    assert [who(row) for row in dashboard["attention"]] == [CHANGED_BY_JORDAN]
    empty.product()
    lists = [empty.get(kind) for kind in (*KINDS, "products")]
    assert [who(row) for rows in lists for row in rows] == [
        ADDED_BY_ALEX,
        ADDED_BY_ALEX,
        CHANGED_BY_JORDAN,
        ADDED_BY_ALEX,
    ]
    replies = str([dashboard, lists, empty.get(f"contacts/{dana['id']}/timeline")])
    assert "jordan.lee" not in replies and "alex.rivera" not in replies


def test_sample_records_show_sample_data(client):
    records = Records(client)
    dashboard = records.get("dashboard")
    rows = (
        [row for kind in (*KINDS, "products") for row in records.get(kind)]
        + dashboard["recent"]
        + dashboard["follow_ups"]
    )
    assert {who(row) for row in rows} == {("Sample data", None)}
