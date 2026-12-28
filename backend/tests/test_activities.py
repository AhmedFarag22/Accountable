import pytest


@pytest.fixture
def dana(empty):
    return empty.contact(empty.organization())


def log(records, text="Hello", kind="note", **values):
    return records.add("activities", type=kind, description=text, **values)


def test_an_activity_is_dated_now_unless_it_says_otherwise(empty, dana):
    assert log(empty, contact_id=dana["id"])["occurred_at"] == "2026-12-25T10:00:00"
    assert log(empty, contact_id=dana["id"], occurred_at="2026-12-01T09:30")["occurred_at"] == "2026-12-01T09:30:00"


@pytest.mark.parametrize(
    ("values", "field"),
    [
        ({"description": "  "}, "description"),
        ({"description": "x" * 10_001}, "description"),
        ({"type": "stage_change"}, "type"),
        ({"occurred_at": "2026-12-25T10:01"}, "occurred_at"),
        ({"occurred_at": "2026-12-26T00:00"}, "occurred_at"),
        ({"follow_up_date": "soon"}, "follow_up_date"),
        ({"follow_up_date": "0027-01-05"}, "follow_up_date"),
        ({"occurred_at": "0026-12-01T09:00"}, "occurred_at"),
    ],
)
def test_refused_activities(empty, dana, values, field):
    body = {"type": "note", "description": "Hi", "contact_id": dana["id"]}
    response = empty.client.post("/api/activities", json=body | values)
    assert response.status_code == 422
    assert field in response.json()["fields"]
    saved = log(empty, contact_id=dana["id"])
    assert empty.client.patch(f"/api/activities/{saved['id']}", json=values).status_code == 422


def test_the_longest_description_is_kept(empty, dana):
    assert len(log(empty, "x" * 10_000, contact_id=dana["id"])["description"]) == 10_000


def test_an_activity_belongs_to_one_contact_or_one_deal(empty, dana):
    deal = empty.deal(dana)
    post = lambda **links: empty.client.post("/api/activities", json={"type": "note", "description": "Hi"} | links)
    assert post().status_code == 422
    assert post(contact_id=dana["id"], deal_id=deal["id"]).status_code == 422
    assert post(contact_id=99).status_code == 404
    assert post(deal_id=99).status_code == 404


def test_editing_changes_only_what_is_sent(empty, dana):
    saved = log(empty, "First", "call", contact_id=dana["id"], follow_up_date="2026-12-30")
    path = f"/api/activities/{saved['id']}"
    done = empty.client.patch(path, json={"done": True}).json()
    assert done == saved | {"done": True, "updated_by_name": "Alex Rivera"}
    changed = empty.client.patch(path, json={"description": "Second", "type": "email"}).json()
    assert (changed["description"], changed["type"], changed["done"]) == ("Second", "email", True)
    # Taking the follow-up away also takes away that it was done.
    assert empty.client.patch(path, json={"follow_up_date": None}).json()["done"] is False
    assert empty.client.delete(path).status_code == 204
    assert empty.client.patch(path, json={"done": True}).status_code == 404


def test_an_edit_cannot_blank_the_time(empty, dana):
    saved = log(empty, contact_id=dana["id"], occurred_at="2026-11-01T09:30")
    response = empty.client.patch(f"/api/activities/{saved['id']}", json={"occurred_at": None})
    assert response.json()["fields"] == {"occurred_at": "This is required."}
    assert empty.get(f"contacts/{dana['id']}/timeline") == [saved]


def test_a_done_follow_up_given_a_new_date_is_to_do_again(empty, dana):
    saved = log(empty, contact_id=dana["id"], follow_up_date="2026-12-20")
    patch = lambda **changes: empty.client.patch(f"/api/activities/{saved['id']}", json=changes).json()
    patch(done=True)
    assert patch(follow_up_date="2026-12-20", description="Same date")["done"] is True
    assert empty.get("dashboard")["follow_ups"] == []
    assert patch(follow_up_date="2027-01-05")["done"] is False
    assert [item["id"] for item in empty.get("dashboard")["follow_ups"]] == [saved["id"]]


def test_stage_entries_cannot_be_changed(empty, dana):
    deal = empty.deal(dana)
    empty.edit("deals", deal, stage="Proposal", probability=None)
    [entry] = empty.get(f"deals/{deal['id']}/timeline")
    assert (entry["type"], entry["description"]) == ("stage_change", "Moved from New to Proposal")
    path = f"/api/activities/{entry['id']}"
    for response in (empty.client.patch(path, json={"description": "Edited"}), empty.client.delete(path)):
        assert response.status_code == 422
        assert "record of what happened" in response.json()["message"]
    assert empty.get(f"deals/{deal['id']}/timeline") == [entry]


def test_a_contacts_timeline_includes_their_deals(empty, dana):
    omar = empty.contact({"id": dana["organization_id"]}, "Omar")
    hers, his = empty.deal(dana, "Hers"), empty.deal(omar, "His")
    log(empty, "On her", contact_id=dana["id"])
    log(empty, "On her deal", deal_id=hers["id"])
    log(empty, "On his deal", deal_id=his["id"])
    found = empty.get(f"contacts/{dana['id']}/timeline")
    assert [(item["description"], item["deal_name"]) for item in found] == [("On her deal", "Hers"), ("On her", None)]
    assert [item["description"] for item in empty.get(f"deals/{his['id']}/timeline")] == ["On his deal"]
    assert empty.client.get("/api/contacts/99/timeline").status_code == 404
    assert empty.client.get("/api/deals/99/timeline").status_code == 404


def test_newest_first_even_when_times_match(empty, dana):
    for text, moment in [("A", None), ("B", None), ("Old", "2026-01-01T09:00"), ("C", None)]:
        log(empty, text, contact_id=dana["id"], occurred_at=moment)
    assert [item["description"] for item in empty.get(f"contacts/{dana['id']}/timeline")] == ["C", "B", "A", "Old"]
