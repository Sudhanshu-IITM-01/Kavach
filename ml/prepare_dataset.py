"""Validate, clean and split the invented rows into train.jsonl (uploaded) and holdout.jsonl (kept local).

  uv run python prepare_dataset.py [--accept-thin]

Rows are re-rendered with the canonical templates in common/labels.py, so training prompts match serving prompts.
The original two datasets are split together exactly as on 12 Dec; any later top-up file (e.g. the speech-to-text-style
calls) is split on its own and appended, so rows the first model trained on never move into the holdout.
"""
import argparse
import json
import random
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path

from common.labels import (
    LABELS_BY_TASK,
    PERILS,
    TASK_PRICE_RISK,
    TASK_SCAM_CALL,
    PriceProfile,
    render_price_prompt,
    render_scam_prompt,
)

RAW_DIR = Path("data/raw")
TRAIN_PATH = Path("data/train.jsonl")
HOLDOUT_PATH = Path("data/holdout.jsonl")
REPORT_PATH = Path("eval/dataset_report.json")
SEED = 20261212
HOLDOUT_FRACTION = 0.15
MIN_TRAIN_ROWS = 1000
MIN_ROWS_PER_CLASS = 40
MIN_TRANSCRIPT_CHARS = 40
# Pricing refusals were dropped from the model (12 Dec): the generated labels did not follow the arithmetic, so
# over-insured / unaffordable / certain-loss are exact rules in Phase 6's policy_service. Rows with them are set aside.
RULE_REFUSAL_LABELS = ("REFUSE_OVER_INSURED", "REFUSE_UNAFFORDABLE", "REFUSE_CERTAIN_LOSS")
ORIGINAL_SOURCES = ("raksha-loss-scenarios.jsonl", "raksha-scam-calls.jsonl")

_TASK_RE = re.compile(r"TASK:\s*([A-Z_]+)")
_ODIA_SCRIPT_RE = re.compile("[\u0B00-\u0B7F]")  # Gnani STT can't transcribe Odia, so live transcripts never contain it
_FIELD_RE = re.compile(r"^\s*([a-z_]+)\s*:\s*(.+?)\s*$", re.M)


@dataclass
class Example:
    task: str
    label: str
    prompt: str
    input: dict | str


@dataclass
class Report:
    rows_read: int = 0
    kept: int = 0
    duplicates: int = 0
    repaired_labels: int = 0
    set_aside_refusals: int = 0
    rejected: Counter = field(default_factory=Counter)


def parse_label(task: str, completion: str, report: Report) -> str | None:
    allowed = LABELS_BY_TASK[task]
    cleaned = completion.strip().strip("\"'`.").upper()
    if cleaned in allowed:
        return cleaned
    found = {label for label in allowed if re.search(rf"\b{label}\b", completion.upper())}
    if len(found) == 1:
        report.repaired_labels += 1
        return found.pop()
    return None


def parse_scam(prompt: str) -> str | None:
    _, sep, rest = prompt.partition("TRANSCRIPT:")
    if not sep:
        return None
    transcript = rest.split("LABEL:")[0].strip()
    if len(transcript) < MIN_TRANSCRIPT_CHARS or _ODIA_SCRIPT_RE.search(transcript):
        return None
    return transcript


def parse_profile(prompt: str) -> PriceProfile | None:
    fields = dict(_FIELD_RE.findall(prompt))
    try:
        profile = PriceProfile(
            occupation=fields["occupation"].lower(),
            district=fields["district"].title(),
            peril=fields["peril"].lower().replace(" ", "_"),
            weekly_income_inr=int(re.sub(r"[^\d]", "", fields["weekly_income_inr"])),
            coverage_amount_inr=int(re.sub(r"[^\d]", "", fields["coverage_amount_inr"])),
        )
    except (KeyError, ValueError):
        return None
    if profile.peril not in PERILS or profile.weekly_income_inr <= 0 or profile.coverage_amount_inr <= 0:
        return None
    return profile


def to_example(row: dict, report: Report) -> Example | None:
    prompt = row.get("enhanced_prompt") or ""
    completion = row.get("enhanced_completion") or ""
    match = _TASK_RE.search(prompt)
    if not match or match.group(1) not in LABELS_BY_TASK:
        report.rejected["no_task_header"] += 1
        return None
    task = match.group(1)
    if task == TASK_PRICE_RISK and completion.strip().strip("\"'`.").upper() in RULE_REFUSAL_LABELS:
        report.set_aside_refusals += 1
        return None
    label = parse_label(task, completion, report)
    if label is None:
        report.rejected[f"{task}:bad_label"] += 1
        return None
    if task == TASK_SCAM_CALL:
        transcript = parse_scam(prompt)
        if transcript is None:
            report.rejected[f"{task}:bad_transcript"] += 1
            return None
        return Example(task, label, render_scam_prompt(transcript), transcript)
    profile = parse_profile(prompt)
    if profile is None:
        report.rejected[f"{task}:bad_profile"] += 1
        return None
    return Example(task, label, render_price_prompt(profile), profile.__dict__)


