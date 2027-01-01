"""Products, the price list"""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "products",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("created_by", sa.Text(), nullable=False),
        sa.Column("updated_by", sa.Text()),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("unit_price_cents", sa.BigInteger(), nullable=False),
        sa.Column("archived", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.CheckConstraint("unit_price_cents >= 0", name=op.f("ck_products_unit_price")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_products")),
    )
    # With it on, Supabase's own API can't be used to read or change the table.
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE products ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("products")
