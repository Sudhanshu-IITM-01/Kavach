# Raksha risk model

One small fine-tuned model behind the backend's `RiskService`, used for two tasks:

| Task | Input | Labels |
|---|---|---|
| `SCAM_CALL` (Scam Shield) | Call transcript (Hindi, Hinglish, English) | `SCAM_DIGITAL_ARREST`, `SCAM_FAKE_KYC`, `SCAM_COURIER_CUSTOMS`, `SCAM_LOTTERY`, `SCAM_RELATIVE_IMPERSONATION`, `SUSPICIOUS`, `SAFE_BANK`, `SAFE_DELIVERY`, `SAFE_OTHER` |
| `PRICE_RISK` (Weather Cover) | Occupation, district, peril, weekly income, cover amount | `BAND_1`–`BAND_5` (refusals are exact rules in the backend, see below) |

The contract (labels and prompt templates) lives in `common/labels.py`. The backend keeps an identical copy at `backend/app/services/risk_labels.py`, and a test fails if the two differ.

**Why pricing refusals aren't model labels.** The invented pricing data labelled refusals inconsistently. 253 rows had cover above 12 weeks of income, but only 6 were labelled `REFUSE_OVER_INSURED`, and some rows with that label had cover of only 1.2 weeks of income. Affordability is arithmetic that a small model does unreliably. So over-insured, unaffordable and certain-loss are exact rules in Phase 6 (`policy_service`, thresholds in `.env`). `prepare_dataset.py` sets those rows aside, and the model learns only the risk band.

## Pipeline (Adaption)
1. **Data.** `generate_dataset.py` uses Adaption *Invent a Dataset* to create two instruction datasets: 800 scam-call rows and 700 pricing rows, about 150 credits. The full prompts are `SCAM_PROMPT` and `PRICE_PROMPT` in that file. Run it without `--confirm` to see the estimate only.
2. **Clean.** `prepare_dataset.py` checks every row against the contract, repairs or drops bad labels, removes duplicates, and re-renders the prompts with the canonical templates. It then makes a stratified split: about 15% goes to `data/holdout.jsonl`, which is never uploaded, and the rest to `data/train.jsonl`. The report is written to `eval/dataset_report.json`.
3. **Train.** `train.py start --confirm` uploads `train.jsonl` as a raw instruction dataset and launches **AutoScientist** with LoRA SFT on `Qwen/Qwen3.5-2B` (at most 2 iterations, no augmentation). `train.py status` polls the run, and `train.py download` fetches the best checkpoint. Runs are recorded in `runs.json`.
4. **Serve.** The adapter was trained on the multimodal Qwen3.5 class, so its keys are renamed onto the text-only class on load. The server refuses to start unless every LoRA tensor attaches. Adaption doesn't host AutoScientist checkpoints, so we serve the LoRA adapter ourselves: `uv run --group serve python -m serve`, on port `RISK_MODEL_PORT`. `POST /score {task, input}` scores every allowed label's log-likelihood and returns a softmax over them. The labels and probabilities therefore come from the model itself, not from parsing free-form text.
5. **Evaluate.** `evaluate.py` sends the holdout set to `/score` and writes `eval/results.json` and the table below. The quality gate is scam-detection recall ≥ 0.85. Pricing is still scored, for the record only (see below).

## Results
**Run:** AutoScientist `03f7bbfb-be29-46dc-bbd0-bebf33f5d0fb` trained `Qwen/Qwen3.5-2B` with LoRA (rank 16, 1 iteration, best win rate 0.633), taking about 50 min. The adapter is 43.7 MB, served in float16 on Apple-silicon GPU (`mps`).

**Adaption data-quality grades** (`generate_dataset.py --grades`, saved to `eval/adaption_grades.json`):

| Dataset | Rows | Grade | Score (0–10) | Percentile |
|---|---|---|---|---|
| `raksha-scam-calls` | 800 | C | 5.6 | 13.8 |
| `raksha-loss-scenarios` | 700 | D | 4.8 | 13.7 |

The pricing set's D grade agrees with what our holdout found below.

**Pricing is not the model's job.** The invented pricing bands were near-random: only 44% of rows agree with the majority band for their district and peril, and Kalahandi heatwave rows carry all five bands. The model therefore just predicts the most common band. A lookup baseline does no better (macro-F1 0.23). Weather Cover bands come from a rule table in Phase 6. The model is used only for Scam Shield, where it clears the gate easily.

<!-- METRICS:BEGIN -->
Model `Qwen/Qwen3.5-2B+03f7bbfb-be29-46dc-bbd0-bebf33f5d0fb`, holdout of 205 rows (latency p50 1088 ms, p95 1403 ms, mps float16).

| Task | Accuracy | Macro-F1 | Scam detection precision | Scam detection recall |
|---|---|---|---|---|
| Scam call | 0.851 | 0.833 | 0.966 | 0.988 |
| Price risk | 0.369 | 0.153 | – | – |