def clean(rows: list[dict], report: Report, seen: set[str] | None = None) -> list[Example]:
    seen = set() if seen is None else seen
    examples: list[Example] = []
    for row in rows:
        report.rows_read += 1
        example = to_example(row, report)
        if example is None:
            continue
        key = " ".join(example.prompt.lower().split())
        if key in seen:
            report.duplicates += 1
            continue
        seen.add(key)
        examples.append(example)
    report.kept += len(examples)
    return examples


def stratified_split(examples: list[Example], fraction: float, seed: int) -> tuple[list[Example], list[Example]]:
    by_class: dict[tuple[str, str], list[Example]] = defaultdict(list)
    for example in examples:
        by_class[(example.task, example.label)].append(example)
    rng = random.Random(seed)
    train: list[Example] = []
    holdout: list[Example] = []
    for key in sorted(by_class):
        group = by_class[key][:]
        rng.shuffle(group)
        cut = round(len(group) * fraction) if len(group) > 1 else 0
        holdout.extend(group[:cut])
        train.extend(group[cut:])
    rng.shuffle(train)
    return train, holdout


def thin_classes(examples: list[Example]) -> dict[str, int]:
    counts = Counter(f"{e.task}:{e.label}" for e in examples)
    expected = [f"{task}:{label}" for task, labels in LABELS_BY_TASK.items() for label in labels]
    return {key: counts.get(key, 0) for key in expected if counts.get(key, 0) < MIN_ROWS_PER_CLASS}


def read_raw(raw_dir: Path, names: list[str] | None = None) -> list[dict]:
    rows: list[dict] = []
    for path in sorted(raw_dir.glob("*.jsonl")):
        if names is None or path.name in names:
            rows.extend(json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip())
    return rows


def top_up_sources(raw_dir: Path) -> list[str]:
    return sorted(p.name for p in raw_dir.glob("*.jsonl") if p.name not in ORIGINAL_SOURCES)


def split_all(raw_dir: Path, report: Report) -> tuple[list[Example], list[Example], list[Example]]:
    """Original sources split together (unchanged since the first run), then each top-up split on its own."""
    seen: set[str] = set()
    examples = clean(read_raw(raw_dir, list(ORIGINAL_SOURCES)), report, seen)
    train, holdout = stratified_split(examples, HOLDOUT_FRACTION, SEED)
    for name in top_up_sources(raw_dir):
        extra = clean(read_raw(raw_dir, [name]), report, seen)
        extra_train, extra_holdout = stratified_split(extra, HOLDOUT_FRACTION, SEED)
        examples, train, holdout = examples + extra, train + extra_train, holdout + extra_holdout
    if len(train) != len(examples) - len(holdout):
        raise AssertionError("split lost rows")
    if top_up_sources(raw_dir):
        random.Random(SEED).shuffle(train)
    return examples, train, holdout


def write_jsonl(path: Path, records: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in records), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--accept-thin", action="store_true",
                        help="report classes under the per-class minimum as a warning instead of failing")
    args = parser.parse_args()
    report = Report()
    examples, train, holdout = split_all(RAW_DIR, report)
    write_jsonl(TRAIN_PATH, [{"prompt": e.prompt, "completion": e.label} for e in train])
    write_jsonl(HOLDOUT_PATH, [{"task": e.task, "label": e.label, "input": e.input} for e in holdout])
    counts = Counter(f"{e.task}:{e.label}" for e in examples)
    thin = thin_classes(examples)
    summary = {"rows_read": report.rows_read, "kept": report.kept, "duplicates": report.duplicates,
               "repaired_labels": report.repaired_labels,
               "set_aside_refusals": report.set_aside_refusals, "rejected": dict(report.rejected),
               "train_rows": len(train), "holdout_rows": len(holdout), "class_counts": dict(sorted(counts.items())),
               "thin_classes": thin}
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))
    if thin and args.accept_thin:
        print(f"WARNING: thin classes accepted: {thin}", file=sys.stderr)
    if len(train) < MIN_TRAIN_ROWS or (thin and not args.accept_thin):
        print(f"NOT READY: need >= {MIN_TRAIN_ROWS} train rows and >= {MIN_ROWS_PER_CLASS} per class", file=sys.stderr)
        return 1
    print("READY for training")
    return 0


if __name__ == "__main__":
    sys.exit(main())
