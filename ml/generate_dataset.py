"""Generate the risk-model training data with Adaption "Invent a Dataset".

  uv run python generate_dataset.py            # estimate only: prints credits, creates nothing
  uv run python generate_dataset.py --confirm  # creates the datasets, waits, downloads JSONL to data/raw/
  --job NAME limits either to one dataset (e.g. --job raksha-scam-calls-asr for the speech-to-text-style top-up)
"""
import argparse
import json
import time
from dataclasses import dataclass
from pathlib import Path

import httpx

from common.adaption_api import AdaptionApi
from common.labels import PERILS, SCAM_LABELS, TASK_PRICE_RISK, TASK_SCAM_CALL
from common.settings import AdaptionSettings

RAW_DIR = Path("data/raw")
GRADES_PATH = Path("eval/adaption_grades.json")
# The pricing label set exactly as sent to Invent on 12 Dec. The model now learns BAND_* only (refusals became Phase 6
# rules), but this prompt is kept as generated so the dataset stays reproducible.
GENERATED_PRICE_LABELS = ("BAND_1", "BAND_2", "BAND_3", "BAND_4", "BAND_5",
                          "REFUSE_OVER_INSURED", "REFUSE_UNAFFORDABLE", "REFUSE_CERTAIN_LOSS")
POLL_SECONDS = 20
DONE = {"succeeded", "failed"}

DISTRICTS = "Puri, Balasore, Bhadrak, Kendrapara, Jagatsinghpur, Ganjam, Cuttack, Khordha, Mayurbhanj, Kalahandi"
OCCUPATIONS = ("fisher, marine fishing boat crew, paddy farmer, vegetable farmer, daily-wage construction worker, "
               "small shop owner, street vendor, auto-rickshaw driver, homemaker, retired pensioner, salaried clerk")

SCAM_PROMPT = f"""Create an instruction dataset for classifying phone calls received by people in Odisha, India,
especially elderly people and low-income families.

Every row MUST have this exact shape.
prompt:
TASK: {TASK_SCAM_CALL}
TRANSCRIPT:
<a realistic phone call transcript of 4 to 14 turns, each turn on its own line starting with "Caller:" or "Receiver:">
completion: exactly one label from this list and nothing else: {", ".join(SCAM_LABELS)}

Label meanings:
- SCAM_DIGITAL_ARREST: caller poses as police, CBI, customs or a court, claims a crime or "digital arrest", demands money or video-call compliance.
- SCAM_FAKE_KYC: caller poses as a bank or telecom, says KYC/PAN/Aadhaar must be updated, asks for OTP, card details, or to install a screen-sharing app.
- SCAM_COURIER_CUSTOMS: caller claims a parcel with drugs or contraband in the receiver's name, or a customs fee to release a parcel.
- SCAM_LOTTERY: caller announces a prize, lottery, KBC win or lucky draw and asks for a processing fee or tax first.
- SCAM_RELATIVE_IMPERSONATION: caller pretends to be a son, grandson or relative in an emergency (accident, arrest, hospital) asking for urgent UPI money, often from a new number.
- SUSPICIOUS: unusual or pushy but not clearly a scam, e.g. unknown caller asking personal details without asking for money yet.
- SAFE_BANK: a genuine bank call that never asks for OTP, PIN, passwords or payments (e.g. branch appointment reminder, loan status).
- SAFE_DELIVERY: a genuine delivery call about address or timing, with no payment request beyond normal cash on delivery.
- SAFE_OTHER: ordinary calls from family, doctors, shops, government helplines or neighbours.

Language mix: about 45% Hindi in Devanagari script, 30% code-mixed Hinglish in Latin script, 25% English.
Use Indian names, Indian banks (SBI, Bank of India, UCO, Odisha Gramya Bank), UPI, rupee amounts and Odisha places ({DISTRICTS}).
Class balance: roughly equal rows for each of the five SCAM labels; SUSPICIOUS about 10%; the three SAFE labels together about 30%.
Make scams realistic and varied (urgency, fear, authority, secrecy). Make genuine calls realistic too, including some that mention
banks or parcels without any fraud, so the classifier must read the content. Never put the label or any explanation inside the prompt.
"""

