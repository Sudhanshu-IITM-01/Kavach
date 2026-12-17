"""Weather triggers: a simulated event (demo, behind TRIGGER_SIMULATION_ENABLED) or today's WeatherAPI.com reading for
each district and peril with active cover. An event that meets the threshold pays the matching policies."""
from dataclasses import dataclass
from datetime import UTC, datetime
from zoneinfo import ZoneInfo

from app.clients.weather_client import TIMEZONE, WeatherClient
from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger
from app.models import Payout, TriggerEvent
from app.models.enums import TriggerSource
from app.repositories.policy_repository import PolicyRepository
from app.repositories.trigger_repository import TriggerRepository
from app.services.payout_service import PayoutService
from app.services.pricing_service import PricingService

log = get_logger("trigger")


@dataclass(frozen=True)
class TriggerResult:
    district: str
    peril: str
    source: TriggerSource
    value: float | None
    threshold: float
    unit: str
    met: bool
    event: TriggerEvent | None
    payouts: list[Payout]


@dataclass
class TriggerService:
    pricing: PricingService
    weather: WeatherClient
    triggers: TriggerRepository
    policies: PolicyRepository
    payout: PayoutService
    simulation_enabled: bool

    def simulate(self, district: str, peril: str, value: float | None) -> TriggerResult:
        if not self.simulation_enabled:
            raise AppError(ErrorCode.TRIGGER_SIMULATION_DISABLED)
        if district not in self.pricing.config.districts or peril not in self.pricing.config.triggers:
            raise AppError(ErrorCode.TRIGGER_UNKNOWN_AREA)
        reading = self.pricing.trigger(peril).threshold if value is None else value
        return self._apply(district, peril, TriggerSource.SIMULATED, reading)

    def evaluate(self) -> list[TriggerResult]:
        results = []
        for district, peril in self.policies.active_weather_areas():
            if district not in self.pricing.config.districts or peril not in self.pricing.config.triggers:
                continue
            trigger, place = self.pricing.trigger(peril), self.pricing.config.districts[district]
            today = self.weather.daily_forecast(place.lat, place.lon, [trigger.field], days=1)[0]
            results.append(self._apply(district, peril, TriggerSource.WEATHERAPI, today.values[trigger.field]))
        return results

    def _apply(self, district: str, peril: str, source: TriggerSource, value: float | None) -> TriggerResult:
        trigger = self.pricing.trigger(peril)
        met = value is not None and value >= trigger.threshold
        event, payouts = None, []
        if met:
            now = datetime.now(UTC)
            local_day = now.astimezone(ZoneInfo(TIMEZONE)).date()
            event = self.triggers.record(TriggerEvent(
                peril=peril, district=district, source=source, occurred_at=now, event_date=local_day,
                reading={"field": trigger.field, "value": value, "threshold": trigger.threshold,
                         "unit": trigger.unit}))
            self.triggers.commit()
            payouts = self.payout.pay_event(event)
        log.info("trigger_checked", district=district, peril=peril, source=source.value, value=value,
                 threshold=trigger.threshold, met=met, payouts=len(payouts))
        return TriggerResult(district=district, peril=peril, source=source, value=value, threshold=trigger.threshold,
                             unit=trigger.unit, met=met, event=event, payouts=payouts)

