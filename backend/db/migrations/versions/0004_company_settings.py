"""The company's details for its documents"""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "company_settings",
        sa.Column("id", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("address", sa.String(500)),
        sa.Column("email", sa.Text()),
        sa.Column("phone", sa.String(200)),
        sa.Column("tax_label", sa.String(50)),
        sa.Column("tax_rate_thousandths", sa.Integer()),
        sa.Column("payment_terms_days", sa.Integer()),
        sa.Column("quote_prefix", sa.String(10)),
        sa.Column("invoice_prefix", sa.String(10)),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("updated_by", sa.Text(), nullable=False),
        sa.CheckConstraint("id = 1", name=op.f("ck_company_settings_one_row")),
        sa.CheckConstraint("tax_rate_thousandths BETWEEN 0 AND 100000", name=op.f("ck_company_settings_tax_rate")),
        sa.CheckConstraint("payment_terms_days BETWEEN 0 AND 365", name=op.f("ck_company_settings_payment_terms")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_company_settings")),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("company_settings")