PRICE_PROMPT = f"""Create an instruction dataset for an underwriting model that prices weekly parametric weather micro-insurance
for low-income families in Odisha, India. A payout happens automatically when a weather threshold is crossed.

Every row MUST have this exact shape.
prompt:
TASK: {TASK_PRICE_RISK}
occupation: <one of: {OCCUPATIONS}>
district: <one of: {DISTRICTS}>
peril: <one of: {", ".join(PERILS)}>
weekly_income_inr: <integer rupees, 800 to 15000>
coverage_amount_inr: <integer rupees, 2000 to 200000>
completion: exactly one label from this list and nothing else: {", ".join(GENERATED_PRICE_LABELS)}

Label meanings (judge exposure of this occupation to this peril in this district, plus affordability):
- BAND_1: very low risk (little exposure, e.g. salaried clerk inland, heatwave, modest cover).
- BAND_2: low risk.
- BAND_3: moderate risk.
- BAND_4: high risk (e.g. fisher in a coastal district for cyclone).
- BAND_5: very high but still insurable risk.
- REFUSE_OVER_INSURED: coverage far above what this person could lose, roughly more than 12 weeks of income.
- REFUSE_UNAFFORDABLE: even a fair premium for this risk would take more than about 10% of weekly income.
- REFUSE_CERTAIN_LOSS: the loss is near-certain every season for this place and occupation, so it is not insurable risk.

Coastal districts (Puri, Balasore, Bhadrak, Kendrapara, Jagatsinghpur, Ganjam) carry higher cyclone and heavy_rain risk;
western districts (Kalahandi) carry higher heatwave risk. Outdoor and sea-going work is more exposed than indoor work.
Class balance: roughly equal rows across the five BAND labels, and each REFUSE label about 8 to 10% of rows.
Vary every field; keep numbers consistent with the label. Never put the label or any explanation inside the prompt.
"""


# Added 12 Dec after the real-world check: the first set used "Caller:/Receiver:" dialogues, but Gnani returns one
# unlabelled stream of mostly the caller's words, and the model over-flagged ordinary calls in that form.
ASR_PROMPT = f"""Create an instruction dataset for classifying phone calls received by families in Odisha, India.
The transcript is what a speech-to-text system heard while the phone was on speaker: ONE unpunctuated stream of text,
mostly the caller's words, with NO speaker labels, NO line breaks and NO punctuation except the odd question mark.

Every row MUST have this exact shape.
prompt:
TASK: {TASK_SCAM_CALL}
TRANSCRIPT:
<one stream of 25 to 90 words as described above>
completion: exactly one label from this list and nothing else: {", ".join(SCAM_LABELS)}

Label meanings:
- SCAM_DIGITAL_ARREST: poses as police, CBI, customs, TRAI or a court, claims a crime or "digital arrest", demands money, secrecy or a video call.
- SCAM_FAKE_KYC: poses as a bank, telecom or electricity office; KYC/PAN/Aadhaar/bill problem; asks for OTP, card details, a payment or to install an app.
- SCAM_COURIER_CUSTOMS: a parcel with drugs or contraband in the listener's name, or a fee to release a parcel.
- SCAM_LOTTERY: a prize, lottery, KBC win or lucky draw that needs a fee or tax first.
- SCAM_RELATIVE_IMPERSONATION: pretends to be a son, grandson or relative in an emergency asking for urgent UPI money.
- SUSPICIOUS: an unknown caller probing for personal or bank details without asking for money yet.
- SAFE_BANK: a genuine bank call (FD maturity, branch visit, loan status, card dispatched) that never asks for OTP, PIN, passwords or payment.
- SAFE_DELIVERY: a genuine courier or food-delivery rider asking for the address, landmark, gate, or saying they are outside; may mention cash on delivery.
- SAFE_OTHER: ordinary calls: family chatting, a school about a meeting, a doctor or clinic about an appointment, a gas or ration shop, a neighbour, a government helpline giving information.

Class balance: about 55% SAFE rows (spread over the three SAFE labels), 10% SUSPICIOUS, 35% spread over the five SCAM labels.
Make many SAFE calls sound urgent, informal or slightly pushy (a rider who can't find the house, a school asking a parent to come
today, a son calling from a new number with no money request), so the classifier must look for real fraud demands, not tone.
Language mix as speech-to-text writes it: about 40% Hindi in Devanagari with English words left in Latin script, 35% Hinglish in
Latin script, 25% Indian English. Use Indian names, Indian banks (SBI, Bank of India, UCO, Odisha Gramya Bank), UPI, rupee amounts
and Odisha places ({DISTRICTS}). Never put the label or any explanation inside the prompt.
"""


@dataclass(frozen=True)
class Job:
    name: str
    rows: int
    prompt: str