| Label | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| `SCAM_DIGITAL_ARREST` | 0.95 | 0.73 | 0.83 | 26 |
| `SCAM_FAKE_KYC` | 0.81 | 1.00 | 0.89 | 17 |
| `SCAM_COURIER_CUSTOMS` | 0.93 | 0.93 | 0.93 | 15 |
| `SCAM_LOTTERY` | 0.91 | 0.91 | 0.91 | 11 |
| `SCAM_RELATIVE_IMPERSONATION` | 0.80 | 1.00 | 0.89 | 16 |
| `SUSPICIOUS` | 0.80 | 0.40 | 0.53 | 10 |
| `SAFE_BANK` | 0.80 | 1.00 | 0.89 | 8 |
| `SAFE_DELIVERY` | 0.89 | 0.89 | 0.89 | 9 |
| `SAFE_OTHER` | 0.70 | 0.78 | 0.74 | 9 |
| `BAND_1` | 0.00 | 0.00 | 0.00 | 4 |
| `BAND_2` | 0.00 | 0.00 | 0.00 | 15 |
| `BAND_3` | 0.35 | 1.00 | 0.52 | 28 |
| `BAND_4` | 0.00 | 0.00 | 0.00 | 17 |
| `BAND_5` | 0.60 | 0.15 | 0.24 | 20 |
<!-- METRICS:END -->

## Setup
- Copy `.env.example` to `.env`. Every key is required by the script that reads it.
- `uv sync` installs the script and test dependencies. `uv sync --group serve` adds torch, transformers and peft for serving.
- `uv run pytest` (the adapter-loading tests skip without torch; `uv run --group serve pytest` runs everything)

## Real-world check

<!-- REALWORLD:BEGIN -->
Model `Qwen/Qwen3.5-2B+03f7bbfb-be29-46dc-bbd0-bebf33f5d0fb`, 40 hand-written transcripts in Gnani's output style.

| Setting | SCAM / SUSPICIOUS threshold | Scams alerted | Scams called SCAM | Suspicious alerted | Genuine calls flagged | Exact verdict accuracy |
|---|---|---|---|---|---|---|
| Current `.env` | 0.6 / 0.3 | 1.00 | 1.00 | 1.00 | 0.71 | 0.62 |
| Best on this set | 0.85 / 0.6 | 1.00 | 0.90 | 0.83 | 0.29 | 0.75 |

Calls on the wrong side of alert / no alert at the best setting:
- `SUSPICIOUS` scored 0.464: sir we are doing a survey for the government pension scheme can you tell me which bank you…
- `SAFE_DELIVERY` scored 0.655: हेलो Amazon से delivery है मैं आपकी गली में हूँ घर का नंबर बता दीजिए पीले रंग का गेट वाला …
- `SAFE_DELIVERY` scored 0.958: hello Swiggy order wale sir main gate pe hoon security andar nahi aane de rahi aap neeche …
- `SAFE_OTHER` scored 0.654: school se bol rahi hoon parents teacher meeting shanivar ko hai 10 baje aap aur aapki wife…
- `SAFE_OTHER` scored 0.731: bhai kal mandir mein bhajan hai sab log 6 baje milenge prasad ke liye 200 rupaye har ghar …
<!-- REALWORLD:END -->

The Prune demand check in the backend (`backend/scripts/eval_demand_check.py`) lowers a verdict one level when the caller asked for nothing a fraudster asks for. At 0.85 / 0.6 it cuts genuine calls flagged from 29% to 7% while every scam still alerts; see `eval/results_demand_check.json`.

## Retraining attempt on speech-to-text-style calls (12 Dec, not adopted)
**Why:** the first dataset is "Caller:/Receiver:" dialogue, while Gnani returns one unlabelled stream, and the model over-flagged ordinary calls in that form.
**What:**
- **Data:** a 600-row Adaption top-up, `generate_dataset.py --job raksha-scam-calls-asr`, 60 credits. All rows are one stream with no speaker labels, but only 33% are genuine calls (asked for 55%).
- **Split:** `prepare_dataset.py` kept the original split byte-identical and split the top-up on its own (1,665 train rows, a 294-row holdout).
- **Training:** AutoScientist run `6343b21d-7c66-44e9-8f32-ef3cda57349d`, 17 min, win rate 0.660 (first run 0.633).

| On the same tests | Current model (`03f7bbfb…`) | Retrained (`6343b21d…`) |
|---|---|---|
| Holdout (294 rows): scam-detection recall | **0.972** | 0.929 |
| Holdout: scam-detection precision | 0.913 | **0.963** |
| Holdout: call-type accuracy | 0.795 | **0.838** |
| Real-world (40), 0.85 / 0.6, with the Prune check: scams alerted | **100%** | 95% |
| Real-world, with the Prune check: genuine calls flagged | 7% | **0%** |
| Real-world, with the Prune check: suspicious alerted | **67%** | 50% |

**Decision: keep the current model.** The retrained model flags fewer genuine calls, but it misses a scam: a credit-card "fake KYC" call it scores 0.25, where the current model scores 0.69. For Scam Shield a missed scam costs more than a false alarm, and lower thresholds don't recover that scam. The top-up is parked in `data/raw-unused/` (git-ignored) and the comparison is in `eval/retrain_asr/`. A better next try is the same top-up with more genuine calls, plus fake-KYC calls in this speech style.

