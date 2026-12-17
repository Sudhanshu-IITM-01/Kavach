from decimal import Decimal

from app.models import Family
from app.services.safety_score_service import SafetyScoreService
from app.services.scam_shield_service import MAX_RED_FLAGS, grounded_red_flags
from app.services.voice_service import TTS_LANGUAGE

TRANSCRIPT = "Caller: Main   CBI officer hoon.\nAapka Aadhaar   band ho jayega. OTP bataiye."


def test_quotes_must_appear_in_transcript_ignoring_spacing_and_case():
    raw = [{"quote": "main cbi officer hoon", "reason": "impersonation"},
           {"quote": "Aapka Aadhaar band", "reason": "threat"},
           {"quote": "send money now", "reason": "not said"},
           {"quote": "", "reason": "empty"}, {"quote": "OTP bataiye"}, "junk"]
    flags = grounded_red_flags(raw, TRANSCRIPT)
    assert [f["quote"] for f in flags] == ["main cbi officer hoon", "Aapka Aadhaar band"]


def test_red_flags_capped_and_non_list_ignored():
    raw = [{"quote": "OTP bataiye", "reason": str(i)} for i in range(10)]
    assert len(grounded_red_flags(raw, TRANSCRIPT)) == MAX_RED_FLAGS
    assert grounded_red_flags("nope", TRANSCRIPT) == []


def test_odia_families_hear_hindi():
    assert TTS_LANGUAGE["or"] == "hi-IN"
    assert TTS_LANGUAGE["hi"] == "hi-IN"
    assert TTS_LANGUAGE["en"] == "en-IN"


def test_safety_score_rises_and_caps():
    family = Family(name="f", district="Puri", preferred_language="or", safety_score=Decimal("97"))
    service = SafetyScoreService(per_scam=5, maximum=100)
    assert service.record_scam_caught(family) == Decimal("100")
    assert service.record_scam_caught(family) == Decimal("100")


def test_demands_are_grounded_and_typed():
    from app.services.scam_shield_service import grounded_demands
    raw = [{"quote": "OTP bataiye", "kind": "secret_code"}, {"quote": "OTP bataiye", "kind": "vibes"},
           {"quote": "send money", "kind": "money"}, {"kind": "money"}, "junk"]
    assert grounded_demands(raw, TRANSCRIPT) == [{"quote": "OTP bataiye", "kind": "secret_code"}]
    assert grounded_demands(None, TRANSCRIPT) == []


def test_checked_verdict_drops_one_level_without_demand():
    from app.models.enums import Verdict
    from app.services.scam_shield_service import checked_verdict
    assert checked_verdict(Verdict.SCAM, set()) == Verdict.SUSPICIOUS
    assert checked_verdict(Verdict.SUSPICIOUS, set()) == Verdict.SAFE
    assert checked_verdict(Verdict.SAFE, set()) == Verdict.SAFE
    assert checked_verdict(Verdict.SCAM, {"secrecy"}) == Verdict.SCAM


def test_suspicious_with_money_or_code_demand_becomes_scam():
    from app.models.enums import Verdict
    from app.services.scam_shield_service import checked_verdict
    assert checked_verdict(Verdict.SUSPICIOUS, {"money"}) == Verdict.SCAM
    assert checked_verdict(Verdict.SUSPICIOUS, {"secret_code", "secrecy"}) == Verdict.SCAM
    assert checked_verdict(Verdict.SUSPICIOUS, {"personal_details", "card_or_account"}) == Verdict.SUSPICIOUS
    assert checked_verdict(Verdict.SAFE, {"money"}) == Verdict.SAFE  # the check only runs on non-safe verdicts
