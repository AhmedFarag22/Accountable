"""Figures checked against examples worked out by hand. Today is 2026-12-25."""

import pytest


@pytest.fixture
def dana(empty):
    return empty.contact(empty.organization())


@pytest.fixture
def add(empty, dana):
    def add(name, stage, dollars, close_date, **values):
        return empty.deal(dana, name, stage, value_cents=round(dollars * 100), close_date=close_date, **values)

    return add


@pytest.fixture
def show(empty):
    return lambda: empty.get("dashboard")


def test_an_empty_crm(show):
    found = show()
    assert found["deal_count"] == 0
    assert found["open"] == {"count": 0, "value_cents": 0, "expected_cents": 0}
    assert [stage["value_cents"] for stage in found["stages"]] == [0] * 4
    assert [stage["value_cents"] for stage in found["funnel"]] == [0] * 5
    assert len(found["months"]) == 12
    assert found["attention"] == found["follow_ups"] == found["recent"] == []


def test_open_deals(add, show):
    add("A", "New", 1000, "2027-02-01")  # 10%: 100
    add("B", "New", 500.50, "2027-02-01", probability=33)  # 165.165
    add("C", "Negotiation", 2000, "2027-02-01")  # 75%: 1,500
    add("D", "Won", 9999, "2026-12-01")
    found = show()
    assert found["open"] == {"count": 3, "value_cents": 350_050, "expected_cents": 176_516.5}
    assert found["stages"] == [
        {"stage": "New", "count": 2, "value_cents": 150_050, "expected_cents": 26_516.5},
        {"stage": "Qualified", "count": 0, "value_cents": 0, "expected_cents": 0},
        {"stage": "Proposal", "count": 0, "value_cents": 0, "expected_cents": 0},
        {"stage": "Negotiation", "count": 1, "value_cents": 200_000, "expected_cents": 150_000},
    ]


def test_won_deals_count_in_the_month_they_closed(add, show):
    add("This month", "Won", 100, "2026-12-25")
    add("Also this month", "Won", 50, "2026-12-01")
    add("November", "Won", 30, "2026-11-30")
    add("First month shown", "Won", 7, "2026-01-01")
    add("Too long ago", "Won", 1000, "2025-12-31")
    add("Lost", "Lost", 500, "2026-12-02")
    months = {month.pop("month"): month for month in show()["months"]}
    assert list(months) == [f"2026-{number:02}" for number in range(1, 13)]
    assert months["2026-12"] == {"won_count": 2, "won_cents": 15_000}
    assert months["2026-11"] == {"won_count": 1, "won_cents": 3_000}
    assert months["2026-10"] == {"won_count": 0, "won_cents": 0}
    assert months["2026-01"] == {"won_count": 1, "won_cents": 700}


def test_the_months_can_span_two_years(empty, add, show, monkeypatch):
    add("Last year", "Won", 10, "2026-12-24")
    monkeypatch.setenv("ACCOUNTABLE_NOW", "2027-01-01T00:00:00")
    months = show()["months"]
    assert [months[0]["month"], months[-1]["month"]] == ["2026-02", "2027-01"]
    assert months[-2] == {"month": "2026-12", "won_count": 1, "won_cents": 1_000}
    assert months[-1]["won_cents"] == 0


def test_the_funnel(empty, add, show):
    add("New", "New", 1, "2027-02-01")
    add("Proposal", "Proposal", 10, "2027-02-01")
    add("Won", "Won", 100, "2026-06-01")
    add("Won a year ago today", "Won", 1000, "2025-12-25")
    add("Won too long ago", "Won", 50_000, "2025-12-24")
    lost = add("Lost from Qualified", "Qualified", 10_000, "2027-02-01")
    empty.edit("deals", lost, stage="Lost", probability=None, close_date=None)
    add("Lost too long ago", "Lost", 90_000, "2025-06-01")
    # New: everything. Qualified: all but New. Proposal: 10 + 100 + 1,000. Then only the won ones.
    assert [(stage["stage"], stage["value_cents"] / 100) for stage in show()["funnel"]] == [
        ("New", 11_111),
        ("Qualified", 11_110),
        ("Proposal", 1_110),
        ("Negotiation", 1_100),
        ("Won", 1_100),
    ]


def test_deals_missing_from_the_funnel_are_still_counted(add, show):
    add("Free", "New", 0, "2027-02-01")
    add("Won too long ago", "Won", 50, "2025-12-24")
    found = show()
    assert found["funnel"][0]["value_cents"] == 0
    assert found["deal_count"] == 2


def test_the_funnel_on_february_29(add, show, monkeypatch):
    add("Won", "Won", 5, "2025-12-25")
    monkeypatch.setenv("ACCOUNTABLE_NOW", "2028-02-29T09:00:00")
    assert show()["funnel"][0]["value_cents"] == 0


def test_deals_needing_attention(add, show):
    for name, close_date in [
        ("In 8 days", "2027-01-02"),
        ("In 7 days", "2027-01-01"),
        ("Today", "2026-12-25"),
        ("1 day late", "2026-12-24"),
        ("Very late", "2026-10-01"),
    ]:
        add(name, "Proposal", 1, close_date)
    add("Closed", "Won", 1, "2026-12-24")
    found = [(deal["name"], deal["is_late"]) for deal in show()["attention"]]
    assert found == [("Very late", True), ("1 day late", True), ("Today", False), ("In 7 days", False)]


def test_follow_ups_stay_until_they_are_done(empty, dana, add, show):
    deal = add("Refit", "New", 1, "2027-02-01")
    log = lambda text, due, **parent: empty.add(  # noqa: E731
        "activities", type="call", description=text, follow_up_date=due, **parent
    )
    log("Later", "2027-03-01", contact_id=dana["id"])
    overdue = log("Overdue", "2026-12-20", contact_id=dana["id"])
    log("Today", "2026-12-25", deal_id=deal["id"])
    log("No follow-up", None, contact_id=dana["id"])
    names = lambda: [item["description"] for item in show()["follow_ups"]]  # noqa: E731
    assert names() == ["Overdue", "Today", "Later"]
    first, second, _ = show()["follow_ups"]
    assert (first["contact_name"], first["organization_name"]) == ("Dana Reyes", "Harbor Foods")
    assert (second["deal_name"], second["organization_name"]) == ("Refit", "Harbor Foods")
    empty.client.patch(f"/api/activities/{overdue['id']}", json={"done": True})
    assert names() == ["Today", "Later"]
    empty.client.patch(f"/api/activities/{overdue['id']}", json={"done": False})
    assert names() == ["Overdue", "Today", "Later"]


def test_recent_activity_is_the_ten_latest(empty, dana, add, show):
    for number in range(12):
        empty.add("activities", type="note", description=str(number), contact_id=dana["id"])
    deal = add("Refit", "New", 1, "2027-02-01")
    empty.edit("deals", deal, stage="Won", probability=None, close_date=None)
    found = show()["recent"]
    assert [item["description"] for item in found] == ["Moved from New to Won", *map(str, range(11, 2, -1))]
    assert (found[0]["type"], found[0]["deal_name"]) == ("stage_change", "Refit")
