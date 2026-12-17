"""Score eval/realworld.jsonl (hand-written transcripts in Gnani's output style: no speaker labels, mixed Devanagari and
Latin script) with the backend's verdict rule, sweep the SCAM / SUSPICIOUS thresholds, and write
eval/results_realworld.json and the README real-world block.

  uv run python eval_realworld.py     # needs `python -m serve` running on RISK_MODEL_PORT
"""
import json
import sys
from pathlib import Path

import httpx

from common.labels import TASK_SCAM_CALL
from common.settings import ServeSettings

DATA_PATH = Path("eval/realworld.jsonl")
RESULTS_PATH = Path("eval/results_realworld.json")
README_PATH = Path("README.md")
BEGIN, END = "<!-- REALWORLD:BEGIN -->", "<!-- REALWORLD:END -->"
SUSPICIOUS_SCAM_WEIGHT = 0.5  # must match backend app/services/risk_service.py
GRID = [round(0.05 * i, 2) for i in range(1, 20)]
REQUEST_TIMEOUT_SECONDS = 60


def scam_probability(probs: dict[str, float]) -> float:
    p_scam = sum(p for label, p in probs.items() if label.startswith("SCAM_"))
    return min(1.0, p_scam + SUSPICIOUS_SCAM_WEIGHT * probs.get("SUSPICIOUS", 0.0))


def group(label: str) -> str:
    return "scam" if label.startswith("SCAM_") else "suspicious" if label == "SUSPICIOUS" else "safe"


def verdict(p: float, scam_t: float, suspicious_t: float) -> str:
    return "scam" if p >= scam_t else "suspicious" if p >= suspicious_t else "safe"


def score_thresholds(scored: list[tuple[str, float]], scam_t: float, suspicious_t: float) -> dict:
    """Alerting = scam or suspicious verdict. What matters most: real scams must alert; genuine calls must not."""
    pairs = [(group(label), verdict(p, scam_t, suspicious_t)) for label, p in scored]
    scams = [v for g, v in pairs if g == "scam"]
    safes = [v for g, v in pairs if g == "safe"]
    suspicious = [v for g, v in pairs if g == "suspicious"]
    return {
        "scam_threshold": scam_t, "suspicious_threshold": suspicious_t,
        "exact_accuracy": sum(g == v for g, v in pairs) / len(pairs),
        "scam_alert_recall": sum(v != "safe" for v in scams) / len(scams),
        "scam_as_scam_recall": sum(v == "scam" for v in scams) / len(scams),
        "suspicious_alert_recall": sum(v != "safe" for v in suspicious) / len(suspicious),
        "safe_false_alert_rate": sum(v != "safe" for v in safes) / len(safes),
    }


def sweep(scored: list[tuple[str, float]]) -> list[dict]:
    return [score_thresholds(scored, s, u) for s in GRID for u in GRID if u < s]


def best(results: list[dict]) -> dict:
    """Fewest genuine calls flagged among settings that alert on every scam, then most suspicious calls caught,
    then highest exact accuracy."""
    full = [r for r in results if r["scam_alert_recall"] == 1.0] or results
    return min(full, key=lambda r: (r["safe_false_alert_rate"], -r["suspicious_alert_recall"], -r["exact_accuracy"],
                                    -r["scam_threshold"]))


def markdown(model_id: str, rows: list[dict], current: dict, chosen: dict) -> str:
    def line(name: str, r: dict) -> str:
        return (f"| {name} | {r['scam_threshold']} / {r['suspicious_threshold']} | {r['scam_alert_recall']:.2f} | "
                f"{r['scam_as_scam_recall']:.2f} | {r['suspicious_alert_recall']:.2f} | "
                f"{r['safe_false_alert_rate']:.2f} | {r['exact_accuracy']:.2f} |")
    misses = [f"- `{r['label']}` scored {r['p']:.3f}: {r['input'][:90]}…" for r in rows
              if (group(r["label"]) == "safe") != (verdict(r["p"], chosen["scam_threshold"],
                                                           chosen["suspicious_threshold"]) == "safe")]
    return "\n".join([
        BEGIN, f"Model `{model_id}`, {len(rows)} hand-written transcripts in Gnani's output style.", "",
        "| Setting | SCAM / SUSPICIOUS threshold | Scams alerted | Scams called SCAM | Suspicious alerted | "
        "Genuine calls flagged | Exact verdict accuracy |", "|---|---|---|---|---|---|---|",
        line("Current `.env`", current), line("Best on this set", chosen), "",
        "Calls on the wrong side of alert / no alert at the best setting:", *(misses or ["- none"]), END])


def write_readme_block(block: str) -> None:
    text = README_PATH.read_text(encoding="utf-8")
    if BEGIN not in text:
        text += "\n## Real-world check\n\n" + BEGIN + END + "\n"
    head, _, rest = text.partition(BEGIN)
    _, _, tail = rest.partition(END)
    README_PATH.write_text(head + block + tail, encoding="utf-8")


def main(current_scam: float = 0.85, current_suspicious: float = 0.6) -> int:
    settings = ServeSettings()  # type: ignore[call-arg]
    rows = [json.loads(line) for line in DATA_PATH.read_text(encoding="utf-8").splitlines() if line.strip()]
    with httpx.Client(base_url=f"http://127.0.0.1:{settings.RISK_MODEL_PORT}", timeout=REQUEST_TIMEOUT_SECONDS) as c:
        for row in rows:
            body = c.post("/score", json={"task": TASK_SCAM_CALL, "input": row["input"]}).raise_for_status().json()
            row["predicted_label"], row["p"], model_id = body["label"], scam_probability(body["probabilities"]), \
                body["model_id"]
    scored = [(r["label"], r["p"]) for r in rows]
    current, chosen = score_thresholds(scored, current_scam, current_suspicious), best(sweep(scored))
    RESULTS_PATH.write_text(json.dumps({"model_id": model_id, "rows": len(rows), "current": current, "best": chosen,
                                        "per_row": [{"label": r["label"], "predicted_label": r["predicted_label"],
                                                     "scam_probability": round(r["p"], 4)} for r in rows]},
                                       indent=2), encoding="utf-8")
    block = markdown(model_id, rows, current, chosen)
    write_readme_block(block)
    print(block)
    return 0


if __name__ == "__main__":
    sys.exit(main())
