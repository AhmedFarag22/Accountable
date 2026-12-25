"""The first five tables"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

STAGES = "('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')"


def upgrade() -> None:
    op.create_table(
        "app_meta",
        sa.Column("key", sa.String(50), nullable=False),
        sa.Column("value", sa.Text(), nullable=False),
        sa.PrimaryKeyConstraint("key", name=op.f("pk_app_meta")),
    )
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("website", sa.Text()),
        sa.Column("industry", sa.String(200)),
        sa.Column("notes", sa.Text()),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_organizations")),
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("email", sa.Text()),
        sa.Column("phone", sa.String(200)),
        sa.Column("job_title", sa.String(200)),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("organization_id", sa.Integer()),
        sa.CheckConstraint("status IN ('Lead', 'Qualified', 'Customer')", name=op.f("ck_contacts_status")),
        sa.ForeignKeyConstraint(
            ["organization_id"], ["organizations.id"], name=op.f("fk_contacts_organization_id"), ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_contacts")),
    )
    op.create_index(op.f("ix_contacts_organization_id"), "contacts", ["organization_id"])
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("organization_id", sa.Integer()),
        sa.Column("contact_id", sa.Integer()),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("value_cents", sa.Integer(), nullable=False),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("close_date", sa.Date(), nullable=False),
        sa.Column("prior_close_date", sa.Date()),
        sa.Column("lost_from_stage", sa.String(20)),
        sa.CheckConstraint(f"stage IN {STAGES}", name=op.f("ck_deals_stage")),
        sa.CheckConstraint("value_cents >= 0", name=op.f("ck_deals_value")),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name=op.f("ck_deals_probability")),
        sa.CheckConstraint(
            f"lost_from_stage IS NULL OR lost_from_stage IN {STAGES}", name=op.f("ck_deals_lost_from_stage")
        ),
        sa.ForeignKeyConstraint(
            ["organization_id"], ["organizations.id"], name=op.f("fk_deals_organization_id"), ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["contact_id"], ["contacts.id"], name=op.f("fk_deals_contact_id"), ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_deals")),
    )
    op.create_index(op.f("ix_deals_contact_id"), "deals", ["contact_id"])
    op.create_index(op.f("ix_deals_organization_id"), "deals", ["organization_id"])
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("contact_id", sa.Integer()),
        sa.Column("deal_id", sa.Integer()),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(), nullable=False),
        sa.Column("follow_up_date", sa.Date()),
        sa.Column("done", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("from_stage", sa.String(20)),
        sa.Column("to_stage", sa.String(20)),
        sa.CheckConstraint("type IN ('note', 'call', 'email', 'stage_change')", name=op.f("ck_activities_type")),
        sa.CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name=op.f("ck_activities_one_parent")),
        sa.CheckConstraint(f"from_stage IS NULL OR from_stage IN {STAGES}", name=op.f("ck_activities_from_stage")),
        sa.CheckConstraint(f"to_stage IS NULL OR to_stage IN {STAGES}", name=op.f("ck_activities_to_stage")),
        sa.ForeignKeyConstraint(
            ["contact_id"], ["contacts.id"], name=op.f("fk_activities_contact_id"), ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["deal_id"], ["deals.id"], name=op.f("fk_activities_deal_id"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_activities")),
    )
    op.create_index(op.f("ix_activities_contact_id"), "activities", ["contact_id"])
    op.create_index(op.f("ix_activities_deal_id"), "activities", ["deal_id"])
    op.create_index(op.f("ix_activities_occurred_at"), "activities", ["occurred_at"])


def downgrade() -> None:
    for table in ("activities", "deals", "contacts", "organizations", "app_meta"):
        op.drop_table(table)