JOBS = (Job("raksha-scam-calls", 800, SCAM_PROMPT), Job("raksha-loss-scenarios", 700, PRICE_PROMPT),
        Job("raksha-scam-calls-asr", 600, ASR_PROMPT))
ORIGINAL_JOBS = ("raksha-scam-calls", "raksha-loss-scenarios")


def estimate(api: AdaptionApi, jobs: tuple[Job, ...]) -> None:
    total = 0.0
    for job in jobs:
        body = api.invent(job.name, job.rows, job.prompt, estimate=True, idempotency_key=f"{job.name}-estimate")
        total += float(body.get("estimated_credits") or 0)
        print(f"{job.name}: rows={job.rows} estimated_credits={body.get('estimated_credits')} "
              f"available_credits={body.get('available_credits')}")
    print(f"TOTAL estimated_credits={total:g}  (nothing created; rerun with --confirm to spend)")


def run(api: AdaptionApi, jobs: tuple[Job, ...]) -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    started = {job.name: api.invent(job.name, job.rows, job.prompt, estimate=False, idempotency_key=job.name)["id"]
               for job in jobs}
    for name, dataset_id in started.items():
        print(f"started {name}: dataset_id={dataset_id}")
    fetch(api, started)


def fetch(api: AdaptionApi, started: dict[str, str]) -> None:
    """Wait for already-created datasets and download them; spends nothing. Skips ones already on disk."""
    for name, dataset_id in started.items():
        meta_path = RAW_DIR / f"{name}.meta.json"
        if meta_path.exists() and json.loads(meta_path.read_text())["dataset_id"] == dataset_id:
            print(f"{name}: already downloaded")
            continue
        info = _wait(api, dataset_id, name)
        if info["status"] != "succeeded":
            raise SystemExit(f"{name} failed: {info.get('error_data')}")
        (RAW_DIR / f"{name}.jsonl").write_text(api.download_dataset(dataset_id, "jsonl"), encoding="utf-8")
        meta = {"dataset_id": dataset_id, "row_count": info.get("row_count")}
        (RAW_DIR / f"{name}.meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
        print(f"downloaded {name}: rows={info.get('row_count')} -> {RAW_DIR / (name + '.jsonl')}")


def _wait(api: AdaptionApi, dataset_id: str, name: str) -> dict:
    while True:
        try:
            info = api.get_dataset(dataset_id)
        except httpx.TransportError as exc:
            print(f"{name}: network error ({type(exc).__name__}), retrying")
            time.sleep(POLL_SECONDS)
            continue
        progress = info.get("progress") or {}
        print(f"{name}: status={info['status']} {progress.get('percent', '?')}%")
        if info["status"] in DONE:
            return info
        time.sleep(POLL_SECONDS)


def grades(api: AdaptionApi) -> None:
    """Record Adaption's quality grade for each downloaded dataset (read-only, spends nothing)."""
    out = {}
    for meta_path in sorted(RAW_DIR.glob("*.meta.json")):
        dataset_id = json.loads(meta_path.read_text())["dataset_id"]
        quality = api.get_evaluation(dataset_id).get("quality") or {}
        out[meta_path.name.removesuffix(".meta.json")] = {"dataset_id": dataset_id, **quality}
    GRADES_PATH.parent.mkdir(parents=True, exist_ok=True)
    GRADES_PATH.write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(out, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--confirm", action="store_true", help="actually create the datasets (spends credits)")
    parser.add_argument("--resume", nargs="+", metavar="NAME=DATASET_ID",
                        help="wait for and download datasets that already exist (spends nothing)")
    parser.add_argument("--grades", action="store_true", help="record Adaption quality grades (spends nothing)")
    parser.add_argument("--job", choices=[job.name for job in JOBS], help="only this dataset")
    args = parser.parse_args()
    jobs = tuple(j for j in JOBS if j.name == args.job) if args.job else tuple(j for j in JOBS if j.name in ORIGINAL_JOBS)
    api = AdaptionApi(AdaptionSettings())  # type: ignore[call-arg]
    try:
        if args.grades:
            grades(api)
        elif args.resume:
            RAW_DIR.mkdir(parents=True, exist_ok=True)
            fetch(api, dict(item.split("=", 1) for item in args.resume))
        elif args.confirm:
            run(api, jobs)
        else:
            estimate(api, jobs)
    finally:
        api.close()


if __name__ == "__main__":
    main()
