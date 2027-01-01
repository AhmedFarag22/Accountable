from collections import Counter
from datetime import date, datetime, timedelta

import pytest

from backend.crm.sample_data import build
from backend.crm.stages import OPEN_STAGES, STAGES, USUAL_PROBABILITY
from backend.products.sample_data import build as build_products

DAYS = ["2026-12-25", "2027-01-01", "2028-02-29", "2026-12-31", "2026-03-31"]


@pytest.fixture(params=[f"{day}T{time}" for day in DAYS for time in ("00:05:00", "10:00:00", "23:59:00")])
def now(request):
    return datetime.fromisoformat(request.param)


def month(day: date) -> tuple[int, int]:
    return day.year, day.month


def test_amounts_and_variety(now):
    data, today = build(now), now.date()
    assert [len(data[key]) for key in ("organizations", "contacts", "deals", "activities")] == [25, 60, 70, 200]
    assert len({row["industry"] for row in data["organizations"]}) >= 6
    assert {row["status"] for row in data["contacts"]} == {"Lead", "Qualified", "Customer"}
    assert {row["stage"] for row in data["deals"]} == set(STAGES)

    last_12 = set()
    year, number = month(today)
    for _ in range(12):
        last_12.add((year, number))
        year, number = (year, number - 1) if number > 1 else (year - 1, 12)
    for stage in ("Won", "Lost"):
        assert {month(row["close_date"]) for row in data["deals"] if row["stage"] == stage} == last_12

    late = [row for row in data["deals"] if row["stage"] in OPEN_STAGES and row["close_date"] < today]
    assert len(late) in (4, 5)
    due = [row["follow_up_date"] for row in data["activities"] if row["follow_up_date"] and not row["done"]]
    assert any(day < today for day in due) and today in due and any(day > today for day in due)


def test_names_and_addresses_are_invented(now):
    data = build(now)
    names = [row["name"] for row in data["organizations"]] + [row["name"] for row in data["contacts"]]
    assert len(set(names)) == len(names)
    assert all(row["email"].endswith("@example.com") for row in data["contacts"])
    assert all(row["website"].endswith(".example.com") for row in data["organizations"])
    phones = {row["phone"] for row in data["contacts"]}
    assert len(phones) == 60 and all(phone[-8:-2] == "555-01" for phone in phones)


def test_no_broken_rules(now):
    data, today = build(now), now.date()
    contacts = {row["id"]: row for row in data["contacts"]}
    deals = {row["id"]: row for row in data["deals"]}

    for deal in data["deals"]:
        contact = contacts[deal["contact_id"]]
        assert contact["organization_id"] == deal["organization_id"]
        assert deal["created_at"] <= now
        if deal["stage"] in OPEN_STAGES:
            assert deal["prior_close_date"] is None and deal["lost_from_stage"] is None
        else:
            assert deal["close_date"] <= today
            assert deal["probability"] == USUAL_PROBABILITY[deal["stage"]]
        assert (deal["lost_from_stage"] is not None) == (deal["stage"] == "Lost")
        if deal["stage"] == "Won":
            assert contact["status"] == "Customer"

    for stage in STAGES:
        positions = [deal["position"] for deal in data["deals"] if deal["stage"] == stage]
        assert sorted(positions) == list(range(len(positions)))

    last_stage = {}
    for activity in data["activities"]:
        assert (activity["contact_id"] is None) != (activity["deal_id"] is None)
        parent = contacts.get(activity["contact_id"]) or deals[activity["deal_id"]]
        assert parent["created_at"] <= activity["occurred_at"] <= now
        if activity["follow_up_date"]:
            assert activity["follow_up_date"] >= activity["occurred_at"].date()
        if activity["type"] == "stage_change":
            assert activity["description"] == f"Moved from {activity['from_stage']} to {activity['to_stage']}"
            assert last_stage.get(activity["deal_id"], activity["from_stage"]) == activity["from_stage"]
            last_stage[activity["deal_id"]] = activity["to_stage"]
    for deal_id, stage in last_stage.items():
        assert deals[deal_id]["stage"] == stage


def test_the_price_list(now):
    products = build_products(now)
    assert len(products) == len({row["name"].casefold() for row in products}) == 12
    assert sum(row["archived"] for row in products) == 2
    prices = [row["unit_price_cents"] for row in products]
    assert prices.count(0) == 1
    assert any(price % 100 for price in prices)
    assert all(row["created_at"] <= now and row["created_by"] == "sample" for row in products)


@pytest.mark.parametrize(
    ("product", "count", "deal"),
    [
        ("Crew app license", 200, "Crew app licenses"),
        ("Warehouse scanner", 120, "Warehouse scanners"),
        ("Cold storage sensor", 200, "Cold storage monitoring"),
        ("Fleet tracker", 200, "Fleet tracking"),
        ("Standard support plan", 4, "Annual support plan"),
        ("Site safety training day", 7, "Site safety training"),
    ],
)
def test_prices_multiply_up_to_the_sample_deals(product, count, deal):
    now = datetime(2026, 12, 25, 10)
    prices = {row["name"]: row["unit_price_cents"] for row in build_products(now)}
    values = {row["name"]: row["value_cents"] for row in build(now)["deals"]}
    assert prices[product] * count == values[deal]


def test_wins_agree_with_the_dates_of_their_timeline_entries():
    data = build(datetime(2026, 12, 25, 10))
    won_on = {a["deal_id"]: a["occurred_at"].date() for a in data["activities"] if a["to_stage"] == "Won"}
    won = [deal for deal in data["deals"] if deal["stage"] == "Won"]
    assert len(won) == len(won_on) == 34
    assert all(won_on[deal["id"]] == deal["close_date"] for deal in won)
    assert all(deal["prior_close_date"] == deal["close_date"] + timedelta(days=9) for deal in won)
    assert Counter(deal["close_date"].month for deal in won)[12] == 2
