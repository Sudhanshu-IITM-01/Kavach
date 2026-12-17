"""Snapshot of the prompt contract. The trained adapter (run 03f7bbfb) saw exactly these strings: any change here means
serving prompts no longer match training prompts, so retrain or revert."""
from common.labels import (
    LABELS_BY_TASK,
    PRICE_LABELS,
    SCAM_LABELS,
    PriceProfile,
    render_price_prompt,
    render_scam_prompt,
)

SCAM_SNAPSHOT = (
    "TASK: SCAM_CALL\n"
    "Classify this phone call received by a family member in Odisha, India. Answer with exactly one label: "
    "SCAM_DIGITAL_ARREST, SCAM_FAKE_KYC, SCAM_COURIER_CUSTOMS, SCAM_LOTTERY, SCAM_RELATIVE_IMPERSONATION, "
    "SUSPICIOUS, SAFE_BANK, SAFE_DELIVERY, SAFE_OTHER.\n"
    "TRANSCRIPT:\nCaller: Hello\nReceiver: Haan\nLABEL:"
)
PRICE_SNAPSHOT = (
    "TASK: PRICE_RISK\n"
    "Assess weekly parametric weather cover for this person. Answer with exactly one label: "
    "BAND_1, BAND_2, BAND_3, BAND_4, BAND_5.\n"
    "occupation: fisher\ndistrict: Puri\nperil: cyclone\nweekly_income_inr: 3500\ncoverage_amount_inr: 20000\nLABEL:"
)


def test_scam_prompt_snapshot():
    assert render_scam_prompt("Caller: Hello\nReceiver: Haan") == SCAM_SNAPSHOT


def test_price_prompt_snapshot():
    assert render_price_prompt(PriceProfile("fisher", "Puri", "cyclone", 3500, 20000)) == PRICE_SNAPSHOT


def test_label_sets_are_unique_and_ordered():
    assert SCAM_LABELS[:5] == tuple(label for label in SCAM_LABELS if label.startswith("SCAM_"))
    assert PRICE_LABELS == ("BAND_1", "BAND_2", "BAND_3", "BAND_4", "BAND_5")
    for labels in LABELS_BY_TASK.values():
        assert len(set(labels)) == len(labels)
