"""generation settings and output metadata

Revision ID: 0002
Revises: 0001
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

COLUMNS = ("model", "settings", "image_width", "image_height", "file_type", "file_size")


def upgrade() -> None:
    op.add_column("generated_images", sa.Column("model", sa.String(64), nullable=True))
    op.add_column(
        "generated_images",
        sa.Column("settings", postgresql.JSONB(), server_default="{}", nullable=False),
    )
    op.add_column("generated_images", sa.Column("image_width", sa.Integer(), nullable=True))
    op.add_column("generated_images", sa.Column("image_height", sa.Integer(), nullable=True))
    op.add_column("generated_images", sa.Column("file_type", sa.String(64), nullable=True))
    op.add_column("generated_images", sa.Column("file_size", sa.BigInteger(), nullable=True))


def downgrade() -> None:
    for column in reversed(COLUMNS):
        op.drop_column("generated_images", column)
