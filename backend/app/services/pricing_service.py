"""Rule-based pricing for Weather Cover and Scam-Loss Cover (pricing.json + .env limits). Pure: no I/O."""
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

from app.core.pricing_config import PricingConfig, Trigger
from app.models.enums import PolicyType, RefusalReason

SCAM_PERIL = "scam"
_RUPEE = Decimal("1")


@dataclass(frozen=True)
class Price:
    rate_pct: Decimal
    discount_pct: Decimal
    premium: Decimal
    max_coverage: Decimal
    refusal: RefusalReason | None


def _rupees(value: Decimal) -> Decimal:
    return max(_RUPEE, value.quantize(_RUPEE, rounding=ROUND_HALF_UP))


class PricingService:
    def __init__(self, config: PricingConfig, discount_max_pct: float, discount_pct_per_point: float,
                 max_cover_weeks: float, max_premium_pct: float) -> None:
        self.config = config
        self._discount_max = Decimal(str(discount_max_pct))
        self._discount_per_point = Decimal(str(discount_pct_per_point))
        self._max_cover_weeks = Decimal(str(max_cover_weeks))
        self._max_premium_pct = Decimal(str(max_premium_pct))

    def area_refusal(self, policy_type: PolicyType, district: str, peril: str) -> RefusalReason | None:
        if policy_type == PolicyType.SCAM_LOSS:
            return None
        if district not in self.config.districts:
            return RefusalReason.REGION_NOT_SERVED
        if peril not in self.config.triggers:
            return RefusalReason.PERIL_NOT_COVERED
        return None

    def trigger(self, peril: str) -> Trigger:
        return self.config.triggers[peril]

    def discount_pct(self, safety_score: Decimal) -> Decimal:
        return min(self._discount_max, Decimal(safety_score) * self._discount_per_point).quantize(Decimal("0.01"))

    def weekly_rate_pct(self, district: str, peril: str, occupation: str | None, month: int) -> Decimal:
        """Base rate x the season factor for the month the cover starts, x the exposure factor for outdoor and
        sea-going work; never below the floor."""
        rate = Decimal(str(self.config.base_weekly_rate_pct[district][peril]))
        rate *= Decimal(str(self.config.season_factor[peril][month - 1]))
        job = (occupation or "").lower()
        if any(keyword in job for keyword in self.config.exposed_occupation_keywords):
            rate *= Decimal(str(self.config.exposed_occupation_factor))
        return max(Decimal(str(self.config.min_weekly_rate_pct)), rate).quantize(Decimal("0.001"))

    def price(self, policy_type: PolicyType, district: str, peril: str, occupation: str | None, coverage: Decimal,
              weekly_income: Decimal, safety_score: Decimal, month: int) -> Price:
        """Area must already be served (see area_refusal). Refuses over-insured, then unaffordable cover."""
        if policy_type == PolicyType.SCAM_LOSS:
            rate = Decimal(str(self.config.scam_loss.weekly_rate_pct))
            max_coverage = min(Decimal(self.config.scam_loss.max_coverage), weekly_income * self._max_cover_weeks)
        else:
            rate = self.weekly_rate_pct(district, peril, occupation, month)
            max_coverage = weekly_income * self._max_cover_weeks
        discount = self.discount_pct(safety_score)
        premium = _rupees(coverage * rate / 100 * (1 - discount / 100))
        refusal = None
        if coverage > max_coverage:
            refusal = RefusalReason.OVER_INSURED
        elif premium > weekly_income * self._max_premium_pct / 100:
            refusal = RefusalReason.UNAFFORDABLE
        return Price(rate_pct=rate, discount_pct=discount, premium=premium,
                     max_coverage=_rupees(max_coverage), refusal=refusal)
