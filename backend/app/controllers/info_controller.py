from app.core.config import Settings
from app.schemas.info import RulesOut


def rules(settings: Settings) -> RulesOut:
    return RulesOut(
        safety_score_per_scam=settings.SAFETY_SCORE_PER_SCAM,
        safety_score_max=settings.SAFETY_SCORE_MAX,
        safety_discount_pct_per_point=settings.SAFETY_DISCOUNT_PCT_PER_POINT,
        safety_discount_max_pct=settings.SAFETY_DISCOUNT_MAX_PCT,
        max_cover_weeks_of_income=settings.MAX_COVER_WEEKS_OF_INCOME,
        policy_term_days=settings.POLICY_TERM_DAYS,
        wallet_topup_max=settings.WALLET_TOPUP_MAX,
        languages=[code.strip() for code in settings.GNANI_STT_LANGUAGES.split(",") if code.strip()],
    )
