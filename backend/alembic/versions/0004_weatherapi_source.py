"""Weather readings come from WeatherAPI.com: a new trigger source, and the one-real-event-per-day index covers every
real source (not only open_meteo), so a day's event is shared whichever provider read it.

Revision ID: 0004
Revises: 0003
"""
import sqlalchemy as sa

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TYPE trigger_source ADD VALUE IF NOT EXISTS 'weatherapi'")
    op.drop_index("uq_trigger_event_day", table_name="trigger_events")
    op.create_index("uq_trigger_event_day", "trigger_events", ["district", "peril", "event_date"], unique=True,
                    postgresql_where=sa.text("source <> 'simulated'"))


def downgrade() -> None:
    # Postgres cannot drop an enum value; the index goes back to covering open_meteo only.
    op.drop_index("uq_trigger_event_day", table_name="trigger_events")
    op.create_index("uq_trigger_event_day", "trigger_events", ["district", "peril", "event_date"], unique=True,
                    postgresql_where=sa.text("source = 'open_meteo'"))
