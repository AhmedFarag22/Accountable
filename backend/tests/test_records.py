import pytest

LONG = "x" * 201


def refused(response, field):
    assert response.status_code == 422, response.text
    assert field in response.json()["fields"], response.json()
    return response.json()["fields"][field]


@pytest.fixture
def org(empty):
    return empty.organization()


@pytest.fixture
def dana(empty, org):
    return empty.contact(org)


def test_required_fields(empty):
    post = empty.client.post
    assert refused(post("/api/organizations", json={}), "name") == "This is required."
    assert refused(post("/api/organizations", json={"name": "   "}), "name") == "This is required."
    assert refused(post("/api/contacts", json={"name": "Dana"}), "organization_id")
    missing = post("/api/deals", json={}).json()["fields"]
    assert {"name", "stage", "value_cents"} <= set(missing)


def test_lengths(empty, org):
    post = empty.client.post
    assert "200 characters" in refused(post("/api/organizations", json={"name": LONG}), "name")
    assert "10,000 characters" in refused(
        post("/api/organizations", json={"name": "A", "notes": "x" * 10_001}), "notes"
    )
    assert refused(post("/api/contacts", json={"name": "A", "new_organization_name": LONG}), "new_organization_name")
    empty.organization(name="x" * 200, notes="x" * 10_000)


def test_text_is_trimmed_and_blank_text_is_nothing(empty):
    saved = empty.organization(name="  Fern & Finch ", industry="  ", notes=" Hello ")
    assert (saved["name"], saved["industry"], saved["notes"]) == ("Fern & Finch", None, "Hello")


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("harborfoods.com", "https://harborfoods.com"),
        ("http://harborfoods.com/about", "http://harborfoods.com/about"),
        ("https://shop.harborfoods.co.uk:8080/a?b=c", "https://shop.harborfoods.co.uk:8080/a?b=c"),
        ("", None),
    ],
)
def test_websites(empty, typed, saved):
    assert empty.organization(website=typed)["website"] == saved


@pytest.mark.parametrize(
    "website", ["javascript:alert(1)", "javascript://a.com/%0aalert(1)", "ftp://a.com", "mailto:a@b.com", "not a site", "nothing", "https://"]
)  # fmt: skip
def test_unsafe_and_broken_websites_are_refused(empty, website):
    refused(empty.client.post("/api/organizations", json={"name": "A", "website": website}), "website")


def test_emails(empty, org):
    for email in ("dana@harborfoods.com", "d.r+x@mail.harborfoods.co.uk", "", None):
        empty.contact(org, email=email)
    for email in ("dana", "dana@", "@harbor.com", "dana@harbor", "da na@harbor.com", "a@b@c.com", "a@b..com"):
        body = {"name": "Dana", "organization_id": org["id"], "email": email}
        assert "like name@company.com" in refused(empty.client.post("/api/contacts", json=body), "email")


def test_money_and_probability(empty, dana):
    assert empty.deal(dana, value_cents=0, probability=0)["value_cents"] == 0
    assert empty.deal(dana, value_cents=4_800_050, probability=100)["value_cents"] == 4_800_050
    body = {"name": "D", "organization_id": dana["organization_id"], "contact_id": dana["id"], "stage": "New", "close_date": "2027-01-01"}  # fmt: skip
    for value in (-1, 10.5, "12", True, 10**16):
        assert "$0 or more" in refused(
            empty.client.post("/api/deals", json=body | {"value_cents": value}), "value_cents"
        )
    for probability in (-1, 101, 12.5, "50"):
        response = empty.client.post("/api/deals", json=body | {"value_cents": 1, "probability": probability})
        assert refused(response, "probability") == "Enter a whole number from 0 to 100."
    assert refused(
        empty.client.post("/api/deals", json=body | {"value_cents": 1, "close_date": "2027-02-30"}), "close_date"
    )
    short_year = empty.client.post("/api/deals", json=body | {"value_cents": 1, "close_date": "0027-01-05"})
    assert refused(short_year, "close_date") == "Enter the year in full, such as 2027."


