import math

import pytest
from fastapi.testclient import TestClient

from common.labels import PRICE_LABELS, SCAM_LABELS
from serve.app import create_app
from serve.scoring import softmax


class FakeScorer:
    model_id = "fake+run"

    def __init__(self, winner: str) -> None:
        self.winner = winner
        self.prompts: list[str] = []

    def label_logprobs(self, prompt, labels):
        self.prompts.append(prompt)
        return {label: (0.0 if label == self.winner else -5.0) for label in labels}


TOKEN = "t" * 40


def client(winner: str) -> tuple[TestClient, FakeScorer]:
    scorer = FakeScorer(winner)
    return TestClient(create_app(scorer, TOKEN), headers={"Authorization": f"Bearer {TOKEN}"}), scorer


def test_softmax_sums_to_one_and_orders():
    probs = softmax({"a": -1.0, "b": -2.0, "c": -1000.0})
    assert math.isclose(sum(probs.values()), 1.0) and probs["a"] > probs["b"] > probs["c"]


def test_scam_scoring_uses_canonical_prompt_and_all_labels():
    test_client, scorer = client("SCAM_FAKE_KYC")
    body = test_client.post("/score", json={"task": "SCAM_CALL", "input": "Caller: KYC update karo"}).json()
    assert body["label"] == "SCAM_FAKE_KYC" and set(body["probabilities"]) == set(SCAM_LABELS)
    assert body["model_id"] == "fake+run" and scorer.prompts[0].startswith("TASK: SCAM_CALL")


def test_price_scoring():
    test_client, _ = client("BAND_4")
    profile = {"occupation": "fisher", "district": "Puri", "peril": "cyclone",
               "weekly_income_inr": 3500, "coverage_amount_inr": 20000}
    body = test_client.post("/score", json={"task": "PRICE_RISK", "input": profile}).json()
    assert body["label"] == "BAND_4" and set(body["probabilities"]) == set(PRICE_LABELS)


@pytest.mark.parametrize("payload", [
    {"task": "OTHER", "input": "x"},
    {"task": "SCAM_CALL", "input": ""},
    {"task": "PRICE_RISK", "input": {"occupation": "fisher", "district": "Puri", "peril": "earthquake",
                                     "weekly_income_inr": 1, "coverage_amount_inr": 1}},
])
def test_invalid_requests_rejected(payload):
    test_client, _ = client("BAND_1")
    assert test_client.post("/score", json=payload).status_code == 422


def test_health():
    test_client, _ = client("BAND_1")
    assert test_client.get("/health").json() == {"status": "ok", "model_id": "fake+run"}


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer wrong"}, {"Authorization": TOKEN}])
def test_score_refuses_a_missing_or_wrong_token(headers):
    scorer = FakeScorer("SAFE_OTHER")
    bare = TestClient(create_app(scorer, TOKEN))
    response = bare.post("/score", json={"task": "SCAM_CALL", "input": "hello"}, headers=headers)
    assert response.status_code == 401 and scorer.prompts == []


def test_health_needs_no_token_and_docs_are_off():
    bare = TestClient(create_app(FakeScorer("SAFE_OTHER"), TOKEN))
    assert bare.get("/health").json()["status"] == "ok"
    assert bare.get("/docs").status_code == 404 and bare.get("/openapi.json").status_code == 404
