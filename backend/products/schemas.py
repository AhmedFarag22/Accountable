"""The shapes of the product requests and responses."""

from datetime import datetime

from backend.schemas import Cents, LongText, Name, Request, WhoAddedIt


class ProductIn(Request):
    """Has no `archived`, so an old form can't undo someone else's archiving (R58)."""

    name: Name
    description: LongText = None
    unit_price_cents: Cents


class Product(WhoAddedIt):
    id: int
    created_at: datetime
    name: str
    description: str | None
    unit_price_cents: int
    archived: bool
