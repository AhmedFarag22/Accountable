"""Every table. A change here needs a new file in migrations/versions."""

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    false,
)

metadata = MetaData(
    naming_convention={
        "ix": "ix_%(table_name)s_%(column_0_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s",
        "pk": "pk_%(table_name)s",
    }
)

STAGE_LIST = "('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')"


def _people() -> tuple[Column, Column]:
    """The emails of who added a record and who last changed it (R51)."""
    return Column("created_by", Text, nullable=False), Column("updated_by", Text)


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("created_at", DateTime, nullable=False),
    *_people(),
    Column("name", String(200), nullable=False),
    Column("website", Text),
    Column("industry", String(200)),
    Column("notes", Text),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("created_at", DateTime, nullable=False),
    *_people(),
    Column("name", String(200), nullable=False),
    Column("email", Text),
    Column("phone", String(200)),
    Column("job_title", String(200)),
    Column("status", String(20), nullable=False),
    Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    CheckConstraint("status IN ('Lead', 'Qualified', 'Customer')", name="status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("created_at", DateTime, nullable=False),
    *_people(),
    Column("name", String(200), nullable=False),
    Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    Column("contact_id", ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    Column("stage", String(20), nullable=False),
    Column("position", Integer, nullable=False),
    # Postgres's ordinary integer stops at about $21 million.
    Column("value_cents", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("prior_close_date", Date),
    Column("lost_from_stage", String(20)),
    CheckConstraint(f"stage IN {STAGE_LIST}", name="stage"),
    CheckConstraint("value_cents >= 0", name="value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="probability"),
    CheckConstraint(f"lost_from_stage IS NULL OR lost_from_stage IN {STAGE_LIST}", name="lost_from_stage"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("created_at", DateTime, nullable=False),
    *_people(),
    Column("type", String(20), nullable=False),
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False, index=True),
    Column("follow_up_date", Date),
    Column("done", Boolean(create_constraint=False), nullable=False, server_default=false()),
    Column("from_stage", String(20)),
    Column("to_stage", String(20)),
    CheckConstraint("type IN ('note', 'call', 'email', 'stage_change')", name="type"),
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="one_parent"),
    CheckConstraint(f"from_stage IS NULL OR from_stage IN {STAGE_LIST}", name="from_stage"),
    CheckConstraint(f"to_stage IS NULL OR to_stage IN {STAGE_LIST}", name="to_stage"),
)

products = Table(
    "products",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("created_at", DateTime, nullable=False),
    *_people(),
    Column("name", String(200), nullable=False),
    Column("description", Text),
    Column("unit_price_cents", BigInteger, nullable=False),
    Column("archived", Boolean(create_constraint=False), nullable=False, server_default=false()),
    CheckConstraint("unit_price_cents >= 0", name="unit_price"),
)

app_meta = Table(
    "app_meta",
    metadata,
    Column("key", String(50), primary_key=True),
    Column("value", Text, nullable=False),
)

company_settings = Table(
    "company_settings",
    metadata,
    # Only 1 is allowed, so there can't be a second row (R59).
    Column("id", Integer, primary_key=True, autoincrement=False, default=1),
    Column("name", String(200), nullable=False),
    Column("address", String(500)),
    Column("email", Text),
    Column("phone", String(200)),
    Column("tax_label", String(50)),
    # In thousandths of a percent, so 8.875% is 8875 and nothing is rounded.
    Column("tax_rate_thousandths", Integer),
    Column("payment_terms_days", Integer),
    Column("quote_prefix", String(10)),
    Column("invoice_prefix", String(10)),
    Column("updated_at", DateTime, nullable=False),
    Column("updated_by", Text, nullable=False),
    CheckConstraint("id = 1", name="one_row"),
    CheckConstraint("tax_rate_thousandths BETWEEN 0 AND 100000", name="tax_rate"),
    CheckConstraint("payment_terms_days BETWEEN 0 AND 365", name="payment_terms"),
)

RECORD_TABLES = (organizations, contacts, deals, activities, products)
