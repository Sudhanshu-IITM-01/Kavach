"""call_analyses: audio_path nullable (recording deleted after AUDIO_RETENTION_DAYS); explanation text.

Revision ID: 0002
Revises: 0001
"""
import sqlalchemy as sa

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("call_analyses", "audio_path", existing_type=sa.String(255), nullable=True)
    op.add_column("call_analyses", sa.Column("explanation", sa.Text(), nullable=False, server_default=""))
    op.alter_column("call_analyses", "explanation", server_default=None)


def downgrade() -> None:
    op.drop_column("call_analyses", "explanation")
    op.execute("UPDATE call_analyses SET audio_path = '' WHERE audio_path IS NULL")
    op.alter_column("call_analyses", "audio_path", existing_type=sa.String(255), nullable=False)
