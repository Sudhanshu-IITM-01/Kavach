import json
from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.core.errors import AppError, ErrorCode
from app.core.pricing_config import PricingConfig, load_pricing_config
from app.models.enums import PolicyType, RefusalReason
from app.services import quote_text
from app.services.pricing_service import PricingService
from app.services.quote_service import parse_request

CONFIG = load_pricing_config("config/pricing.json")


def pricing(max_discount: float = 20) -> PricingService:
    return PricingService(CONFIG, discount_max_pct=max_discount, discount_pct_per_point=0.2, max_cover_weeks=4,
                          max_premium_pct=5)


def price(district="Puri", peril="cyclone", occupation=None, coverage=10000, income=4000, score=0,
          policy_type=PolicyType.WEATHER, month=4):
    return pricing().price(policy_type, district, peril, occupation, Decimal(coverage), Decimal(income),
                           Decimal(score), month)


@pytest.mark.parametrize("district, peril, occupation, month, rate", [
    ("Puri", "cyclone", None, 4, "1.260"),            # 0.45 x 2.8
    ("Puri", "cyclone", "Fisherman", 4, "1.512"),     # x 1.2 exposure
    ("Puri", "cyclone", None, 12, "0.100"),           # no cyclones in December: the floor
    ("Balasore", "heavy_rain", None, 7, "5.610"),     # 1.70 x 3.3 in the monsoon
    ("Mayurbhanj", "heatwave", "farm labourer", 4, "20.171"),  # 4.31 x 3.9 x 1.2: priced, then refused
])
def test_weekly_rate_is_base_times_season_times_exposure(district, peril, occupation, month, rate):
    assert pricing().weekly_rate_pct(district, peril, occupation, month) == Decimal(rate)


def test_premium_from_rate():
    result = price()
    assert result.rate_pct == Decimal("1.260") and result.premium == 126 and result.refusal is None


@pytest.mark.parametrize("score, discount, premium", [(0, 0, 126), (50, 10, 113), (100, 20, 101), (500, 20, 101)])
def test_safety_discount_applied_and_capped(score, discount, premium):
    result = price(score=score)
    assert result.discount_pct == discount and result.premium == premium


def test_premium_never_below_one_rupee():
    assert price(coverage=500, month=12).premium == 1  # 500 x 0.1% = 0.5


def test_refusals():
    assert price(coverage=16001, month=12).refusal == RefusalReason.OVER_INSURED
    assert price(coverage=16000, month=12).refusal is None  # 16 a week off-season
    assert price(coverage=10000, income=2500).refusal == RefusalReason.UNAFFORDABLE  # 126 > 5% of 2500
    assert price(district="Mayurbhanj", peril="heatwave", month=4).refusal == RefusalReason.UNAFFORDABLE
    service = pricing()
    assert service.area_refusal(PolicyType.WEATHER, "Delhi", "cyclone") == RefusalReason.REGION_NOT_SERVED
    assert service.area_refusal(PolicyType.WEATHER, "Puri", "flood") == RefusalReason.PERIL_NOT_COVERED
    assert service.area_refusal(PolicyType.SCAM_LOSS, "Delhi", "scam") is None


def test_scam_loss_rule_ignores_season():
    may = price(peril="scam", policy_type=PolicyType.SCAM_LOSS, coverage=8000, income=4000, score=50, month=5)
    december = price(peril="scam", policy_type=PolicyType.SCAM_LOSS, coverage=8000, income=4000, score=50, month=12)
    assert may.premium == december.premium == 36  # 8000 x 0.5% x 0.9
    capped = price(peril="scam", policy_type=PolicyType.SCAM_LOSS, coverage=30000, income=20000)
    assert capped.refusal == RefusalReason.OVER_INSURED and capped.max_coverage == 25000


def _config(**changes) -> dict:
    data = json.loads(open("config/pricing.json", encoding="utf-8").read())
    data.update(changes)
    return data


@pytest.mark.parametrize("changes", [
    {"base_weekly_rate_pct": {}},
    {"season_factor": {"cyclone": [1.0] * 12}},
    {"season_factor": {"cyclone": [1.0] * 11, "heavy_rain": [1.0] * 12, "heatwave": [1.0] * 12}},
    {"exposed_occupation_keywords": ["Fisher"]},
    {"exposed_occupation_factor": 0.5},
    {"triggers": {"cyclone": {"field": "snow_depth", "threshold": 1, "unit": "cm"}}},
])
def test_bad_pricing_table_is_rejected(changes):
    with pytest.raises(ValidationError):
        PricingConfig.model_validate(_config(**changes))


def test_negative_rate_rejected():
    data = _config()
    data["base_weekly_rate_pct"]["Puri"]["cyclone"] = -1
    with pytest.raises(ValidationError):
        PricingConfig.model_validate(data)


@pytest.mark.parametrize("reply", [
    {"policy_type": None, "peril": "cyclone", "coverage_amount": 1, "weekly_income": 1},
    {"policy_type": "weather", "peril": None, "coverage_amount": 1, "weekly_income": 1},
    {"policy_type": "weather", "peril": "cyclone", "coverage_amount": 0, "weekly_income": 1},
    {"policy_type": "weather", "peril": "cyclone", "coverage_amount": "lots", "weekly_income": 1},
    {"policy_type": "weather", "peril": "cyclone", "coverage_amount": 1, "weekly_income": True},
    {"policy_type": "life", "peril": "cyclone", "coverage_amount": 1, "weekly_income": 1},
])
def test_incomplete_request_rejected(reply):
    with pytest.raises(AppError) as err:
        parse_request(reply)
    assert err.value.code == ErrorCode.QUOTE_DETAILS_MISSING


def test_scam_loss_request_forces_scam_peril():
    request = parse_request({"policy_type": "scam_loss", "peril": None, "coverage_amount": 5000.4,
                             "weekly_income": 3000})
    assert request.peril == "scam" and request.coverage == 5000


@pytest.mark.parametrize("language, needle", [("or", "ବାତ୍ୟା"), ("hi", "चक्रवात"), ("en", "cyclone")])
def test_quote_wording_carries_exact_numbers(language, needle):
    message = quote_text.quote(language, "cyclone", 10000, 135, 10.0, 7,
                               {"field": "wind_gusts_10m_max", "threshold": 85.0, "unit": "km/h"}, "Puri")
    assert needle in message.text and "₹135" in message.text and "10%" in message.text and "85" in message.text
    assert "₹" not in message.spoken and "135" in message.spoken  # spoken amounts read as words for rupees


def test_odia_family_hears_hindi():
    message = quote_text.payout("or", "heavy_rain", "Puri", 5000)
    assert "ପ୍ରବଳ ବର୍ଷା" in message.text and "भारी बारिश" in message.spoken and "5000 रुपये" in message.spoken


def test_every_refusal_has_all_languages():
    for reason in RefusalReason:
        for language in ("or", "hi", "en"):
            message = quote_text.refusal(language, reason, peril="cyclone", district="Puri", coverage=1, income=1,
                                         premium=1, max_coverage=1, covered_perils=["cyclone"])
            assert message.text and message.spoken and "{" not in message.text


def test_kalahandi_priced_from_its_own_history():
    assert pricing().weekly_rate_pct("Kalahandi", "heavy_rain", None, 7) == Decimal("7.095")  # 2.15 x 3.3
    assert price(district="Kalahandi", peril="heatwave", month=5).refusal == RefusalReason.UNAFFORDABLE  # 7.14 x 5.0
    assert price(district="Kalahandi", peril="heatwave", coverage=4000, month=12).premium == 4  # off-season floor
