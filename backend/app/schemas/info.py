from pydantic import BaseModel


class RulesOut(BaseModel):
    """Public product rules the app explains on its Info page. Values come from settings; nothing secret."""

    safety_score_per_scam: float
    safety_score_max: float
    safety_discount_pct_per_point: float
    safety_discount_max_pct: float
    max_cover_weeks_of_income: float
    policy_term_days: int
    wallet_topup_max: int
    languages: list[str]