def test_organization_figures(empty, org, dana):
    empty.deal(dana, value_cents=100)
    empty.deal(dana, stage="Negotiation", value_cents=250)
    empty.deal(dana, stage="Won", value_cents=1_000)
    empty.deal(dana, stage="Lost", value_cents=5_000)
    other = empty.organization("Quiet")
    listed = {row["id"]: row for row in empty.get("organizations")}
    keys = ("contact_count", "open_deal_count", "open_value_cents", "won_value_cents")
    assert [listed[org["id"]][key] for key in keys] == [1, 2, 350, 1_000]
    assert [listed[other["id"]][key] for key in keys] == [0, 0, 0, 0]
    assert empty.get(f"organizations/{org['id']}") == listed[org["id"]]


def test_a_missing_record_says_so(empty):
    for kind in ("organizations", "contacts", "deals"):
        response = empty.client.get(f"/api/{kind}/99")
        assert response.status_code == 404
        assert "no longer exists" in response.json()["message"]


def test_new_names_are_saved_with_the_form(empty):
    deal = empty.add("deals", name="Refit", new_organization_name="Harbor Foods", new_contact_name="Dana Reyes",
                     stage="New", value_cents=100, close_date="2027-01-01")  # fmt: skip
    assert (deal["organization_name"], deal["contact_name"]) == ("Harbor Foods", "Dana Reyes")
    [contact] = empty.get("contacts")
    assert (contact["status"], contact["organization_id"]) == ("Lead", deal["organization_id"])
    assert empty.add("contacts", name="Amara", new_organization_name="Lakeside")["organization_name"] == "Lakeside"


def test_nothing_is_saved_when_part_of_a_form_is_refused(empty):
    body = {"name": "Refit", "new_organization_name": "Harbor Foods", "stage": "New", "value_cents": 1, "close_date": "2027-01-01"}  # fmt: skip
    refused(empty.client.post("/api/deals", json=body), "contact_id")
    refused(empty.client.post("/api/deals", json=body | {"new_contact_name": "Dana", "contact_id": 99}), "contact_id")
    assert empty.get("organizations") == empty.get("contacts") == empty.get("deals") == []


def test_a_new_name_that_exists_uses_that_record(empty, org, dana):
    body = {"name": "Refit", "new_organization_name": "HARBOR foods", "new_contact_name": "dana REYES", "stage": "New", "value_cents": 1, "close_date": "2027-01-01"}  # fmt: skip
    deal = empty.add("deals", **body)
    assert (deal["organization_id"], deal["contact_id"]) == (org["id"], dana["id"])
    assert len(empty.get("organizations")) == len(empty.get("contacts")) == 1


# É can be one character, or an E and then an accent. Both look the same.
ACCENT_STORED_TWO_WAYS = [("Jos\u00e9", "JOSE\u0301"), ("Jose\u0301", "JOS\u00c9")]


@pytest.mark.parametrize(("saved", "typed"), ACCENT_STORED_TWO_WAYS)
def test_a_new_organization_name_matches_however_its_accent_is_stored(empty, saved, typed):
    org = empty.organization(saved)
    assert empty.add("contacts", name="Dana", new_organization_name=typed)["organization_id"] == org["id"]
    assert empty.add("contacts", name="Omar", new_organization_name="Jose")["organization_id"] != org["id"]
    assert [row["name"] for row in empty.get("organizations")] == [saved, "Jose"]


@pytest.mark.parametrize(("saved", "typed"), ACCENT_STORED_TWO_WAYS)
def test_a_new_contact_name_matches_however_its_accent_is_stored(empty, org, saved, typed):
    contact = empty.contact(org, saved)
    body = {"name": "Refit", "organization_id": org["id"], "stage": "New", "value_cents": 1, "close_date": "2027-01-01"}
    assert empty.add("deals", **body, new_contact_name=typed)["contact_id"] == contact["id"]
    assert empty.add("deals", **body, new_contact_name="Jose")["contact_id"] != contact["id"]
    assert [row["name"] for row in empty.get("contacts")] == [saved, "Jose"]


def test_a_contact_from_another_organization_is_refused(empty, dana):
    other = empty.organization("Juniper Hotels")
    body = {"name": "D", "organization_id": other["id"], "contact_id": dana["id"], "stage": "New", "value_cents": 1, "close_date": "2027-01-01"}  # fmt: skip
    assert "isn't at this organization" in refused(empty.client.post("/api/deals", json=body), "contact_id")


