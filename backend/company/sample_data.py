"""An invented company that could have made the sample deals (R41)."""

from datetime import datetime

from sqlalchemy import Connection, insert

from backend.auth.people import SAMPLE
from backend.db.tables import company_settings

LARKFIELD = {
    "name": "Larkfield Business Systems",
    "address": "48 Larkfield Row, Suite 300\nNew York, NY 10001",
    "email": "accounts@larkfield.example.com",
    "phone": "(212) 555-0142",
    "tax_label": "Sales tax",
    "tax_rate_thousandths": 8_875,
    "payment_terms_days": 30,
    "quote_prefix": "QT-",
    "invoice_prefix": "INV-",
}


def fill(connection: Connection, now: datetime) -> None:
    connection.execute(insert(company_settings).values(LARKFIELD | {"updated_at": now, "updated_by": SAMPLE}))
