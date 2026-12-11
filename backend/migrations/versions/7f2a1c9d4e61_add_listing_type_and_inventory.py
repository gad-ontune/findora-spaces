"""Add listing type (rent/sale) and inventory details

Revision ID: 7f2a1c9d4e61
Revises: 03a9cbcb0f27
Create Date: 2026-12-11 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "7f2a1c9d4e61"
down_revision: Union[str, Sequence[str], None] = "03a9cbcb0f27"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "properties",
        sa.Column("listing_type", sa.String(length=20), nullable=False, server_default="rent"),
    )
    op.add_column("properties", sa.Column("inventory_details", sa.Text(), nullable=True))
    op.create_index(
        op.f("ix_properties_listing_type"), "properties", ["listing_type"], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_properties_listing_type"), table_name="properties")
    op.drop_column("properties", "inventory_details")
    op.drop_column("properties", "listing_type")
