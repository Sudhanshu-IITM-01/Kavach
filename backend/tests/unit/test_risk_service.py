import filecmp
import math
from pathlib import Path

import pytest

from app.core.errors import AppError, ErrorCode
from app.models.enums import Verdict
from app.schemas.risk import ModelScore
from app.services.risk_labels import SCAM_LABELS
from app.services.risk_service import SUSPICIOUS_SCAM_WEIGHT, RiskService


class FakeClient:
    def __init__(self, label: str, probabilities: dict[str, float]) -> None:
        self.result = ModelScore(task="t", label=label, probabilities=probabilities, model_id="m", latency_ms=1)
        self.calls: list[tuple[str, object]] = []

    def score(self, task, payload):
        self.calls.append((task, payload))
        return self.result


def dist(labels: tuple[str, ...], **overrides: float) -> dict[str, float]:
    rest = (1 - sum(overrides.values())) / (len(labels) - len(overrides))
    return {label: overrides.get(label, rest) for label in labels}


def service(label: str, probabilities: dict[str, float]) -> RiskService:
    return RiskService(FakeClient(label, probabilities), scam_threshold=0.6, suspicious_threshold=0.3)  # type: ignore[arg-type]


def test_scam_verdict_and_type():
    risk = service("SCAM_FAKE_KYC", dist(SCAM_LABELS, SCAM_FAKE_KYC=0.8, SUSPICIOUS=0.1)).score_call("t")
    assert risk.verdict == Verdict.SCAM and risk.scam_type == "fake_kyc"
    scam_total = 0.8 + 5 * (0.1 / 7) - (0.1 / 7)  # five SCAM_* labels, one of them overridden
    assert math.isclose(risk.scam_probability, scam_total + SUSPICIOUS_SCAM_WEIGHT * 0.1, rel_tol=1e-6)


def test_verdict_uses_grouped_probability_not_top_label():
    probs = dict.fromkeys(SCAM_LABELS, 0.0) | {"SAFE_BANK": 0.4, "SCAM_LOTTERY": 0.3, "SCAM_FAKE_KYC": 0.3}
    risk = service("SAFE_BANK", probs).score_call("t")
    assert risk.verdict == Verdict.SCAM and risk.scam_type in {"lottery", "fake_kyc"}


@pytest.mark.parametrize("p_scam, verdict", [(0.6, Verdict.SCAM), (0.59, Verdict.SUSPICIOUS),
                                              (0.3, Verdict.SUSPICIOUS), (0.29, Verdict.SAFE)])
def test_thresholds_decide_verdict(p_scam, verdict):
    probs = dict.fromkeys(SCAM_LABELS, 0.0) | {"SCAM_LOTTERY": p_scam, "SAFE_OTHER": 1 - p_scam}
    risk = service("SAFE_OTHER", probs).score_call("t")
    assert risk.verdict == verdict
    assert (risk.scam_type == "lottery") == (verdict != Verdict.SAFE)


def test_suspicious_label_alone_counts_half():
    probs = dict.fromkeys(SCAM_LABELS, 0.0) | {"SUSPICIOUS": 0.8, "SAFE_BANK": 0.2}
    risk = service("SUSPICIOUS", probs).score_call("t")
    assert math.isclose(risk.scam_probability, 0.4) and risk.verdict == Verdict.SUSPICIOUS


def test_safe_verdict():
    risk = service("SAFE_DELIVERY", dist(SCAM_LABELS, SAFE_DELIVERY=0.9)).score_call("t")
    assert risk.verdict == Verdict.SAFE and risk.scam_type is None and risk.scam_probability < 0.1


def test_labels_outside_contract_rejected():
    with pytest.raises(AppError) as err:
        service("MADE_UP", {"MADE_UP": 1.0}).score_call("t")
    assert err.value.code == ErrorCode.RISK_MODEL_ERROR


def test_backend_labels_match_ml_contract():
    root = Path(__file__).resolve().parents[3]
    assert filecmp.cmp(root / "ml/common/labels.py", root / "backend/app/services/risk_labels.py", shallow=False)
