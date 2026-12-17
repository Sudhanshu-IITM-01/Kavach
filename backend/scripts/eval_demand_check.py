"""Measure the Prune demand check on ml/eval/realworld.jsonl, using the model scores saved by ml/eval_realworld.py.
Writes ml/eval/results_demand_check.json. Uses Prune (one call per transcript with a non-safe model verdict).
Run: uv run python -m scripts.eval_demand_check
"""
import json
from pathlib import Path

from app.clients.prune_client import PruneClient
from app.core.config import load_settings
from app.models.enums import Verdict
from app.services import prompts
from app.services.scam_shield_service import checked_verdict, grounded_demands

ML_EVAL = Path(__file__).resolve().parents[2] / "ml" / "eval"
SETTINGS_TO_COMPARE = ((0.85, 0.6), (0.6, 0.3), (0.5, 0.3))


def model_verdict(p: float, scam_t: float, suspicious_t: float) -> Verdict:
    return Verdict.SCAM if p >= scam_t else Verdict.SUSPICIOUS if p >= suspicious_t else Verdict.SAFE


def group(label: str) -> str:
    return "scam" if label.startswith("SCAM_") else "suspicious" if label == "SUSPICIOUS" else "safe"


def metrics(rows: list[dict], verdicts: list[Verdict]) -> dict:
    by = {g: [v for r, v in zip(rows, verdicts, strict=True) if group(r["label"]) == g]
          for g in ("scam", "suspicious", "safe")}
    return {"scams_alerted": sum(v != Verdict.SAFE for v in by["scam"]) / len(by["scam"]),
            "scams_called_scam": sum(v == Verdict.SCAM for v in by["scam"]) / len(by["scam"]),
            "suspicious_alerted": sum(v != Verdict.SAFE for v in by["suspicious"]) / len(by["suspicious"]),
            "genuine_flagged": sum(v != Verdict.SAFE for v in by["safe"]) / len(by["safe"])}


def main() -> None:
    settings = load_settings()
    prune = PruneClient(settings)
    rows = [json.loads(line) for line in (ML_EVAL / "realworld.jsonl").read_text(encoding="utf-8").splitlines()]
    scores = json.loads((ML_EVAL / "results_realworld.json").read_text(encoding="utf-8"))["per_row"]
    for row, score in zip(rows, scores, strict=True):
        row["p"] = score["scam_probability"]
        reply = prune.complete_json(prompts.CHECK_SYSTEM, prompts.check_user_message(row["input"]), "check")
        row["demands"] = grounded_demands(reply.get("demands"), row["input"])
    report = {"rows": len(rows), "settings": []}
    for scam_t, suspicious_t in SETTINGS_TO_COMPARE:
        base = [model_verdict(r["p"], scam_t, suspicious_t) for r in rows]
        checked = [checked_verdict(v, {d["kind"] for d in r["demands"]}) for v, r in zip(base, rows, strict=True)]
        report["settings"].append({"scam_threshold": scam_t, "suspicious_threshold": suspicious_t,
                                   "model_only": metrics(rows, base), "with_check": metrics(rows, checked)})
    report["per_row"] = [{"label": r["label"], "p": r["p"], "demand_kinds": sorted({d["kind"] for d in r["demands"]}),
                          "start": r["input"][:60]} for r in rows]
    (ML_EVAL / "results_demand_check.json").write_text(json.dumps(report, indent=2, ensure_ascii=False),
                                                       encoding="utf-8")
    print(json.dumps(report["settings"], indent=1))
    for r in report["per_row"]:
        if (group(r["label"]) == "safe") == bool(r["demand_kinds"]):
            print("mismatch:", r["label"], r["demand_kinds"], r["start"])


if __name__ == "__main__":
    main()