def test_a_saved_pair_stays_valid_after_the_contact_moves(empty, org, dana):
    deal = empty.deal(dana)
    other = empty.organization("Juniper Hotels")
    assert empty.edit("contacts", dana, organization_id=other["id"]).status_code == 200
    kept = empty.get(f"deals/{deal['id']}")
    assert (kept["organization_id"], kept["contact_id"]) == (org["id"], dana["id"])

    assert empty.edit("deals", deal, name="Renamed").status_code == 200
    # Once the pair changes, the usual rule applies again.
    colleague = empty.contact(org, "Second")
    assert empty.edit("deals", deal, contact_id=colleague["id"]).status_code == 200
    refused(empty.edit("deals", deal, contact_id=dana["id"]), "contact_id")


def test_a_blank_link_must_be_filled_in_at_the_next_edit(empty, org, dana):
    deal = empty.deal(dana)
    empty.client.delete(f"/api/organizations/{org['id']}")
    contact, deal = empty.get(f"contacts/{dana['id']}"), empty.get(f"deals/{deal['id']}")
    assert contact["organization_id"] is None and deal["organization_id"] is None
    refused(empty.edit("contacts", contact, name="Dana R"), "organization_id")
    refused(empty.edit("deals", deal, name="Refit 2"), "organization_id")
    assert empty.edit("contacts", contact, organization_id=None, new_organization_name="Harbor").status_code == 200


def test_a_contact_with_no_organization_joins_the_one_chosen_for_their_deal(empty, org, dana):
    deal = empty.deal(dana)
    empty.client.delete(f"/api/organizations/{org['id']}")
    other = empty.organization("Juniper Hotels")
    # Only on the deal they are already the contact for.
    body = {"name": "D", "organization_id": other["id"], "contact_id": dana["id"], "stage": "New", "value_cents": 1, "close_date": "2027-01-01"}  # fmt: skip
    refused(empty.client.post("/api/deals", json=body), "contact_id")
    assert empty.get(f"contacts/{dana['id']}")["organization_id"] is None

    saved = empty.edit("deals", deal, organization_id=None, new_organization_name="Harbor Two")
    assert saved.status_code == 200, saved.text
    assert saved.json()["contact_id"] == dana["id"]
    assert empty.get(f"contacts/{dana['id']}")["organization_name"] == "Harbor Two"


def test_saving_a_deal_as_won(empty, org, dana, client):
    deal = empty.deal(dana, stage="Negotiation", close_date="2027-01-14")
    saved = empty.edit("deals", deal, stage="Won", probability=None, close_date=None).json()
    assert (saved["stage"], saved["probability"], saved["close_date"]) == ("Won", 100, "2026-12-25")
    assert saved["prior_close_date"] == "2027-01-14"
    assert empty.get(f"contacts/{dana['id']}")["status"] == "Customer"
    assert empty.get(f"deals/{deal['id']}/delete-impact")["stage_entries"] == 1

    reopened = empty.edit("deals", saved, stage="Negotiation", probability=None, close_date=None).json()
    assert (reopened["probability"], reopened["close_date"]) == (75, "2027-01-14")
    assert empty.get(f"contacts/{dana['id']}")["status"] == "Customer"


def test_a_deal_created_as_won_makes_its_contact_a_customer(empty, dana):
    empty.deal(dana, stage="Won")
    assert empty.get(f"contacts/{dana['id']}")["status"] == "Customer"


def test_editing_a_won_deal_leaves_a_status_changed_by_hand(empty, dana):
    deal = empty.deal(dana, stage="Won")
    contact = empty.get(f"contacts/{dana['id']}")
    empty.edit("contacts", contact, status="Lead")
    empty.edit("deals", deal, name="Renamed")
    assert empty.get(f"contacts/{dana['id']}")["status"] == "Lead"


def test_late_means_open_and_past_its_close_date(empty, dana):
    def late(**values):
        return empty.deal(dana, **values)["is_late"]

    assert late(close_date="2026-12-24")
    assert not late(close_date="2026-12-25")
    assert not late(stage="Won", close_date="2026-12-24")
    assert not late(stage="Lost", close_date="2026-12-24")
