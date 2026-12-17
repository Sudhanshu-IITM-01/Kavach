from sqlalchemy import select, text
from sqlalchemy.dialects.postgresql import insert

from app.models import TriggerEvent
from app.models.enums import TriggerSource
from app.models.trigger_event import REAL_EVENT_WHERE
from app.repositories.base import BaseRepository


class TriggerRepository(BaseRepository):
    def record(self, event: TriggerEvent) -> TriggerEvent:
        """Simulated events are always new. Real events are one per district, peril and day whichever provider read
        them (partial unique index uq_trigger_event_day): concurrent or repeated evaluations get the same row."""
        if event.source == TriggerSource.SIMULATED:
            self._session.add(event)
            self._session.flush()
            return event
        self._session.execute(insert(TriggerEvent).values(
            peril=event.peril, district=event.district, source=event.source, reading=event.reading,
            occurred_at=event.occurred_at, event_date=event.event_date).on_conflict_do_nothing(
            index_elements=["district", "peril", "event_date"], index_where=text(REAL_EVENT_WHERE)))
        return self._session.scalars(select(TriggerEvent).where(
            TriggerEvent.source != TriggerSource.SIMULATED, TriggerEvent.district == event.district,
            TriggerEvent.peril == event.peril, TriggerEvent.event_date == event.event_date)).one()
