"""Who added and last changed each record"""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

TABLES = ("organizations", "contacts", "deals", "activities")


def upgrade() -> None:
    for table in TABLES:
        op.add_column(table, sa.Column("created_by", sa.Text()))
        op.add_column(table, sa.Column("updated_by", sa.Text()))
        # Filled in this way because a default would let a later insert forget its person.
        op.execute(sa.update(sa.table(table, sa.column("created_by", sa.Text()))).values(created_by="sample"))
        with op.batch_alter_table(table) as batch:
            batch.alter_column("created_by", existing_type=sa.Text(), nullable=False)


def downgrade() -> None:
    for table in TABLES:
        with op.batch_alter_table(table) as batch:
            batch.drop_column("updated_by")
            batch.drop_column("created_by")
