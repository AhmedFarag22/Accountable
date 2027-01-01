"""Tops the sample data up to 500 of each record and 5,000 activities, for speed.spec.ts."""

from datetime import timedelta

from sqlalchemy import insert

from backend import clock, config
from backend.auth.people import SAMPLE
from backend.crm import sample_data
from backend.crm.stages import STAGES, USUAL_PROBABILITY, is_open
from backend.db.database import Database
from backend.db.tables import activities, contacts, deals, organizations, products
from backend.products import sample_data as sample_products
from backend.startup import replace_records

RECORDS = 500
ACTIVITIES = 5_000


def top_up(table, rows, total, make):
    first = len(rows) + 1
    extra = [{"created_by": SAMPLE, **make(number)} for number in range(first, total + 1)]
    # Every row needs the same columns for one insert.
    names = {name for row in extra for name in row}
    return insert(table), [{name: row.get(name) for name in names} for row in extra]


now = clock.now()
today = now.date()
sample = sample_data.build(now) | {"products": sample_products.build(now)}


def organization(number: int) -> dict:
    return {
        "created_at": now,
        "name": f"Large organization {number}",
        "industry": "Retail",
        "website": f"large{number}.example.com",
    }


def contact(number: int) -> dict:
    return {
        "created_at": now,
        "name": f"Large contact {number}",
        "organization_id": number,
        "status": "Lead",
        "email": f"large{number}@example.com",
    }


def deal(number: int) -> dict:
    stage = STAGES[number % 6]
    close = today + timedelta(days=number % 120 - 5) if is_open(stage) else today - timedelta(days=number % 360)
    return {
        "created_at": now,
        "name": f"Large deal {number}",
        "organization_id": number % RECORDS + 1,
        "contact_id": number % RECORDS + 1,
        "stage": stage,
        "position": 1_000 + number,
        "value_cents": number * 10_050,
        "probability": USUAL_PROBABILITY[stage],
        "close_date": close,
        "lost_from_stage": "Proposal" if stage == "Lost" else None,
    }


def product(number: int) -> dict:
    return {
        "created_at": now,
        "name": f"Large product {number}",
        "description": f"Sold in boxes of {number}.",
        "unit_price_cents": number * 1_050,
    }


def activity(number: int) -> dict:
    on_deal = number % 2 == 0
    return {
        "created_at": now,
        "type": ("note", "call", "email")[number % 3],
        "description": f"Large activity {number}",
        "occurred_at": now - timedelta(hours=number),
        "done": False,
        "deal_id": number // 2 % RECORDS + 1 if on_deal else None,
        "contact_id": None if on_deal else number // 2 % RECORDS + 1,
        "follow_up_date": today + timedelta(days=number % 60 - 10) if number % 25 == 0 else None,
    }


if not config.is_practice():
    raise SystemExit("This replaces every record, so it runs only on the practice database.")
database = Database(config.database_url())
replace_records(database, with_sample_data=True)
with database.write() as connection:
    for statement in (
        top_up(organizations, sample["organizations"], RECORDS, organization),
        top_up(contacts, sample["contacts"], RECORDS, contact),
        top_up(deals, sample["deals"], RECORDS, deal),
        top_up(activities, sample["activities"], ACTIVITIES, activity),
        top_up(products, sample["products"], RECORDS, product),
    ):
        connection.execute(*statement)
database.close()
