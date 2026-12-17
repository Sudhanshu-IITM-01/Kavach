"""Risk-model contract: tasks, label sets and canonical prompt templates.

Single source of truth for data prep, serving and evaluation. The backend keeps an identical copy at
backend/app/services/risk_labels.py; a test asserts the two files are equal.
"""
from dataclasses import dataclass

TASK_SCAM_CALL = "SCAM_CALL"
TASK_PRICE_RISK = "PRICE_RISK"
TASKS = (TASK_SCAM_CALL, TASK_PRICE_RISK)

SCAM_LABELS = (
    "SCAM_DIGITAL_ARREST",
    "SCAM_FAKE_KYC",
    "SCAM_COURIER_CUSTOMS",
    "SCAM_LOTTERY",
    "SCAM_RELATIVE_IMPERSONATION",
    "SUSPICIOUS",
    "SAFE_BANK",
    "SAFE_DELIVERY",
    "SAFE_OTHER",
)

PRICE_LABELS = (
    "BAND_1",
    "BAND_2",
    "BAND_3",
    "BAND_4",
    "BAND_5",
)

LABELS_BY_TASK = {TASK_SCAM_CALL: SCAM_LABELS, TASK_PRICE_RISK: PRICE_LABELS}

PERILS = ("cyclone", "heavy_rain", "heatwave")


@dataclass(frozen=True)
class PriceProfile:
    occupation: str
    district: str
    peril: str
    weekly_income_inr: int
    coverage_amount_inr: int


def render_scam_prompt(transcript: str) -> str:
    return (
        f"TASK: {TASK_SCAM_CALL}\n"
        "Classify this phone call received by a family member in Odisha, India. "
        f"Answer with exactly one label: {', '.join(SCAM_LABELS)}.\n"
        f"TRANSCRIPT:\n{transcript.strip()}\n"
        "LABEL:"
    )


def render_price_prompt(profile: PriceProfile) -> str:
    return (
        f"TASK: {TASK_PRICE_RISK}\n"
        "Assess weekly parametric weather cover for this person. "
        f"Answer with exactly one label: {', '.join(PRICE_LABELS)}.\n"
        f"occupation: {profile.occupation}\n"
        f"district: {profile.district}\n"
        f"peril: {profile.peril}\n"
        f"weekly_income_inr: {profile.weekly_income_inr}\n"
        f"coverage_amount_inr: {profile.coverage_amount_inr}\n"
        "LABEL:"
    )
