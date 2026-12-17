from collections import Counter

import pytest

from common.labels import TASK_PRICE_RISK, TASK_SCAM_CALL, PriceProfile, render_price_prompt, render_scam_prompt
from prepare_dataset import Example, Report, clean, parse_label, stratified_split, thin_classes

TRANSCRIPT = "Caller: Main CBI officer bol raha hoon.\nReceiver: Kya hua?\nCaller: Aapke naam par case hai."
PROFILE_PROMPT = (
    "TASK: PRICE_RISK\noccupation: Fisher\ndistrict: puri\nperil: cyclone\n"
    "weekly_income_inr: ₹3,500\ncoverage_amount_inr: 20000"
)


def scam_row(label: str = "SCAM_DIGITAL_ARREST", transcript: str = TRANSCRIPT) -> dict:
    return {"enhanced_prompt": f"TASK: SCAM_CALL\nTRANSCRIPT:\n{transcript}", "enhanced_completion": label}


@pytest.mark.parametrize("completion, expected", [
    ("SCAM_FAKE_KYC", "SCAM_FAKE_KYC"),
    (" scam_fake_kyc. ", "SCAM_FAKE_KYC"),
    ("Label: SCAM_FAKE_KYC", "SCAM_FAKE_KYC"),
    ("SCAM_FAKE_KYC or SCAM_LOTTERY", None),
    ("fraud", None),
])
def test_parse_label(completion, expected):
    assert parse_label(TASK_SCAM_CALL, completion, Report()) == expected


def test_scam_row_is_rerendered_canonically():
    [example] = clean([scam_row()], Report())
    assert example.prompt == render_scam_prompt(TRANSCRIPT) and example.label == "SCAM_DIGITAL_ARREST"


def test_price_row_parses_and_normalises_fields():
    [example] = clean([{"enhanced_prompt": PROFILE_PROMPT, "enhanced_completion": "BAND_4"}], Report())
    profile = PriceProfile("fisher", "Puri", "cyclone", 3500, 20000)
    assert example.prompt == render_price_prompt(profile) and example.task == TASK_PRICE_RISK


@pytest.mark.parametrize("row, reason", [
    ({"enhanced_prompt": "no header", "enhanced_completion": "BAND_1"}, "no_task_header"),
    (scam_row(label="maybe"), "SCAM_CALL:bad_label"),
    (scam_row(transcript="short"), "SCAM_CALL:bad_transcript"),
    (scam_row(transcript="Caller: ହେଲୋ, ମୁଁ ପୁଲିସ୍ ରୁ କହୁଛି । ଆପଣଙ୍କ ନାମରେ ଏକ ପାର୍ସଲ ମିଲିଛି ।"), "SCAM_CALL:bad_transcript"),
    ({"enhanced_prompt": PROFILE_PROMPT.replace("cyclone", "earthquake"), "enhanced_completion": "BAND_1"},
     "PRICE_RISK:bad_profile"),
])
def test_bad_rows_rejected(row, reason):
    report = Report()
    assert clean([row], report) == [] and report.rejected[reason] == 1


def test_refusal_rows_set_aside():
    report = Report()
    row = {"enhanced_prompt": PROFILE_PROMPT, "enhanced_completion": "REFUSE_OVER_INSURED"}
    assert clean([row], report) == [] and report.set_aside_refusals == 1 and not report.rejected


def test_duplicates_removed():
    report = Report()
    assert len(clean([scam_row(), scam_row()], report)) == 1 and report.duplicates == 1


def _examples(n_per_class: int) -> list[Example]:
    return [Example(TASK_SCAM_CALL, label, f"{label}-{i}", "t")
            for label in ("SCAM_LOTTERY", "SAFE_BANK") for i in range(n_per_class)]


def test_split_is_stratified_and_deterministic():
    train, holdout = stratified_split(_examples(20), 0.15, seed=1)
    again_train, again_holdout = stratified_split(_examples(20), 0.15, seed=1)
    assert [e.prompt for e in holdout] == [e.prompt for e in again_holdout]
    assert [e.prompt for e in train] == [e.prompt for e in again_train]
    assert Counter(e.label for e in holdout) == {"SCAM_LOTTERY": 3, "SAFE_BANK": 3}
    assert len(train) == 34


def test_thin_classes_lists_missing_and_small():
    thin = thin_classes(_examples(50))
    assert "SCAM_CALL:SCAM_LOTTERY" not in thin and thin["SCAM_CALL:SCAM_FAKE_KYC"] == 0
    assert "PRICE_RISK:BAND_1" in thin


def _write(path, rows):
    import json
    path.write_text("".join(json.dumps(r) + "\n" for r in rows), encoding="utf-8")


def test_top_up_never_moves_original_rows(tmp_path):
    from prepare_dataset import split_all
    original = [scam_row(label, f"Caller: call number {i} for label {label} with enough words here.")
                for label in ("SCAM_LOTTERY", "SAFE_BANK") for i in range(20)]
    _write(tmp_path / "raksha-scam-calls.jsonl", original)
    _, train_before, holdout_before = split_all(tmp_path, Report())
    top_up = [scam_row("SAFE_DELIVERY", f"rider number {i} at the yellow gate please tell the house number")
              for i in range(20)]
    _write(tmp_path / "raksha-scam-calls-asr.jsonl", top_up)
    _, train_after, holdout_after = split_all(tmp_path, Report())
    prompts = lambda rows: {e.prompt for e in rows}  # noqa: E731
    assert prompts(holdout_before) <= prompts(holdout_after)
    assert prompts(train_before) <= prompts(train_after)
    assert len(holdout_after) - len(holdout_before) == 3  # 15% of the 20 top-up rows
