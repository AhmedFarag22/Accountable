"""64-bit money, and row-level security on Postgres"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

TABLES = ("organizations", "contacts", "deals", "activities", "app_meta", "alembic_version")


def _set_row_level_security(state: str) -> None:
    """With it on, Supabase's own API can't be used to read or change the tables."""
    if op.get_context().dialect.name == "postgresql":
        for table in TABLES:
            op.execute(f"ALTER TABLE {table} {state} ROW LEVEL SECURITY")


def upgrade() -> None:
    with op.batch_alter_table("deals") as deals:
        deals.alter_column("value_cents", existing_type=sa.Integer(), type_=sa.BigInteger(), existing_nullable=False)
    _set_row_level_security("ENABLE")


def downgrade() -> None:
    _set_row_level_security("DISABLE")
    with op.batch_alter_table("deals") as deals:
        deals.alter_column("value_cents", existing_type=sa.BigInteger(), type_=sa.Integer(), existing_nullable=False)
