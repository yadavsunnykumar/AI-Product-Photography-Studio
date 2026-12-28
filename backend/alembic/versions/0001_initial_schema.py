"""initial schema

Revision ID: 0001
Revises:
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def _id() -> sa.Column:
    return sa.Column("id", sa.Uuid(), nullable=False)


def _timestamp(name: str) -> sa.Column:
    return sa.Column(name, sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)


def _fk(table: str, column: str, target: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint(
        [column], [f"{target}.id"], name=f"fk_{table}_{column}_{target}", ondelete="CASCADE"
    )


def upgrade() -> None:
    op.create_table(
        "users",
        _id(),
        sa.Column("full_name", sa.String(120), nullable=False),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        _timestamp("created_at"),
        _timestamp("updated_at"),
        sa.PrimaryKeyConstraint("id", name="pk_users"),
        sa.UniqueConstraint("email", name="uq_users_email"),
    )
    op.create_table(
        "projects",
        _id(),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("category", sa.String(32), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        _timestamp("created_at"),
        _timestamp("updated_at"),
        sa.PrimaryKeyConstraint("id", name="pk_projects"),
        _fk("projects", "user_id", "users"),
        sa.CheckConstraint(
            "category IN ('clothing', 'jewellery', 'accessories')", name="ck_projects_category"
        ),
    )
    op.create_index("ix_projects_user_id_created_at", "projects", ["user_id", "created_at"])
    op.create_table(
        "uploaded_images",
        _id(),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("original_filename", sa.String(255), nullable=False),
        sa.Column("storage_url", sa.Text(), nullable=False),
        sa.Column("file_type", sa.String(64), nullable=False),
        sa.Column("file_size", sa.BigInteger(), nullable=False),
        sa.Column("image_width", sa.Integer(), nullable=False),
        sa.Column("image_height", sa.Integer(), nullable=False),
        _timestamp("created_at"),
        sa.PrimaryKeyConstraint("id", name="pk_uploaded_images"),
        _fk("uploaded_images", "project_id", "projects"),
    )
    op.create_index("ix_uploaded_images_project_id", "uploaded_images", ["project_id"])
    op.create_table(
        "generated_images",
        _id(),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("uploaded_image_id", sa.Uuid(), nullable=False),
        sa.Column("provider", sa.String(64), nullable=False),
        sa.Column("generation_style", sa.String(64), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("storage_url", sa.Text(), nullable=True),
        sa.Column("status", sa.String(16), server_default="pending", nullable=False),
        sa.Column("error_message", sa.Text(), nullable=True),
        _timestamp("created_at"),
        _timestamp("updated_at"),
        sa.PrimaryKeyConstraint("id", name="pk_generated_images"),
        _fk("generated_images", "project_id", "projects"),
        _fk("generated_images", "uploaded_image_id", "uploaded_images"),
        sa.CheckConstraint(
            "status IN ('pending', 'processing', 'completed', 'failed')",
            name="ck_generated_images_status",
        ),
    )
    op.create_index(
        "ix_generated_images_project_id_created_at",
        "generated_images",
        ["project_id", "created_at"],
    )
    op.create_index(
        "ix_generated_images_uploaded_image_id", "generated_images", ["uploaded_image_id"]
    )


def downgrade() -> None:
    op.drop_table("generated_images")
    op.drop_table("uploaded_images")
    op.drop_table("projects")
    op.drop_table("users")
