from eval_realworld import best, scam_probability, score_thresholds, sweep, verdict


def test_scam_probability_matches_backend_rule():
    assert scam_probability({"SCAM_LOTTERY": 0.3, "SCAM_FAKE_KYC": 0.2, "SUSPICIOUS": 0.4, "SAFE_BANK": 0.1}) == 0.7


def test_verdict_bands():
    assert [verdict(p, 0.6, 0.3) for p in (0.6, 0.59, 0.3, 0.29)] == ["scam", "suspicious", "suspicious", "safe"]


def test_threshold_metrics_and_choice():
    scored = [("SCAM_LOTTERY", 0.9), ("SCAM_FAKE_KYC", 0.5), ("SUSPICIOUS", 0.35), ("SAFE_BANK", 0.2),
              ("SAFE_OTHER", 0.05)]
    r = score_thresholds(scored, 0.6, 0.3)
    assert r["scam_alert_recall"] == 1.0 and r["scam_as_scam_recall"] == 0.5 and r["safe_false_alert_rate"] == 0.0
    chosen = best(sweep(scored))
    assert chosen["scam_alert_recall"] == 1.0 and chosen["safe_false_alert_rate"] == 0.0
    assert chosen["suspicious_threshold"] <= 0.35
