# Kavach

**Some voices lie. Kavach hears them — and turns family safety into automatic income protection.**

Kavach is a voice-first financial & cyber-safety platform built for Indian households (Hindi & English). It unifies real-time scam call detection, **1930 Golden-Hour cyber-fraud rescue**, and **parametric Delhi-NCR weather/AQI income cover** inside one shared family wallet.

---

## Core Features

1. **Voice-First Scam Shield (`/shield`)**
   - Record live microphone audio, upload call `.wav`/`.mp3` clips, or paste suspicious SMS/WhatsApp messages in Hindi, Hinglish, or English.
   - Server-side **Gnani Prisma v3.0 STT** (`indic-auto`) transcribes recordings; negation-aware scam rules highlight exact red-flag spans inline across 8 Indian fraud taxonomies (*Digital Arrest*, *Fake KYC / OTP*, *Courier / Customs*, *UPI Collect*, *Job/Task Fraud*, etc.).
   - Speaks alerts aloud via **Gnani Vachana TTS** (`timbre-v3.0`) with browser `SpeechSynthesis` fallback.

2. **1930 Golden-Hour Rescue (`/rescue`)**
   - Tracks the critical 60-minute **CFCFRMS** bank-freeze window after a scam transfer.
   - Validates NPCI/RBI **UTR reference lengths** (`UPI/IMPS = 12`, `NEFT = 16`, `RTGS = 22` digits), performs on-device **PII masking**, and exports a 1-click complaint packet for `1930` / `cybercrime.gov.in`.

3. **Safety-Score Flywheel & Parametric Weather Cover (`/cover`)**
   - Every verified scam caught on **Scam Shield** raises the family's **Safety Score** (+5 pts), lowering weekly insurance premiums by **5%–20%**.
   - Natural-language quoting in English, Hinglish, or Hindi (*"10000 heatwave cover, I earn 4000 a week"* or *"दस हज़ार गर्मी कवर, कमाई चार हज़ार"*) with underwriting guards (`OVER_INSURED`, `UNAFFORDABLE`, `EVENT_IMMINENT`).
   - Live **Open-Meteo** Air Quality & Weather readings (`Severe AQI ≥ 400`, `Heatwave ≥ 43°C`, `Heavy Rain ≥ 65 mm`) plus an interactive **Weather Lab** for live trigger checks and instant wallet payouts.

4. **Shared Family Wallet & Ledger (`/wallet`, `/family`)**
   - Persistent JSON + browser storage ledger tracking family members (`Earner` & `Elder`), wallet top-ups, premiums, and spoken payout notices.

---

## Tech Stack

- **Frontend & API Routes:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4
- **Voice AI:** Gnani.ai Prisma v3.0 STT + Vachana timbre-v3.0 TTS (with Web Speech API fallback)
- **Weather Oracle:** Open-Meteo Forecast & Air Quality APIs
- **Testing:** Vitest, Testing Library, ESLint, `tsc` (`22` suites, `125` passing tests)

---

## Quick Start (Frontend Standalone Mode)

```bash
cd frontend
cp .env.example .env.local   # Add optional GNANI_API_KEY in .env.local
pnpm install
pnpm dev
```

Open **`http://localhost:3000`** (sign in with any 10-digit demo number such as `9999999999` and demo OTP `1234`, or explore the landing story at `/`).

### Demo Call Clips & Pitch Deck
- Synthesized Hindi & English call `.wav` clips for testing `/shield` are included in [`demo/calls/`](demo/calls).
- Interactive 6-slide pitch deck is included at [`demo/Kavach_Pitch_Deck.html`](demo/Kavach_Pitch_Deck.html) (and served at `/deck/index.html`).

---

## Run Tests

```bash
cd frontend
pnpm typecheck
pnpm lint
pnpm test
```

---

## Open-Source Attributions

- Scam pattern taxonomies, PII masking, and 1930 NCRP complaint utilities incorporate MIT-licensed components (`Copyright (c) 2026 Prabal Patra`).
- Built upon the MIT-licensed open-source foundation. See [`LICENSE`](LICENSE).
