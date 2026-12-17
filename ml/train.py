"""Train the risk model with Adaption AutoScientist (LoRA SFT) and fetch the checkpoint.

  uv run python train.py start              # dry run: shows what would be launched, spends nothing
  uv run python train.py start --confirm    # uploads data/train.jsonl and launches the run (spends credits)
  uv run python train.py status             # polls the latest run
  uv run python train.py download           # downloads + extracts the best checkpoint to artifacts/<id>/checkpoint
"""
import argparse
import json
import tarfile
import time
from datetime import UTC, datetime
from pathlib import Path

import zstandard

from common.adaption_api import AdaptionApi
from common.settings import AdaptionSettings

TRAIN_PATH = Path("data/train.jsonl")
RUNS_PATH = Path("runs.json")
ARTIFACTS = Path("artifacts")
POLL_SECONDS = 30
MAX_ITERATIONS = 1
DATASET_READY = {"succeeded", "ready"}
DATASET_FAILED = {"failed", "preprocessing_failed"}


def load_runs() -> list[dict]:
    return json.loads(RUNS_PATH.read_text()) if RUNS_PATH.exists() else []


def save_runs(runs: list[dict]) -> None:
    RUNS_PATH.write_text(json.dumps(runs, indent=2) + "\n")


def run_body(dataset_id: str, model: str, idempotency_key: str) -> dict:
    # No column_mapping: the raw upload already mapped prompt/completion, and a run-level mapping would have to name
    # the processed dataset's internal columns (Adaption rejects the file headers with HTTP 400).
    return {
        "dataset_id": dataset_id,
        "model": model,
        "training_method": "instruction",
        "data_format": "instruction",
        "hyperparams": {"training_type": "lora"},
        "augmentation_domain_rows": 0,
        "augmentation_general_rows": 0,
        "max_iterations": MAX_ITERATIONS,
        "idempotency_key": idempotency_key,
    }


def start(api: AdaptionApi, settings: AdaptionSettings, confirm: bool, dataset_id: str | None) -> None:
    rows = sum(1 for line in TRAIN_PATH.read_text(encoding="utf-8").splitlines() if line.strip())
    models = {m["id"]: m for m in api.list_models()}
    model = models.get(settings.RISK_BASE_MODEL)
    if model is None:
        raise SystemExit(f"{settings.RISK_BASE_MODEL} is not offered by AutoScientist. Offered: {sorted(models)}")
    print(f"model={model['id']} size={model.get('model_size')} training_types={model.get('training_types')}")
    print(f"train rows={rows} training=LoRA SFT max_iterations={MAX_ITERATIONS} augmentation=0")
    if not confirm:
        print("DRY RUN: nothing uploaded or launched. Rerun with --confirm to spend credits.")
        return
    stamp = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
    if dataset_id is None:
        dataset_id = api.upload_raw_jsonl(f"raksha-risk-train-{stamp}", TRAIN_PATH, "prompt", "completion")
        print(f"uploaded dataset_id={dataset_id}; waiting for processing")
    else:
        print(f"reusing uploaded dataset_id={dataset_id}")
    _wait_dataset(api, dataset_id)
    run = api.create_run(run_body(dataset_id, model["id"], f"raksha-risk-{stamp}"))
    experiment_id = run.get("id") or run.get("experiment_id")
    runs = load_runs()
    runs.append({"experiment_id": experiment_id, "dataset_id": dataset_id, "base_model": model["id"],
                 "train_rows": rows, "started_at": stamp, "status": run.get("status")})
    save_runs(runs)
    print(f"launched experiment_id={experiment_id} status={run.get('status')}")


def _wait_dataset(api: AdaptionApi, dataset_id: str) -> None:
    while True:
        status = api.get_dataset(dataset_id).get("status")
        print(f"dataset status={status}")
        if status in DATASET_READY:
            return
        if status in DATASET_FAILED:
            raise SystemExit(f"dataset {dataset_id} failed processing")
        time.sleep(POLL_SECONDS)


def status(api: AdaptionApi) -> dict:
    runs = load_runs()
    if not runs:
        raise SystemExit("no runs recorded in runs.json")
    latest = runs[-1]
    info = api.get_run(latest["experiment_id"])
    for key in ("status", "best_win_rate", "iterations_completed", "download_available", "best_hyperparams", "error"):
        latest[key] = info.get(key)
    save_runs(runs)
    print(json.dumps({k: latest.get(k) for k in ("experiment_id", "status", "best_win_rate", "iterations_completed",
                                                   "download_available", "error")}, indent=2))
    return latest


def download(api: AdaptionApi) -> None:
    latest = status(api)
    if not latest.get("download_available"):
        raise SystemExit("checkpoint not available yet")
    run_dir = ARTIFACTS / latest["experiment_id"]
    archive = api.download_run(latest["experiment_id"], run_dir / "best-checkpoint.tgz")
    target = run_dir / "checkpoint"
    target.mkdir(parents=True, exist_ok=True)
    extract(archive, target)
    print(f"extracted to {target}: {sorted(p.name for p in target.rglob('*') if p.is_file())[:12]}")


ZSTD_MAGIC = b"\x28\xb5\x2f\xfd"


def extract(archive: Path, target: Path) -> None:
    """Adaption serves the checkpoint as a zstd-compressed tar (despite the .tgz name); gzip is accepted too."""
    with archive.open("rb") as raw:
        if raw.read(4) == ZSTD_MAGIC:
            raw.seek(0)
            with zstandard.ZstdDecompressor().stream_reader(raw) as stream:
                with tarfile.open(fileobj=stream, mode="r|") as tar:
                    tar.extractall(target, filter="data")
            return
    with tarfile.open(archive) as tar:
        tar.extractall(target, filter="data")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["start", "status", "download"])
    parser.add_argument("--confirm", action="store_true", help="with start: upload and launch (spends credits)")
    parser.add_argument("--dataset-id", help="with start: reuse an already-uploaded training dataset")
    args = parser.parse_args()
    settings = AdaptionSettings()  # type: ignore[call-arg]
    api = AdaptionApi(settings)
    try:
        if args.command == "start":
            start(api, settings, args.confirm, args.dataset_id)
        elif args.command == "status":
            status(api)
        else:
            download(api)
    finally:
        api.close()


if __name__ == "__main__":
    main()
