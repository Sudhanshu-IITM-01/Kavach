import math

from common.metrics import accuracy, binary, confusion, macro_f1, per_class, percentile
from evaluate import gate, is_scam

PAIRS = [("A", "A"), ("A", "B"), ("B", "B"), ("B", "B"), ("C", "A")]


def test_per_class_precision_recall():
    stats = per_class(PAIRS, ("A", "B", "C"))
    assert math.isclose(stats["A"]["precision"], 0.5) and math.isclose(stats["A"]["recall"], 0.5)
    assert math.isclose(stats["B"]["precision"], 2 / 3) and stats["B"]["recall"] == 1.0
    assert stats["C"] == {"precision": 0.0, "recall": 0.0, "f1": 0.0, "support": 1}


def test_macro_f1_ignores_absent_labels():
    stats = per_class([("A", "A")], ("A", "Z"))
    assert macro_f1(stats) == 1.0


def test_accuracy_confusion_percentile():
    assert accuracy(PAIRS) == 3 / 5
    assert confusion(PAIRS, ("A", "B", "C")) == [[1, 1, 0], [0, 2, 0], [1, 0, 0]]
    assert percentile([10, 20, 30, 40], 0.5) in (20, 30) and percentile([], 0.5) == 0


def test_binary_scam_detection():
    pairs = [("SCAM_LOTTERY", "SCAM_FAKE_KYC"), ("SCAM_LOTTERY", "SAFE_BANK"), ("SAFE_BANK", "SAFE_OTHER")]
    result = binary(pairs, is_scam)
    assert result == {"precision": 1.0, "recall": 0.5, "support": 2}


def test_gate():
    good = {"scam_call": {"scam_detection": {"recall": 0.9}}, "price_risk": {"macro_f1": 0.1}}
    bad = {"scam_call": {"scam_detection": {"recall": 0.8}}, "price_risk": {"macro_f1": 0.9}}
    assert gate(good) and not gate(bad)
