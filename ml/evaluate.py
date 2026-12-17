"""Evaluate the served risk model on data/holdout.jsonl and write eval/results.json + the README metrics block.

  uv run python evaluate.py     # needs `python -m serve` running on RISK_MODEL_PORT
"""
import json
import sys
from pathlib import Path

import httpx

from common.labels import PRICE_LABELS, SCAM_LABELS, TASK_PRICE_RISK, TASK_SCAM_CALL
from common.metrics import accuracy, binary, confusion, macro_f1, per_class, percentile
from common.settings import ServeSettings

HOLDOUT_PATH = Path("data/holdout.jsonl")
RESULTS_PATH = Path("eval/results.json")
README_PATH = Path("README.md")
BEGIN, END = "<!-- METRICS:BEGIN -->", "<!-- METRICS:END -->"
SCAM_RECALL_GATE = 0.85
REQUEST_TIMEOUT_SECONDS = 60


def is_scam(label: str) -> bool:
    return label.startswith("SCAM_")


def evaluate(rows: list[dict], base_url: str) -> dict:
    preds: dict[str, list[tuple[str, str]]] = {TASK_SCAM_CALL: [], TASK_PRICE_RISK: []}
    latencies: list[int] = []
    model_id = None
    with httpx.Client(base_url=base_url, timeout=REQUEST_TIMEOUT_SECONDS) as client:
        for row in rows:
            body = client.post("/score", json={"task": row["task"], "input": row["input"]}).raise_for_status().json()
            preds[row["task"]].append((row["label"], body["label"]))
            latencies.append(body["latency_ms"])
            model_id = body["model_id"]
    scam, price = preds[TASK_SCAM_CALL], preds[TASK_PRICE_RISK]
    scam_stats, price_stats = per_class(scam, SCAM_LABELS), per_class(price, PRICE_LABELS)
    return {
        "model_id": model_id,
        "holdout_rows": len(rows),
        "latency_ms": {"p50": percentile(latencies, 0.5), "p95": percentile(latencies, 0.95)},
        "scam_call": {"accuracy": accuracy(scam), "macro_f1": macro_f1(scam_stats),
                      "scam_detection": binary(scam, is_scam), "per_class": scam_stats,
                      "confusion": confusion(scam, SCAM_LABELS)},
        "price_risk": {"accuracy": accuracy(price), "macro_f1": macro_f1(price_stats), "per_class": price_stats,
                       "confusion": confusion(price, PRICE_LABELS)},
    }


def gate(results: dict) -> bool:
    """Scam Shield is the model's only production use. Pricing is still scored for the record: its generated bands were
    near-random (44% agree within the same district x peril), so Weather Cover bands come from a rule table."""
    return results["scam_call"]["scam_detection"]["recall"] >= SCAM_RECALL_GATE


def markdown(results: dict, device: str) -> str:
    scam, price = results["scam_call"], results["price_risk"]
    detect = scam["scam_detection"]
    lines = [BEGIN, f"Model `{results['model_id']}`, holdout of {results['holdout_rows']} rows "
             f"(latency p50 {results['latency_ms']['p50']} ms, p95 {results['latency_ms']['p95']} ms, {device}).", "",
             "| Task | Accuracy | Macro-F1 | Scam detection precision | Scam detection recall |",
             "|---|---|---|---|---|",
             f"| Scam call | {scam['accuracy']:.3f} | {scam['macro_f1']:.3f} | {detect['precision']:.3f} | "
             f"{detect['recall']:.3f} |",
             f"| Price risk | {price['accuracy']:.3f} | {price['macro_f1']:.3f} | – | – |", "",
             "| Label | Precision | Recall | F1 | Support |", "|---|---|---|---|---|"]
    for stats in (scam["per_class"], price["per_class"]):
        lines += [f"| `{label}` | {s['precision']:.2f} | {s['recall']:.2f} | {s['f1']:.2f} | {s['support']} |"
                  for label, s in stats.items()]
    return "\n".join(lines + [END])


def write_readme_block(block: str) -> None:
    text = README_PATH.read_text(encoding="utf-8")
    head, _, rest = text.partition(BEGIN)
    _, _, tail = rest.partition(END)
    README_PATH.write_text(head + block + tail, encoding="utf-8")


def main() -> int:
    settings = ServeSettings()  # type: ignore[call-arg]
    rows = [json.loads(line) for line in HOLDOUT_PATH.read_text(encoding="utf-8").splitlines() if line.strip()]
    results = evaluate(rows, f"http://127.0.0.1:{settings.RISK_MODEL_PORT}")
    results["gate_passed"] = gate(results)
    RESULTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    RESULTS_PATH.write_text(json.dumps(results, indent=2), encoding="utf-8")
    block = markdown(results, f"{settings.RISK_MODEL_DEVICE} {settings.RISK_MODEL_DTYPE}")
    write_readme_block(block)
    print(block)
    print("GATE PASSED" if results["gate_passed"] else "GATE FAILED: see eval/results.json before retraining")
    return 0 if results["gate_passed"] else 1


if __name__ == "__main__":
    sys.exit(main())
