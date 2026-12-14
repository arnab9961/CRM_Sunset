"""Widen import_jobs.status to fit "completed_with_errors".

Revision ID: b7c1d2e3f4a5
Revises: dea34aa94cb9
Create Date: 2026-12-14
"""

import sqlalchemy as sa
from alembic import op

revision = "b7c1d2e3f4a5"
down_revision = "dea34aa94cb9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("import_jobs") as batch:
        batch.alter_column("status", existing_type=sa.String(20), type_=sa.String(40), existing_nullable=False)


def downgrade() -> None:
    with op.batch_alter_table("import_jobs") as batch:
        batch.alter_column("status", existing_type=sa.String(40), type_=sa.String(20), existing_nullable=False)
