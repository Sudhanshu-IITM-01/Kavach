"""Each caught scam raises the family's safety score (used in Phase 6 as a premium discount), up to a cap."""
from decimal import Decimal

from app.models import Family


class SafetyScoreService:
    def __init__(self, per_scam: float, maximum: float) -> None:
        self._per_scam = Decimal(str(per_scam))
        self._maximum = Decimal(str(maximum))

    def record_scam_caught(self, family: Family) -> Decimal:
        family.safety_score = min(self._maximum, Decimal(family.safety_score or 0) + self._per_scam)
        return family.safety_score
