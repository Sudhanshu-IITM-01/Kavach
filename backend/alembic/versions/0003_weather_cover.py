"""Weather Cover: policy quote details, term dates and spoken audio; one Open-Meteo event per district/peril/day.

Revision ID: 0003
Revises: 0002
"""
import sqlalchemy as sa

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

_POLICY_COLUMNS = (
    ("district", sa.String(80), False, ""),
    ("weekly_income", sa.Numeric(12, 2), False, "0"),
    ("occupation", sa.String(80), True, None),
    ("quote_text", sa.Text(), False, ""),
    ("tts_audio_path", sa.String(255), True, None),
    ("activated_at", sa.DateTime(timezone=True), True, None),
    ("expires_at", sa.DateTime(timezone=True), True, None),
)


def upgrade() -> None:
    for name, type_, nullable, default in _POLICY_COLUMNS:
        op.add_column("policies", sa.Column(name, type_, nullable=nullable, server_default=default))
        if default is not None:
            op.alter_column("policies", name, server_default=None)
    op.create_index("ix_policies_district", "policies", ["district"])
    op.add_column("trigger_events", sa.Column("event_date", sa.Date(), nullable=False,
                                              server_default=sa.text("CURRENT_DATE")))
    op.alter_column("trigger_events", "event_date", server_default=None)
    op.create_index("uq_trigger_event_day", "trigger_events", ["district", "peril", "event_date"], unique=True,
                    postgresql_where=sa.text("source = 'open_meteo'"))


def downgrade() -> None:
    op.drop_index("uq_trigger_event_day", table_name="trigger_events")
    op.drop_column("trigger_events", "event_date")
    op.drop_index("ix_policies_district", table_name="policies")
    for name, *_ in reversed(_POLICY_COLUMNS):
        op.drop_column("policies", name)
