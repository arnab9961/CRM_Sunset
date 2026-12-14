"""Employee experience fields and yearly sales targets.

Revision ID: c8d2e3f4a5b6
Revises: b7c1d2e3f4a5
Create Date: 2026-12-14
"""

import sqlalchemy as sa
from alembic import op

revision = "c8d2e3f4a5b6"
down_revision = "b7c1d2e3f4a5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("employees") as batch:
        batch.add_column(sa.Column("total_experience_years", sa.Numeric(4, 1), nullable=True))
        batch.add_column(sa.Column("real_estate_experience_years", sa.Numeric(4, 1), nullable=True))

    op.create_table(
        "employee_sales_targets",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("employee_id", sa.String(36), sa.ForeignKey("employees.id", ondelete="CASCADE"), nullable=False),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column("target_amount", sa.Numeric(16, 2), nullable=False, server_default="0"),
        sa.Column("collection_amount", sa.Numeric(16, 2), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("created_by", sa.String(36), nullable=True),
        sa.Column("updated_by", sa.String(36), nullable=True),
        sa.UniqueConstraint("employee_id", "year", name="uq_employee_sales_target_year"),
    )
    op.create_index("ix_employee_sales_targets_employee_id", "employee_sales_targets", ["employee_id"])


def downgrade() -> None:
    op.drop_index("ix_employee_sales_targets_employee_id", table_name="employee_sales_targets")
    op.drop_table("employee_sales_targets")
    with op.batch_alter_table("employees") as batch:
        batch.drop_column("real_estate_experience_years")
        batch.drop_column("total_experience_years")
