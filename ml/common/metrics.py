"""Classification metrics for the holdout evaluation (no external deps)."""
from collections import Counter


def per_class(pairs: list[tuple[str, str]], labels: tuple[str, ...]) -> dict[str, dict[str, float]]:
    """pairs are (true, predicted). Returns precision, recall, f1 and support per label."""
    tp, fp, fn = Counter(), Counter(), Counter()
    for true, pred in pairs:
        if true == pred:
            tp[true] += 1
        else:
            fp[pred] += 1
            fn[true] += 1
    out = {}
    for label in labels:
        precision = tp[label] / (tp[label] + fp[label]) if tp[label] + fp[label] else 0.0
        recall = tp[label] / (tp[label] + fn[label]) if tp[label] + fn[label] else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        out[label] = {"precision": precision, "recall": recall, "f1": f1, "support": tp[label] + fn[label]}
    return out


def macro_f1(stats: dict[str, dict[str, float]]) -> float:
    present = [s["f1"] for s in stats.values() if s["support"] > 0]
    return sum(present) / len(present) if present else 0.0


def accuracy(pairs: list[tuple[str, str]]) -> float:
    return sum(true == pred for true, pred in pairs) / len(pairs) if pairs else 0.0


def binary(pairs: list[tuple[str, str]], is_positive) -> dict[str, float]:
    mapped = [(is_positive(t), is_positive(p)) for t, p in pairs]
    tp = sum(t and p for t, p in mapped)
    fp = sum(p and not t for t, p in mapped)
    fn = sum(t and not p for t, p in mapped)
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    return {"precision": precision, "recall": recall, "support": tp + fn}


def confusion(pairs: list[tuple[str, str]], labels: tuple[str, ...]) -> list[list[int]]:
    index = {label: i for i, label in enumerate(labels)}
    matrix = [[0] * len(labels) for _ in labels]
    for true, pred in pairs:
        matrix[index[true]][index[pred]] += 1
    return matrix


def percentile(values: list[int], q: float) -> int:
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(round(q * (len(ordered) - 1))))] if ordered else 0
