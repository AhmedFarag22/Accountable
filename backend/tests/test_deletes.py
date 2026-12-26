import pytest


@pytest.fixture
def linked(empty):
    org = empty.organization()
    dana, omar = empty.contact(org), empty.contact(org, "Omar")
    deals = [empty.deal(dana, "One"), empty.deal(dana, "Two"), empty.deal(omar, "Three")]
    return empty, org, dana, omar, deals


def remove(records, path):
    impact = records.get(f"{path}/delete-impact")
    assert records.client.delete(f"/api/{path}").status_code == 204
    assert records.client.get(f"/api/{path}").status_code == 404
    return impact


def test_deleting_an_organization_keeps_its_contacts_and_deals(linked):
    records, org, *_ = linked
    assert remove(records, f"organizations/{org['id']}") == {"contacts": 2, "deals": 3}
    assert [row["organization_id"] for row in records.get("contacts")] == [None] * 2
    assert [row["organization_name"] for row in records.get("deals")] == [None] * 3


def test_deleting_a_contact_keeps_their_deals(linked):
    records, _, dana, _, _ = linked
    assert remove(records, f"contacts/{dana['id']}") == {"activities": 0, "follow_ups": 0, "deals": 2}
    assert sorted(row["contact_name"] or "" for row in records.get("deals")) == ["", "", "Omar"]


def test_deleting_a_deal_removes_its_stage_entries(linked):
    records, _, dana, _, deals = linked
    records.edit("deals", deals[0], stage="Qualified", probability=None)
    records.edit("deals", deals[0], stage="Proposal", probability=None)
    assert remove(records, f"deals/{deals[0]['id']}") == {"activities": 0, "follow_ups": 0, "stage_entries": 2}
    assert len(records.get("deals")) == 2
    assert records.get(f"contacts/{dana['id']}/delete-impact")["deals"] == 1


def test_deleting_something_already_gone_says_so(empty):
    for kind in ("organizations", "contacts", "deals"):
        assert empty.client.delete(f"/api/{kind}/5").status_code == 404
        assert empty.client.get(f"/api/{kind}/5/delete-impact").status_code == 404


def test_deleting_a_contact_removes_only_their_own_activities(linked):
    records, _, dana, _, deals = linked
    log = lambda **values: records.add("activities", type="call", description="Hi", **values)
    log(contact_id=dana["id"])
    waiting = log(contact_id=dana["id"], follow_up_date="2026-12-30")
    done = log(contact_id=dana["id"], follow_up_date="2026-12-20")
    records.client.patch(f"/api/activities/{done['id']}", json={"done": True})
    log(deal_id=deals[0]["id"])
    assert remove(records, f"contacts/{dana['id']}") == {"activities": 3, "follow_ups": 1, "deals": 2}
    assert records.client.patch(f"/api/activities/{waiting['id']}", json={"done": True}).status_code == 404
    assert len(records.get(f"deals/{deals[0]['id']}/timeline")) == 1


def test_deleting_a_deal_removes_its_activities(linked):
    records, _, dana, _, deals = linked
    records.add(
        "activities", type="note", description="On the deal", deal_id=deals[0]["id"], follow_up_date="2026-12-30"
    )
    records.add("activities", type="note", description="On Dana", contact_id=dana["id"])
    records.edit("deals", deals[0], stage="Won", probability=None, close_date=None)
    assert remove(records, f"deals/{deals[0]['id']}") == {"activities": 1, "follow_ups": 1, "stage_entries": 1}
    assert [item["description"] for item in records.get(f"contacts/{dana['id']}/timeline")] == ["On Dana"]
