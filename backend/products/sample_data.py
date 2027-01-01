"""An invented price list that fits what the sample deals sell (R41)."""

from datetime import datetime, timedelta

from sqlalchemy import Connection, insert

from backend.auth.people import SAMPLE
from backend.db.tables import products

# Name, price in cents, description, whether it's archived. In the order they were added.
PRODUCTS = [
    ("Printed user guide", 18_75, "Spiral-bound guide for the crew app. The online guide replaced it.", True),
    ("Crew app license", 124_00, "One person for one year. Covers rotas, job sheets and time tracking.", False),
    ("Member app license", 34_95, "One site for one month. Replaced by the crew app.", True),
    ("Warehouse scanner", 320_00, "Handheld barcode scanner with a charging cradle and a two-year warranty.", False),
    ("Cold storage sensor", 92_50, "Wireless temperature sensor. Sends an alert when a cold room gets too warm.", False),
    ("Fleet tracker", 145_00, "Tracking unit for one vehicle, with fitting and the first year of data.", False),
    ("Standard support plan", 4_200_00, "One site for one year. Help by phone and email on working days.", False),
    ("Priority support plan", 8_400_00, "One site for one year. Help at any hour, with a reply within an hour.", False),
    ("Site safety training day", 1_700_00, "One day on site for up to 12 people, with certificates.", False),
    ("Staff training day", 1_450_00, "One day for up to 15 people, at your office or online.", False),
    ("Solar site survey", 2_250_00, "Roof and wiring survey for one building, with a written report.", False),
    ("Onboarding call", 0, "A 45-minute call to get a new customer started. Free with any order.", False),
]  # fmt: skip


def build(now: datetime) -> list[dict]:
    return [
        {
            "created_at": now - timedelta(days=30 * (len(PRODUCTS) - number)),
            "created_by": SAMPLE,
            "name": name,
            "unit_price_cents": cents,
            "description": description,
            "archived": archived,
        }
        for number, (name, cents, description, archived) in enumerate(PRODUCTS)
    ]


def fill(connection: Connection, now: datetime) -> None:
    connection.execute(insert(products), build(now))
