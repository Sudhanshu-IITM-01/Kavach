# Raksha — Implementation Plan (HackOdisha 6.0)

## Context
HackOdisha 6.0 is a 36-hour online hackathon. It ends **Sun 13 Dec 2026, 12:00 PM IST**.
**Raksha** is a voice-first financial safety net for vulnerable Odisha families. It has three features:
1. **Scam Shield**: analyses a suspicious call recording and gives a spoken warning in Odia or Hindi.
2. **Weather Cover**: quotes voice micro-insurance and pays out automatically when a weather trigger fires (simulated wallet).
3. **Scam-Loss Cover (lite)**: fraud-loss cover whose premium is discounted by the family's safety score.

It targets these prize tracks: **Open, Gnani, Adaption, Prune, ArgosX, Graphify**.
This is a new repo at `~/Desktop/raksha`. The first commit copies this plan to `plan.md` in the repo root.

**Scope.** Must ship: Scam Shield end-to-end, and Weather Cover (quote → simulated trigger → spoken payout). Ships light: Scam-Loss Cover, as a pricing rule only. Cut: live call monitoring, real payments, and OTP on every login (OTP is used once, at signup; daily login is phone + PIN, see Authentication).

## Engineering rules (apply to every file)
- **Layers:** Routes → Controllers → Services → Repositories → DB. Routes and UI contain no business logic.
- **No cache** anywhere: no in-memory memoisation, no HTTP cache, no Redis.
- **No fallback implementations and no hardcoded configurable values.** All config comes from `.env`, validated at startup with pydantic-settings. A missing value means startup fails.
- Secrets live only in `.env`. `.env.example` is committed.
- Typed everywhere: Pydantic schemas on the backend, TypeScript interfaces on the frontend.
- Structured JSON logs. Every request logs a request_id, route, status and latency. External calls (Gnani, Prune, Adaption, Open-Meteo) log their latency and outcome, never secrets or raw audio.
- Every error goes through a central error handler and the error-code catalogue below. `RAKSHA_INTERNAL_ERROR` is the general code for unknown errors.
- Every endpoint, service and repository has automated tests (pytest backend, Vitest frontend).
- **No file over 400 lines.**
- Every list endpoint is paginated. Every list in the UI uses inner scrolling inside a fixed-height panel.
- Commit locally after each change. Never push without asking. No Co-Authored-By trailer.

## UI theme: "Dusk Dune" media kit (taken from the reference image)
The palette, type and feel are taken from the reference image: a dusk sky going from teal to ember, an orange dune and a charcoal ground. It's a theme only: no copying of the reference's logo, name, photo or layout.

**Colour tokens** (single source of truth: `frontend/styles/tokens.css`, mapped into `tailwind.config.ts`)
| Token | Hex | Sampled from | Use |
|---|---|---|---|
| `--ink-950` | `#0E0E0E` | Bottom ground, logo-strip background | App background |
| `--ink-900` | `#151413` | Lower dune shadow | Page sections, cards |
| `--ink-850` | `#1C1B1A` | Nav bar fill | Raised surfaces, nav, modals |
| `--ink-800` | `#2A2A2A` | "Book a demo" button, active nav pill | Secondary buttons, active tabs |
| `--line-700` | `#2E2D2B` | Logo-strip dividers | Borders, dividers, table lines |
| `--dusk-teal-700` | `#2B3A3C` | Top of the sky | Header gradient start, info panels |
| `--dusk-teal-500` | `#4A5A58` | Upper-middle sky | Muted info and accents |
| `--haze-400` | `#B8826A` | Horizon haze | Subtle highlights, gradient middle |
| `--ember-500` | `#E0612B` | Logo mark, lit dune crest | **Primary accent**: primary CTA, focus ring, links |
| `--ember-600` | `#C2501F` | Dune mid-tone | Hover state of the accent |
| `--ember-300` | `#F08A55` | Brightest dune highlight | Accent on dark only: badges, charts |
| `--text-100` | `#EDEDEA` | Pixel headline | Primary text |
| `--text-300` | `#B9B7B2` | Sub-headline | Secondary text |
| `--text-500` | `#7C7A75` | Logo-strip marks | Muted text, placeholders |

**Status colours** (tuned to the palette; meaning only, never decoration)
- `--safe-500 #5FA37A`: not a scam, policy active
- `--warn-500 #E0A43B`: suspicious
- `--danger-500 #D9473A`: scam detected
- `--info-500 #6E8C8A`: neutral info

**Typography**
- Display: a pixel monospace font such as **"Departure Mono"** or **"Geist Pixel"**, loaded through `next/font/local`. Uppercase, letter-spacing `0.04em`, for H1 and H2 and big verdict words ("SCAM", "SAFE").
- Body and UI: **Inter**, via `next/font/google`. 16px base, line-height 1.5.
- Odia and Hindi: **Noto Sans Oriya** and **Noto Sans Devanagari**, so regional text renders properly.

**Shape and feel**
- Radius: 2px everywhere, for the square, technical look.
- Borders: 1px `--line-700`.
- Panels have no shadows; depth comes from the `ink-*` surface steps.
- **Hero background:** CSS gradient `linear-gradient(180deg, #2B3A3C 0%, #4A5A58 25%, #B8826A 45%, #E0612B 62%, #151413 85%)`, with an SVG dune-curve mask and a 4% film-grain noise overlay (`/public/grain.png`, an image we generate).
- Nav: a segmented pill group on `--ink-850`, with the active item on `--ink-800`.
- Primary button: `--ember-500` background with `--ink-950` text. Secondary button: `--ink-800` with `--text-100`, like "Book a demo".
- Accessibility: body text on `ink-950` at least 7:1; ember on ink at least 4.5:1, so it's used for large text and buttons only; visible ember focus ring.

**Media-kit deliverables**
- `frontend/styles/tokens.css`: colour, type, spacing and radius CSS variables.
- `frontend/tailwind.config.ts`: maps the tokens to Tailwind colours and fonts. No raw hex values anywhere else in the code.
- `frontend/app/media-kit/page.tsx`: a living style guide (swatches with hex, the type scale, buttons, verdict cards, list panels), also used in the README and demo video.
- `docs/media-kit.md`: the same palette table plus usage rules, to show judges.
- Logo: a simple ember shield-and-wave mark as SVG in `public/logo.svg`, an original design.

## Tech stack
- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2 + Alembic, PostgreSQL, httpx, structlog, pytest.
- **Frontend:** Next.js (App Router) + TypeScript, Zustand for state, Tailwind, Vitest + Testing Library.
- **External services:**
  - Gnani: Prisma speech-to-text, Vachana text-to-speech.
  - Prune: unified LLM gateway.
  - Adaption: dataset generation and a fine-tuned risk model, called through its inference API.
  - Open-Meteo: weather data.
  - ArgosX: security scan.
  - Graphify: repo connection.

## Architecture
```
Next.js UI ──REST──▶ FastAPI
  routes/ → controllers/ → services/ → repositories/ → Postgres
                              │
                              └── clients/ (gnani, prune, adaption, weather): thin typed HTTP adapters
```
- `clients/` wrap external APIs only. All decisions happen in `services/`.
- One **RiskService** calls the Adaption model for both scam scoring and premium pricing.
- **SafetyScoreService** turns caught scams into a family score. **PricingService** applies the score as a discount to the Scam-Loss and Weather premiums.
- **TriggerService** compares Open-Meteo readings, or a simulated event in demo mode, against each policy's threshold. When a threshold is met it creates a payout, credits the wallet and generates spoken payout audio.

## Authentication: phone verified by OTP, then phone + PIN with JWT
**Phone verification uses Firebase Phone Auth.** On the Blaze plan, the first 10 SMS each day are free, and Firebase test numbers (fixed codes, no SMS sent) are free for development and tests. A Cloud Billing account must be linked to the Firebase project; **the user does this step themselves**.

Signup flow:
1. **Verify the phone.** The frontend uses the Firebase JS SDK with an invisible reCAPTCHA to send the OTP. The user enters the code, and Firebase returns an ID token.
2. **Register.** `POST /auth/register` with `{firebase_id_token, name, pin}`. The backend checks the token with `firebase-admin`, takes the verified phone number from the token (never from the client body), stores a bcrypt hash of the PIN, and creates the user with `phone_verified=true`.
3. **Log in.** `POST /auth/login` with `{phone, pin}` returns an access JWT and a refresh token. There's no OTP on login, which keeps it cheap and easy for elderly users.
4. **Protect requests.** `auth` middleware decodes the access JWT. `OwnershipService` checks the user belongs to the family being accessed.
5. **Lock out guessing.** Failed PIN attempts are counted in the database (no cache). After `PIN_MAX_ATTEMPTS` failures the account is locked until `PIN_LOCK_MINUTES` pass.
6. **Refresh tokens** are stored only as hashes. A refresh call rotates the token. Logout revokes it.

**Auth files:**
- `app/routes/auth.py`
- `app/controllers/auth_controller.py`
- `app/services/auth_service.py`
- `app/services/token_service.py`
- `app/services/phone_verification_service.py`
- `app/services/ownership_service.py`
- `app/clients/firebase_client.py`
- `app/repositories/user_repository.py`
- `app/repositories/refresh_token_repository.py`
- `app/middleware/auth.py`
- `app/schemas/auth.py`
- Frontend: `app/(auth)/signup/page.tsx`, `app/(auth)/login/page.tsx`, `lib/firebase.ts`, `store/authStore.ts`, `components/OtpInput.tsx`, `components/PinInput.tsx`

## Database tables (all new)
| Table | Key columns |
|---|---|
| `users` | id, phone (unique), name, pin_hash, phone_verified, firebase_uid, failed_pin_attempts, locked_until, family_id FK, created_at |
| `refresh_tokens` | id, user_id FK, token_hash, expires_at, revoked_at, created_at |
| `families` | id, name, district, preferred_language, safety_score, created_at |
| `members` | id, family_id FK, name, phone, role (elder/earner), occupation, created_at |
| `call_analyses` | id, member_id FK, audio_path, transcript, language, scam_probability, scam_type, red_flags (JSONB), verdict, tts_audio_path, created_at |
| `scam_reports` | id, call_analysis_id FK, complaint_text, status (draft/filed), created_at |
| `policies` | id, member_id FK, type (weather/scam_loss), peril, coverage_amount, weekly_premium, discount_pct, trigger_threshold (JSONB), status (quoted/active/paid/expired), refusal_reason, created_at |
| `trigger_events` | id, peril, district, source (open_meteo/simulated), reading (JSONB), occurred_at |
| `payouts` | id, policy_id FK, trigger_event_id FK, amount, tts_audio_path, created_at |
| `wallet_transactions` | id, family_id FK, type (premium/payout), amount, reference_id, created_at |

The first migration is `alembic/versions/0001_initial.py`. A seed script creates demo families.

## API endpoints (all new, prefix `/api/v1`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness and DB check (public) |
| POST | `/auth/register` | Firebase ID token, name and PIN → create a verified user (public) |
| POST | `/auth/login` | Phone and PIN → access and refresh tokens (public, with lockout) |
| POST | `/auth/refresh` | Rotate the refresh token |
| POST | `/auth/logout` | Revoke the refresh token |
| GET | `/auth/me` | Current user and family |
| POST | `/families` | Create a family (demo onboarding) |
| GET | `/families/{id}` | Family with safety score and wallet balance |
| GET | `/families/{id}/members?page&page_size` | Paginated members |
| POST | `/members` | Add a member |
| POST | `/calls/analyze` | Upload audio (multipart) → transcript, verdict, red flags, TTS audio |
| GET | `/calls?member_id&page&page_size` | Paginated call history |
| GET | `/calls/{id}` | One analysis |
| POST | `/calls/{id}/report` | Generate a 1930/cybercrime complaint draft |
| POST | `/policies/quote` | Voice or text request → quote or refusal, with spoken audio |
| POST | `/policies/{id}/activate` | Accept a quote and debit the premium from the wallet |
| GET | `/policies?family_id&status&page&page_size` | Paginated policies |
| POST | `/triggers/simulate` | Demo: inject a weather event and evaluate triggers |
| POST | `/triggers/evaluate` | Pull Open-Meteo for a district and evaluate triggers |
| GET | `/payouts?family_id&page&page_size` | Paginated payouts |
| GET | `/wallet/{family_id}/transactions?page&page_size` | Paginated ledger |
| GET | `/audio/{file_id}` | Stream generated TTS or uploaded audio |

**Pagination contract:**
- Request: `page` defaults to 1. `page_size` defaults to `PAGE_SIZE_DEFAULT` and is capped at `PAGE_SIZE_MAX`; both come from `.env`.
- Response: `{items, page, page_size, total, total_pages}`.

## Error-code catalogue (`app/core/errors.py`)
Response shape: `{ "error": { "code", "message", "request_id" } }`.

| Code | HTTP | Message |
|---|---|---|
| `VALIDATION_ERROR` | 422 | Request data is invalid |
| `AUDIO_MISSING` | 400 | No audio file was uploaded |
| `AUDIO_UNSUPPORTED_FORMAT` | 415 | Audio format not supported |
| `AUDIO_TOO_LARGE` | 413 | Audio exceeds the allowed size |
| `AUDIO_TOO_LONG` | 413 | Audio is longer than the allowed duration |
| `AUDIO_NO_SPEECH` | 422 | No speech was found in the recording |
| `QUOTE_INPUT_MISSING` | 400 | Send either a voice recording or text, not both |
| `QUOTE_DETAILS_MISSING` | 422 | Please say what to insure against, the cover amount and your weekly income |
| `WALLET_TOPUP_TOO_LARGE` | 422 | This top-up is larger than allowed |
| `TRIGGER_SIMULATION_DISABLED` | 403 | Weather simulation is turned off |
| `TRIGGER_UNKNOWN_AREA` | 422 | This district or peril is not covered |
| `FAMILY_NOT_FOUND` / `MEMBER_NOT_FOUND` / `CALL_NOT_FOUND` / `POLICY_NOT_FOUND` / `AUDIO_NOT_FOUND` | 404 | The requested resource was not found |
| `AUTH_PHONE_NOT_VERIFIED` | 401 | Phone verification failed or expired |
| `AUTH_INVALID_CREDENTIALS` | 401 | Incorrect phone number or PIN |
| `AUTH_TOKEN_MISSING` / `AUTH_TOKEN_INVALID` / `AUTH_TOKEN_EXPIRED` | 401 | Please log in again |
| `AUTH_FORBIDDEN` | 403 | You do not have access to this resource |
| `AUTH_PHONE_TAKEN` | 409 | This phone number is already registered |
| `AUTH_ACCOUNT_LOCKED` | 423 | Too many wrong PINs. Try again later. |
| `AUTH_PROVIDER_ERROR` | 502 | Phone verification service failed |
| `POLICY_INVALID_STATE` | 409 | The policy cannot change from its current status |
| `INSUFFICIENT_WALLET_BALANCE` | 409 | The wallet balance is too low for this premium |
| `QUOTE_REFUSED` | 200 (as a result) | Returned in the body with a refusal_reason; not an error |
| `STT_PROVIDER_ERROR` | 502 | Speech recognition failed |
| `TTS_PROVIDER_ERROR` | 502 | Voice generation failed |
| `LLM_PROVIDER_ERROR` | 502 | The AI gateway failed |
| `RISK_MODEL_ERROR` | 502 | Risk model failed |
| `WEATHER_PROVIDER_ERROR` | 502 | Weather data is unavailable |
| `PROVIDER_TIMEOUT` | 504 | An external service timed out |
| `RAKSHA_INTERNAL_ERROR` | 500 | Something went wrong. Please try again. (the general code for any unknown error) |

The frontend maps each `code` to a toast message, and unknown codes show the general message.

## Files to create
**Backend (`backend/`)**
- `app/main.py`: app factory, middleware, routers.
- `app/core/`:
  - `config.py`: pydantic-settings, every env var.
  - `logging.py`
  - `errors.py`: AppError and the code catalogue.
  - `error_handlers.py`
  - `pagination.py`
  - `database.py`
- `app/middleware/`: `request_id.py`, `request_logging.py`.
- `app/routes/`: `health.py`, `families.py`, `members.py`, `calls.py`, `policies.py`, `triggers.py`, `payouts.py`, `wallet.py`, `audio.py`.
- `app/controllers/`: one per route module (e.g. `calls_controller.py`, `policies_controller.py`).
- `app/services/`:
  - `scam_shield_service.py`
  - `risk_service.py`
  - `pricing_service.py`
  - `safety_score_service.py`
  - `policy_service.py`
  - `trigger_service.py`
  - `payout_service.py`
  - `wallet_service.py`
  - `voice_service.py`
  - `complaint_service.py`
  - `audio_storage_service.py`
- `app/repositories/`: one per table (e.g. `call_analysis_repository.py`, `policy_repository.py`).
- `app/models/`: SQLAlchemy models, one file per table.
- `app/schemas/`: Pydantic request and response models per domain.
- `app/clients/`: `gnani_client.py`, `prune_client.py`, `adaption_client.py`, `weather_client.py`.
- `alembic/` with `versions/0001_initial.py`, and `scripts/seed_demo.py`.
- `tests/`: `unit/` (services, with clients mocked), `integration/` (routes against a test Postgres), `conftest.py`.
- `.env.example`, `pyproject.toml`.

**Model and data (`ml/`)**
- `ml/generate_dataset.py`: Adaption "Invent a Dataset" for scam transcripts and loss scenarios.
- `ml/train.py`: launch the fine-tune.
- `ml/evaluate.py`
- `ml/README.md`

**Frontend (`frontend/`)**
- `app/`:
  - `layout.tsx`
  - `page.tsx`: dashboard.
  - `scam-shield/page.tsx`
  - `cover/page.tsx`
  - `wallet/page.tsx`
- `components/`:
  - `AudioRecorder.tsx`
  - `VerdictCard.tsx`
  - `RedFlagList.tsx`
  - `QuoteCard.tsx`
  - `PolicyList.tsx`
  - `PayoutFeed.tsx`
  - `TransactionList.tsx`
  - `Paginator.tsx`
  - `ScrollPanel.tsx`: fixed-height inner scrolling.
  - `ErrorToast.tsx`
- `lib/`:
  - `apiClient.ts`: typed fetch with error-code mapping and no caching (`cache: 'no-store'`).
  - `errorMessages.ts`
  - `config.ts`: reads `NEXT_PUBLIC_*` env and throws if missing.
- `types/`: `api.ts`, `domain.ts`.
- `store/`: `familyStore.ts`, `uiStore.ts` (Zustand).
- `__tests__/` for components and the API client.
- `.env.example`

**Root:** `plan.md`, `README.md` (architecture diagram, how each track is used), `docker-compose.yml` (Postgres), `.gitignore`.

## `.env` keys (no defaults in code)
- Database: `DATABASE_URL`
- Gnani: `GNANI_API_KEY`, `GNANI_BASE_URL`, `GNANI_STT_MODEL`, `GNANI_STT_LANGUAGES`, `GNANI_TTS_MODEL`, `GNANI_TTS_VOICE`
- Prune: `PRUNE_API_KEY`, `PRUNE_BASE_URL`, `PRUNE_MODEL`
- Adaption (ml scripts only, `ml/.env`): `ADAPTION_API_KEY`, `ADAPTION_BASE_URL`, `ADAPTION_TIMEOUT_SECONDS`, `RISK_BASE_MODEL`, `RISK_ADAPTER_DIR`, `RISK_MODEL_PORT`
- Risk model (backend): `RISK_MODEL_BASE_URL`, `PROVIDER_TIMEOUT_SECONDS`
- Weather: `OPEN_METEO_BASE_URL`
- Weather Cover: `PRICING_CONFIG_PATH` (rule table, `backend/config/pricing.json`), `SAFETY_DISCOUNT_PCT_PER_POINT`, `MAX_COVER_WEEKS_OF_INCOME`, `MAX_PREMIUM_PCT_OF_INCOME`, `IMMINENT_FORECAST_DAYS`, `POLICY_TERM_DAYS`, `WALLET_TOPUP_MAX`, `TRIGGER_SIMULATION_ENABLED` (false in production)
- Pagination: `PAGE_SIZE_DEFAULT`, `PAGE_SIZE_MAX`
- Audio: `AUDIO_MAX_BYTES`, `AUDIO_ALLOWED_TYPES`, `AUDIO_STORAGE_DIR`, `AUDIO_RETENTION_DAYS`, `AUDIO_MAX_SECONDS`, `STT_CHUNK_SECONDS` (≤ 30, Gnani's per-request limit), `FFMPEG_PATH`
- Scam Shield: `SCAM_THRESHOLD`, `SUSPICIOUS_THRESHOLD` (verdict from total scam probability), `SAFETY_SCORE_PER_SCAM`, `SAFETY_SCORE_MAX`
- Timeouts: `PROVIDER_TIMEOUT_SECONDS`
- Pricing: `SAFETY_DISCOUNT_MAX_PCT`
- App: `LOG_LEVEL`, `CORS_ORIGINS`
- Auth: `JWT_SECRET`, `JWT_ALGORITHM`, `JWT_ACCESS_TTL_MINUTES`, `JWT_REFRESH_TTL_DAYS`, `PIN_MIN_LENGTH`, `PIN_MAX_LENGTH`, `PIN_MAX_ATTEMPTS`, `PIN_LOCK_MINUTES`, `BCRYPT_ROUNDS`
- Refresh cookie: `REFRESH_COOKIE_NAME`, `REFRESH_COOKIE_SECURE`, `REFRESH_COOKIE_SAMESITE` (local: false + lax; cross-site deploy: true + none)
- Firebase: `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_PATH`
- Seed script only: `SEED_DEMO_PHONE`, `SEED_DEMO_PIN`, `SEED_DEMO_WALLET_BALANCE`
- Frontend Firebase: `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`
- Frontend: `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_PHONE_COUNTRY_CODE`, `NEXT_PUBLIC_PIN_MIN_LENGTH`, `NEXT_PUBLIC_PIN_MAX_LENGTH`

## Timeline (Sat 12 Dec → Sun 13 Dec, 11 AM)
1. **First 2 hours:**
   - Get the API keys and confirm Gnani's Odia speech-to-text and text-to-speech work.
   - Scaffold the repo, config, errors, logging and middleware, the DB migration and the health check.
   - Connect Graphify. Create the Devfolio project draft.
2. **Midday:** Scam Shield pipeline: upload → Gnani STT → Adaption risk model → Prune explanation → Gnani TTS. Start Adaption dataset generation and training in parallel.
3. **Afternoon:** Weather Cover: quote service, pricing, policy activation, wallet, trigger evaluation and payout with TTS.
4. **Evening:**
   - Safety score and Scam-Loss pricing rule.
   - Frontend pages with pagination and inner scrolling.
   - Deploy.
5. **Night:** Run the ArgosX scan and fix findings. Record 3 demo calls. Seed the demo data.
6. **Sun 6–10 AM:** Bring tests to green, write the README and the demo video. **Submit by 11 AM** and select every track.

## Verification
- `pytest` passes, with every endpoint having an integration test that covers success, 404, 4xx validation and a provider error mapped to 502/504, and with `RAKSHA_INTERNAL_ERROR` tested through a forced exception.
- `npm run test` and `npm run build` pass, and `tsc` has no errors.
- A script checks that no source file exceeds 400 lines.
- Manual end-to-end run:
  1. Upload the demo scam call. Expect the scam verdict and Odia audio to play, and the safety score to increase.
  2. Request a cyclone-cover quote. Expect the discounted premium, then activate it and see the wallet debited.
  3. Call `/triggers/simulate` with a cyclone. Expect a payout and wallet credit, with the spoken notice.
- Auth end to end, using a Firebase test number:
  - Sign up with OTP and a PIN, then log in.
  - 5 wrong PINs → 423.
  - An expired access token → 401, then refresh works.
  - Accessing another family's data → 403.
  - Auth tests mock `firebase_client`.
- Paginate each list with `page_size=2` and confirm the UI panels scroll internally.
- Check the logs show request_id, latency and provider outcomes and contain no secrets.
- The ArgosX scan score is recorded in the README.

---

## Build phases (9)
Every phase ends with these four steps:
- Tests for everything added in the phase are green.
- No file exceeds 400 lines.
- A local commit (never pushed, no co-author trailer).
- A short check-in with the user.

The hour ranges are approximate times on Sat 12 Dec to Sun 13 Dec.

### Phase 0: Prerequisites before Phase 1 (about 15 minutes, done by Claude)
Local tools checked on 12 Dec:
- **Installed:** Python 3.12.13, Node 24, pnpm 10, uv 0.10, git, gh (logged in as EmmanuellDev), psql 18.
- **Local database:** Homebrew PostgreSQL 16 on **port 5435** (user `emman`, local login without a password). Databases `raksha_dev` and `raksha_test` were created on 12 Dec. The PostgreSQL 18 server on port 5432 is not used. Dev URL: `postgresql+psycopg://emman@localhost:5435/raksha_dev`, set in `.env`.
- **The Docker daemon is not running.** `docker-compose.yml` is kept only for deployment and reproducibility, not needed locally.

Work:
1. Create `~/Desktop/raksha/`, run `git init`, and add `.gitignore`. It ignores `.env`, `*.json` service-account keys, `audio_storage/`, `node_modules`, `.venv` and `__pycache__`.
2. Copy this plan into the repo as `plan.md`.
3. Create the folder skeleton: `backend/`, `frontend/`, `ml/`, `docs/`, `scripts/probes/`.
4. Probe environment: `scripts/probes/pyproject.toml`, managed with uv, with only httpx, python-dotenv and firebase-admin.
5. `scripts/probes/.env.example` listing every key Phase 1 needs, with empty values: Gnani, Prune, Adaption, Firebase, Open-Meteo base URL and probe timeout.
6. `scripts/probes/samples/README.md`, which says where the user puts two short test clips: `hindi_sample.wav` and `english_sample.wav` (Gnani has no Odia), 10–20 seconds each, recorded by the team.
7. Create the local databases `raksha_dev` and `raksha_test` in Postgres.
8. Make the first local commit. Nothing is pushed.

### Phase 1: Accounts, keys and API checks (about 1 hour; the user does the account steps)
- The user creates accounts and keys:
  - Gnani: API key, and claim the 5,000 credits.
  - Adaption: sign up through the HackOdisha referral link for the $1,250 credits.
  - Prune: API key.
  - ArgosX: account and team code HACKODISHA-6.
  - Firebase: project on the Blaze plan with billing linked, Phone Auth enabled, test numbers added, service-account JSON downloaded.
  - Graphify.
- Confirm each external API with a one-off read-only test call (`scripts/probe_*.py`):
  - Gnani speech-to-text on a Hindi clip and an English clip.
  - Gnani text-to-speech in Odia and Hindi.
  - Prune chat completion.
  - Adaption auth and the dataset API.
  - An Open-Meteo forecast for Puri or Balasore.
  - Firebase Admin token check.
- **Decide on Odia:** if Gnani's Odia speech-to-text fails, use Hindi or English for input and keep Odia for spoken output only. Record the decision in `plan.md`.
- Create the Devfolio project draft.

**Odia decision (recorded 12 Dec, from docs.gnani.ai):** Gnani's speech-to-text does **not** support Odia ("Odia and Urdu are not supported for Speech-to-Text"), and Odia does not appear in the TTS language lists.
- **Voice input and output:** Hindi and English through Gnani. Prisma v3 is given `hi-IN,en-IN` and handles callers who mix the two.
- **Odia stays in the product as on-screen text:** the verdict, warning and policy terms are translated into Odia by the Prune LLM and shown in Noto Sans Oriya.
- Spoken Odia can be added later if Gnani adds the language.

**How Phase 1 runs**
- **Accounts are created by the user.** Claude does not create accounts, enter passwords or card details, or link billing.
  - Claude can open each sign-up page in Chrome and wait while the user completes it.
  - The user pastes the keys into `scripts/probes/.env` themselves, never in chat.
  - The user saves the Firebase service-account JSON as `scripts/probes/firebase-sa.json`, which git ignores.
- **Claude writes one probe script per provider.** Each one prints PASS or FAIL, the latency and the provider's key response fields. None of them print secrets.

| Probe file | What it checks |
|---|---|
| `scripts/probes/probe_gnani_stt.py` | Transcribes `hindi_sample.wav` and `english_sample.wav`. Prints the transcripts and the language detected. |
| `scripts/probes/probe_gnani_tts.py` | Turns one Hindi sentence and one English sentence into speech. Saves `out/tts_hi-IN.wav` and `out/tts_en-IN.wav` for the user to listen to. |
| `scripts/probes/probe_prune.py` | Sends one chat completion through Prune to the configured model. Prints the reply and token usage. |
| `scripts/probes/probe_adaption.py` | Checks authentication, lists the datasets and models available, and starts a tiny 5-row "Invent a Dataset" test job. |
| `scripts/probes/probe_weather.py` | Gets the Open-Meteo forecast (wind, rain, temperature) for Puri and Balasore. |
| `scripts/probes/probe_firebase.py` | Loads the service account and confirms Firebase Admin can talk to the project. The actual phone sign-in is tested later in the Phase 3 UI. |
| `scripts/probes/run_all.py` | Runs every probe and prints a summary table. |

- **The probes are throwaway checks**, kept out of the app code, so the engineering rules apply lightly. They still read every value from `.env`, include no fallbacks and stay under 400 lines.
- **Before writing each probe,** Claude reads that provider's official docs for the real endpoints and payloads: docs.gnani.ai, Prune, docs.adaptionlabs.ai and open-meteo.com.
- **What ends Phase 1:**
  - All probes pass, or each failure has a decision written down.
  - The Odia decision is recorded in `plan.md`.
  - The user listens to the TTS output and approves the voice.
  - The results summary is committed as `docs/phase1-probe-results.md`.
- **Blockers and what to do:**
  - Gnani Odia STT fails: Hindi/English input, Odia output only.
  - Adaption is slow to give access: keep going with Phases 2 and 3, since Phase 4 runs in parallel.
  - Firebase billing isn't linked yet: Phase 3 can start, but the signup test waits for billing.

**Phase 1 result (12 Dec): all 6 probes PASS.** Prune: Bearer auth, Gemini provider (`PRUNE_MODEL=gemini-2.5-flash` then; now `gemini-3.5-flash-lite`, see Phase 8), returns Gemini-native response shape, so `prune_client` parses `candidates[].content.parts`. Gnani voice: Shivani (approved). Firebase test number +91 99999 99999 / 123456 added. Firebase project is on Spark (10 real SMS/day), enough for the demo. Details in `docs/phase1-probe-results.md`.

**Phase 1 execution plan**

Part A, done by the user. Order these by how long they take to come through:
1. **Adaption, first,** because dataset generation and training take the longest:
   - Sign up through the HackOdisha referral link in the Discord #announcements Adaption post, so the $1,250 credits apply.
   - Create an API key at https://adaptionlabs.ai/app/settings?tab=api_keys. It starts with `pt_live_`.
2. **Gnani:**
   - Sign up at https://www.gnani.ai/ (developer / Vachana console).
   - Create an API key and claim the 5,000 HackOdisha credits.
3. **Prune:**
   - Sign up at https://app.withprune.com/signup (free, no card).
   - Create a key under Connect → API Keys. It starts with `prune_`.
   - **Add at least one provider key** (OpenAI, Anthropic or Gemini) under Connect → Providers. Prune forwards requests to your provider, so without one every call fails.
4. **Firebase:**
   - Create a project at https://console.firebase.google.com, then upgrade it to **Blaze** by linking billing.
   - Authentication → Sign-in method → enable **Phone**.
   - Add a test phone number with a fixed code.
   - Project settings → Service accounts → **Generate new private key**, and save the file as `scripts/probes/firebase-sa.json`.
   - Project settings → General → add a **Web app** and keep its config (apiKey, authDomain, projectId) for Phase 3.
5. **Audio clips:**
   - Record two clips of 10–20 seconds each (under 30 seconds) acting out a fake "bank KYC" scam call.
   - Save them as `scripts/probes/samples/hindi_sample.wav` and `english_sample.wav`. M4A is fine too if you rename the file.
6. **Fill in `.env`:**
   - Paste every key into `scripts/probes/.env`, which is already created from the template.
   - Also set `FIREBASE_PROJECT_ID`.
   - **Never paste keys into chat.**
7. **Quick sign-ups:**
   - ArgosX at https://getargosx.com with team code `HACKODISHA-6`.
   - Graphify (repo connection happens in Phase 2).
   - Devfolio dashboard → **Add a project** → draft named "Raksha".

Part B, done by Claude as soon as the user says the keys are in:
1. `cd scripts/probes && uv run python run_all.py`
2. **Fix any failures without guessing values**, checking against the docs:
   - Prune: if `Authorization: Bearer` returns 401, switch to `X-Prune-Key`, and check the model id is one your provider supports.
   - Gnani: check `language_code`, the model name and that the voice name matches the model's voice list.
   - Adaption: check the estimate response and the credits shown. Also read the "Models" and "Download the model" doc pages to settle how to call a trained model.
   - Firebase: check the service-account path and project id.
3. The user listens to `out/tts_hi-IN.wav` and `out/tts_en-IN.wav` and approves a voice, or picks another one from Gnani's catalogue (`GNANI_TTS_VOICE`).
4. Update `docs/phase1-probe-results.md` with the final status and latencies. Record the settled Prune auth header, the Gnani voice and the Adaption inference route in `plan.md`.
5. Commit locally with no co-author trailer, and push only if the user asks. Then move to Phase 2.

Phase 1 is done when every probe shows PASS, or each FAIL has a written decision, and the voice has been approved.

### Phase 2: Repo scaffold and core infrastructure (about 2 hours)
- Create `~/Desktop/raksha` with `git init`, and add:
  - `plan.md`, a copy of this file
  - `README.md` skeleton
  - `.gitignore`
  - `docker-compose.yml` for Postgres
  - `.env.example` files for backend and frontend
- Backend core:
  - `core/config.py`: every env key is required, validated at startup with no defaults.
  - `core/logging.py`: structured JSON logs.
  - `core/errors.py`: the full error-code catalogue, plus `core/error_handlers.py`, with `RAKSHA_INTERNAL_ERROR` as the catch-all.
  - `core/pagination.py`
  - `core/database.py`
  - Middleware: `request_id` and `request_logging`.
  - `GET /api/v1/health`
- Database:
  - SQLAlchemy models for all 10 tables.
  - Alembic migration `0001_initial.py`.
  - `scripts/seed_demo.py` skeleton.
- Frontend scaffold:
  - Next.js + TypeScript, Tailwind, Zustand.
  - `lib/config.ts`: throws on missing env.
  - `lib/apiClient.ts`: `no-store`, typed errors.
  - `lib/errorMessages.ts`
  - `types/`
- Tooling and repo setup:
  - Linters: ruff and eslint.
  - `scripts/check_file_length.py`
  - Connect Graphify to the repo.
- Tests: config validation, the error handler mapping each code to its HTTP status, pagination maths, the health endpoint.

**Phase 2 execution plan (written 12 Dec, after Phase 1 closed; Phase 1 commits ec18aac and 405176b, no co-author trailer)**

Decisions:
- Backend is a uv project in `backend/` (Python 3.12): fastapi, uvicorn, sqlalchemy 2, psycopg[binary] 3, alembic, pydantic-settings, structlog, httpx; dev: pytest, pytest-asyncio, ruff. Sync SQLAlchemy sessions (simpler, enough for a 36h build).
- Frontend: `pnpm create next-app` in `frontend/` (App Router, TS, Tailwind, ESLint, no src dir), plus zustand, vitest, @testing-library/react, jsdom.
- Tests run against the real `raksha_test` Postgres on port 5435 (no SQLite stand-in, so no fallback). Each test runs in a rolled-back transaction.
- `backend/.env` (gitignored) and `backend/.env.test`, both with every key; `.env.example` committed. Provider keys copied from `scripts/probes/.env` by the user or by Claude with a script that never prints them.
- The models include all 10 tables now so migration 0001 is final; services come in later phases.

Steps (Claude):
1. Backend skeleton + `pyproject.toml`, `uv sync`.
2. `core/`: config (all keys required), logging (structlog JSON, secret redaction), errors (full catalogue), error_handlers (AppError, validation → VALIDATION_ERROR 422, anything else → RAKSHA_INTERNAL_ERROR 500), pagination (`PageParams`, `Page[T]`), database (engine, `get_db`).
3. Middleware: request_id (`X-Request-ID` in/out), request_logging (route, status, latency).
4. `routes/health.py` → `controllers/health_controller.py` → `services/health_service.py` → `repositories/health_repository.py` (`SELECT 1`). `main.py` app factory with CORS from env.
5. `models/` for the 10 tables (+ `base.py`, enums), Alembic init, autogenerate `0001_initial.py`, `alembic upgrade head` on raksha_dev and raksha_test.
6. `scripts/seed_demo.py` skeleton (one demo family + 2 members, idempotent by name).
7. Tests: config fails on a missing key; each AppError code → its HTTP status and body shape; unknown exception → 500 RAKSHA_INTERNAL_ERROR with request_id; pagination maths (total_pages, page_size cap, page < 1 → 422); `/health` 200 with DB ok; migration creates all 10 tables.
8. Frontend: create-next-app, `lib/config.ts` (throws on missing `NEXT_PUBLIC_*`), `lib/apiClient.ts` (`cache: 'no-store'`, parses `{error:{code,message,request_id}}` into `ApiError`), `lib/errorMessages.ts` (every code + general fallback message for unknown codes — the catalogue's RAKSHA_INTERNAL_ERROR text, not a fallback implementation), `types/api.ts` (`Page<T>`, `ApiErrorBody`), Vitest tests for apiClient and config.
9. `scripts/check_file_length.py` (fails on any tracked source file > 400 lines), `docker-compose.yml` (Postgres 16, for deploy), root `README.md` skeleton.
10. Run: `uv run pytest`, `uv run ruff check`, `pnpm test`, `pnpm build`, `pnpm lint`, file-length check. Commit locally, no co-author trailer.

User asks in Phase 2:
- Connect Graphify to the GitHub repo (after Claude pushes, only with your OK).
- Nothing else; Firebase web config is asked for in Phase 3.

**Phase 2 result (12 Dec): done.** Backend 63 tests, frontend 9 tests, ruff, eslint, tsc, build and the file-length check all pass; health works end to end (frontend → API on port 8010 → Postgres). Added error codes DATABASE_UNAVAILABLE (503), ROUTE_NOT_FOUND (404), METHOD_NOT_ALLOWED (405). Config holds only the keys used so far; each later phase adds its own keys as required settings. Port 8000 is used by another app locally, so the API runs on 8010.

Done when: all of step 10 is green, `GET /api/v1/health` returns 200 locally, and the frontend shows a placeholder page calling health.

### Phase 3: Authentication (about 2 hours)
- Backend:
  - `firebase_client`
  - Services: `phone_verification_service`, `auth_service` (bcrypt PIN, DB-backed lockout), `token_service` (access JWT, hashed rotating refresh token), `ownership_service`
  - `user_repository`, `refresh_token_repository`
  - `middleware/auth.py`
  - Routes and controllers for `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`
- Frontend:
  - `lib/firebase.ts` with invisible reCAPTCHA
  - `OtpInput`, `PinInput`
  - Signup page: phone → OTP → name + PIN
  - Login page
  - `authStore`, and route protection
- Tests: register with a mocked Firebase token, phone already taken, wrong PIN, lockout returning 423, refresh rotation, logout revoking the token, 401 for missing, invalid or expired tokens, 403 for another family's data.

**Phase 3 result (12 Dec): done.** Decisions: the family is created at signup (`/auth/register` takes `family: {name, district, preferred_language}`), and `GET /families/{id}` (ownership-checked) moved forward from Phase 5. The refresh token lives only in an httpOnly cookie scoped to `/api/v1/auth`; the access token is kept in memory and sent as Bearer, and a reload restores the session through `/auth/refresh`. Refresh tokens rotate, and reusing a revoked one revokes all of that user's tokens. The 5th wrong PIN returns 423 and locks for `PIN_LOCK_MINUTES`. Unknown phones cost the same bcrypt time as real ones. The seed adds a demo login user (`SEED_DEMO_PHONE` = the Firebase test number, `SEED_DEMO_PIN` in `backend/.env`). Backend 130 tests, frontend 34 tests, ruff, eslint, tsc, build and the file-length check pass. A live smoke run against real Firebase confirmed: bogus token → 401, seed login, /me, own family 200, cookie refresh, logout, lockout → 423; logs contain no tokens, cookies or PINs.
- Follow-ups (12 Dec): real signup verified end to end in Chrome with the Firebase test number (OTP → real ID token → backend verify ~1 s → user + family created → dashboard). It first failed with `auth/operation-not-allowed` because the Firebase **SMS region policy** did not allow India; it is now set to Allow → India (IN) only. The "Dusk Dune" colour tokens were pulled forward from Phase 7 (`frontend/styles/tokens.css`, used by the auth pages and home). The `(app)` layout guard now always renders `{children}` (Next 16.3 instant-navigation validation) and pages gate their content with `<SignedIn>`.

### Phase 4: Adaption risk model (runs in parallel with Phases 3 and 5)
Revised 12 Dec after reading docs.adaptionlabs.ai. Details are in `ml/README.md`.
- **One model, two tasks:**
  - `SCAM_CALL`: 9 labels, the 5 scam types plus `SUSPICIOUS` and 3 `SAFE_*`.
  - `PRICE_RISK`: `BAND_1`–`BAND_5` plus `REFUSE_OVER_INSURED`, `REFUSE_UNAFFORDABLE`, `REFUSE_CERTAIN_LOSS`.
  - The contract is in `ml/common/labels.py`, mirrored at `backend/app/services/risk_labels.py`.
  - The rule-based refusals (`PERIL_NOT_COVERED`, `REGION_NOT_SERVED`, `EVENT_IMMINENT`, `DUPLICATE_ACTIVE_POLICY`) stay in `policy_service` (Phase 6).
- **Data:** `ml/generate_dataset.py` uses Adaption Invent with estimate first: 800 scam-call rows plus 700 pricing rows, 150 credits.
  - Transcripts are in Hindi, Hinglish and English. There's no Odia, because Gnani STT can't transcribe it.
  - `ml/prepare_dataset.py` checks and cleans the rows, then makes a stratified split. The holdout set stays local.
- **Training:** `ml/train.py` runs AutoScientist with LoRA SFT on `Qwen/Qwen3.5-2B` (minimum 1,000 rows). The fallback is `Qwen/Qwen3.5-4B`.
- **Serving:** Adaption doesn't host trained checkpoints, so the LoRA adapter is served by our own `ml/serve` (FastAPI, CPU, port `RISK_MODEL_PORT`).
  - Probabilities come from a softmax over each label's log-likelihood.
  - The backend calls it through `risk_model_client` (`RISK_MODEL_BASE_URL`, `PROVIDER_TIMEOUT_SECONDS`). This replaces `ADAPTION_MODEL_ID` and the "inference API".
  - The experiment id is recorded in `ml/runs.json`.
- **Evaluation:** `ml/evaluate.py` writes per-class precision and recall to `ml/README.md`.
  - Gate: scam-detection recall ≥ 0.85 and pricing macro-F1 ≥ 0.70.
- **Backend:** `risk_service.score_call` returns a verdict from grouped probabilities, plus the scam type and `scam_probability` (SUSPICIOUS counts as 0.5). `price_risk` returns the band, or a refusal, with a confidence.
- **Tests:** ml data prep, metrics and serving; backend client error mapping, service mapping, and a check that the label files are identical.
- **Result (12 Dec):**
  - **Training:** `Qwen/Qwen3.5-2B` with LoRA through AutoScientist (run `03f7bbfb…`, about 50 min). Qwen3.5 0.8B isn't offered.
  - **Holdout scores:** scam detection has recall 0.988 and precision 0.966 (call-type macro-F1 0.83). The weak class is `SUSPICIOUS`, with recall 0.40. Latency is about 1.1 s per call on the M4 GPU in fp16, using about 4.5 GB of RAM.
  - **Pricing dropped from the model:** the generated bands were noise (macro-F1 0.15, and a lookup baseline gets 0.23). Bands and refusals move to Phase 6 rules, and `RiskService` exposes only `score_call`.
  - **Data gap:** only about 3% of the transcripts are in Devanagari. Check this against real Gnani Hindi output in Phase 5.

### Phase 5: Scam Shield end to end (about 3 hours)
- Clients: `gnani_client` (speech-to-text and text-to-speech) and `prune_client` (LLM).
- Services:
  - `audio_storage_service`: validates type and size, and returns `AUDIO_*` errors.
  - `voice_service`: transcribe and speak.
  - `scam_shield_service`, which runs the pipeline: audio → transcript → `risk_service.score_call` → red flags and explanation from the Prune LLM → spoken warning (TTS) → saved to `call_analyses`.
  - `complaint_service`: a 1930/cybercrime draft, saved to `scam_reports`.
  - `safety_score_service`: raises the family score each time a scam is caught.
- Endpoints:
  - `POST /calls/analyze`
  - `GET /calls` (paginated)
  - `GET /calls/{id}`
  - `POST /calls/{id}/report`
  - `GET /audio/{file_id}`
  - `/families` and `/members` endpoints (paginated members)
- Tests: success path with all providers mocked, each `AUDIO_*` error, the STT, LLM and TTS provider errors returning 502 or 504, 404s, pagination, and the safety-score increase.

**Phase 5 result (backend done; branch `phase-5-scam-shield`):**
- **Pipeline:** upload checked by file signature (not the declared type) → ffmpeg to 16 kHz mono WAV → Gnani STT in 28 s chunks (Gnani accepts at most 30 s per request; calls up to `AUDIO_MAX_SECONDS`) → risk model → verdict from `.env` thresholds (SCAM ≥ 0.6, SUSPICIOUS ≥ 0.3, provisional until the real-world set) → Prune red flags and explanation → Gnani TTS warning → one transaction. Any failure removes the stored files and saves nothing.
- **Red flags are grounded:** a quote is kept only if it appears in the transcript (spacing and case ignored).
- **Languages:** Odia families get Odia text and a Hindi voice (Gnani has no Odia TTS); Hindi and English families get their own language.
- **Recordings** are deleted after `AUDIO_RETENTION_DAYS` (7) by `scripts/purge_audio.py`; the call record and spoken warning stay. Phase 8 schedules it daily.
- **New:** migration `0002` (`audio_path` nullable, `explanation` column), `AUDIO_TOO_LONG` and `AUDIO_NO_SPEECH` errors, `POST /members`.
- **Tests:** 240 backend tests pass (65 new).
- **Live check** (synthesised Hindi calls, Odia family): digital-arrest scam → SCAM, `digital_arrest`, p 0.9999, 4 quoted red flags with Odia reasons; genuine SBI branch call → SAFE, p 0.008. About 4–6 s per call once warm (the first call after start took 13 s). Gnani returns mixed Devanagari and Latin script (e.g. "CBI मुंबई से inspector शर्मा"), which the model scored correctly. Complaint draft is reused on repeat. Logs carry provider latency and outcome, never keys, audio or transcript text.
- **Fixed after the live check:** the first complaint draft invented a request for bank and Aadhaar details; the prompt now allows only demands found in the transcript.
- **Real-world check** (`ml/eval_realworld.py`, 40 hand-written transcripts in Gnani's style, labels pending your review): every scam alerts at any setting (lowest scam score 0.685), but genuine calls score high too, up to 0.958 (a Swiggy rider at the gate). At 0.6 / 0.3, 71% of genuine calls were flagged. Thresholds moved to **0.85 / 0.6**: all scams still alert, 90% are called SCAM, 83% of suspicious calls alert, and 29% of genuine calls are still flagged. Adding a `Caller:` prefix made no difference, so the cause is the narrow synthetic training data (Adaption diversity 0.09), not the missing speaker labels.
- **Prune demand check (added after the real-world check):** for any non-safe model verdict, Prune lists what the caller asked the listener to do or give (money, OTP/PIN, card or account numbers, an app or link, secrecy, personal details), each with a quote that must appear in the transcript. With no grounded demand, the verdict drops one level (SCAM → SUSPICIOUS, SUSPICIOUS → SAFE); only a final SCAM raises the safety score. Adds about 1 s per call. On the real-world set at 0.85 / 0.6 (`backend/scripts/eval_demand_check.py`, `ml/eval/results_demand_check.json`): scams alerted 100%, called SCAM 90%, suspicious alerted 67% (was 83%), **genuine calls flagged 7% (was 29%)**. Caveat: I wrote both the test set and the prompt's list of ordinary requests, so these numbers are optimistic until checked on your recordings and reviewed labels.
- **Labels reviewed:** all 40 kept. Two could go either way: an electricity-bill disconnection scam is labelled `SCAM_FAKE_KYC` (there is no utility label), and "loan approved, WhatsApp your Aadhaar photo" is labelled `SUSPICIOUS` (no money demanded yet). There is no overlap with the training data (closest match scores 0.70). The demand check gets one call wrong: a "SIM upgrade to 5G, press 1" robocall, an opener for SIM-swap scams.
- **Role-play calls** (synthesised two-voice calls, `scripts/probes/make_roleplay.py`; audio not committed): digital arrest (42 s, 2 STT chunks) → SCAM, p 1.0, 4 grounded flags; fake grandson in hospital → SUSPICIOUS at first (p 0.79, below the 0.85 SCAM threshold), **SCAM after the rule below**; SBI ATM-card call → SAFE (p 0.07). Gnani misheard "saath hazaar" (60,000) as "7000", and that error carries into the quoted red flag. 5–10 s per call.
- **SUSPICIOUS → SCAM rule:** a call the model marks SUSPICIOUS becomes SCAM when the demand check finds a quoted demand for money or an OTP/PIN. On the real-world set at 0.85 / 0.6: scams called SCAM 95% (was 90%), no SUSPICIOUS-labelled call promoted, genuine calls flagged still 7%, every scam still alerts. Live re-run: digital arrest SCAM, fake grandson SCAM (safety score +5 each), SBI call SAFE. The one scam still marked SUSPICIOUS is a credit-card CVV phish (p 0.69; Prune tagged the CVV request as card details, not a secret code). Prune's demand lists vary slightly between runs: two suspicious calls (a "husband home?" probe and a "SIM upgrade to 5G" robocall) got no demand in the latest run, so they drop to SAFE.

### Phase 6: Weather Cover, Scam-Loss Cover and wallet (about 3 hours)
- Services:
  - `pricing_service`: a rule-based risk band (district × peril table plus an occupation exposure adjustment, in config; this replaces the model `price_risk`, see the Phase 4 result), the refusal rules (over-insured, unaffordable, certain loss, plus the existing four), and a safety-score discount capped at `SAFETY_DISCOUNT_MAX_PCT`; the Scam-Loss Cover rule.
  - `policy_service`: quote from voice or text (Gnani STT → Prune extracts what is being insured → pricing → spoken quote or refusal), activate, and handle status changes (`POLICY_INVALID_STATE`).
  - `wallet_service`: premium debits and payout credits, plus `INSUFFICIENT_WALLET_BALANCE`.
  - `weather_client` (Open-Meteo).
  - `trigger_service`: evaluates real or simulated events against each policy threshold.
  - `payout_service`: creates the payout, credits the wallet and adds a spoken payout notice.
- Endpoints:
  - `POST /policies/quote`
  - `POST /policies/{id}/activate`
  - `GET /policies` (paginated, filter by status)
  - `POST /triggers/simulate`
  - `POST /triggers/evaluate`
  - `GET /payouts` (paginated)
  - `GET /wallet/{family_id}/transactions` (paginated)
- Tests: quote and refusal, the discount applied and capped, activation with too low a balance, invalid status changes, a trigger firing exactly once for each policy and event, `WEATHER_PROVIDER_ERROR`, and pagination.

**Phase 6 result (backend done; branch `phase-6-weather-cover`):**
- **Pricing from 26 years of weather history** (`backend/scripts/pricing_backtest.py` on the Open-Meteo archive, ERA5, 2000–2025; output `backend/config/pricing_backtest.json`, copied into `backend/config/pricing.json`, validated at startup). Weekly premium = district base rate × month season factor × 1.2 for exposed work (fishing, farming, construction, vending, labour, driving), never below 0.1% of cover. Base rates pay claims at a 65% loss ratio. Scam-Loss Cover: 0.5% a week, at most ₹25,000. Safety discount: 0.2% per point, capped at 20%.
- **Triggers recalibrated on real disasters:** the first draft (sustained wind ≥ 62 km/h) would have paid only 5 of 14 district hits from Phailin, Hudhud, Titli, Fani, Amphan and Yaas, and heat ≥ 45 °C almost never fired. Now: cyclone = wind gusts ≥ 85 km/h (13 of 14; only Hudhud's glancing pass of Ganjam missed), heavy rain ≥ 115.6 mm a day (IMD "very heavy"; pays Fani's rain), heatwave ≥ 42 °C (the archive runs about 3 °C cool at the peaks).
- **Seasonal pricing (your decision):** cyclones only in Apr–May and Oct–Nov, rain 2–3× in Jun–Aug, heat about 4× in Mar–Jun. A flat rate would have paid out 3–5× its premiums because weekly cover can be bought just before the risky season. Examples: Puri fisherman, ₹10,000 cyclone cover: ₹167 a week in April, ₹10 in December; Balasore heavy rain in July: 5.6% a week (often refused as unaffordable); Mayurbhanj heat in April: 21% a week (always refused: near-certain loss).
- **Kalahandi paused** (`REGION_NOT_SERVED`): Open-Meteo's free hourly limit blocked its history, and its heat rate would otherwise be a guess. Add it back by re-running the backtest (it downloads only the missing district) and copying its rates. Open-Meteo is free for non-commercial use only; a commercial launch needs their paid API plan.
- **Refusals** are saved as `refused` policies with fixed wording: region not served, peril not covered, duplicate active cover, over-insured (> 4 weeks of income), unaffordable (> 5% of weekly income), event imminent (Open-Meteo forecast meets the trigger within 3 days).
- **Quotes** (`POST /policies/quote`, 201): voice or text → Prune extracts type, peril, cover and weekly income (daily and monthly incomes converted) → price → fixed Odia, Hindi or English sentences with the exact numbers → Gnani voice (Hindi for Odia families).
- **Wallet** is a ledger (top-up, premium, payout), locked per family. Activation debits the premium and starts a 7-day term.
- **Triggers:** `POST /triggers/simulate` (behind `TRIGGER_SIMULATION_ENABLED`) and `POST /triggers/evaluate` (today's Open-Meteo reading per district and peril with active cover; one event per district, peril and day). A met trigger pays the full cover once per policy, with a spoken notice; expired policies and policies bought after the event are not paid.
- **Migration `0003`**: policy quote details, term dates and audio; a partial unique index on Open-Meteo events.
- **Tests:** 334 backend tests pass (69 new).
- **First live check** (draft band pricing; Odia family in Puri, safety score 30): a synthesised Hindi voice request ("दस हज़ार रुपये का तूफ़ान वाला कवर… कमाई हफ़्ते में चार हज़ार") → cyclone cover, ₹141 a week after a 6% discount, Odia text with Hindi audio. A Hinglish scam-loss request with a monthly income of ₹12,000 → ₹3,000 a week, ₹24 premium. A flood request → refused, peril not covered. Activation took ₹141; a simulated Puri cyclone paid ₹10,000 with a spoken notice; a second simulate paid nothing. Real Open-Meteo for Puri today: wind 13 km/h, no payout. Prune 1.3–1.5 s (6 s on the first call), Open-Meteo 0.2–0.9 s, Gnani TTS about 1 s.
- **Live re-check with the final table** (December, Puri, safety score 30): heavy-rain cover ₹43 a week; a second cyclone quote refused as duplicate; a simulated 90 km/h gust and 130 mm of rain each paid ₹10,000.

### Phase 7: Frontend UI and the "Dusk Dune" media kit (about 3 hours)
- Design system:
  - `styles/tokens.css` and `tailwind.config.ts`, with all palette, type, radius and status tokens and no raw hex values elsewhere.
  - Fonts: pixel display font, Inter, Noto Oriya and Noto Devanagari.
  - `public/grain.png`, `public/logo.svg`.
- Shared components: `ScrollPanel` (fixed-height inner scroll), `Paginator`, `ErrorToast` (code → message, general message for unknown codes).
- Pages:
  - Dashboard: hero gradient, family safety score, wallet balance.
  - Scam Shield: `AudioRecorder` or upload, `VerdictCard` (SCAM/SAFE in pixel type), `RedFlagList` with highlighted quotes, audio playback, complaint draft.
  - Cover: voice or text request, `QuoteCard`, activate, `PolicyList`.
  - Wallet: `TransactionList`, `PayoutFeed`.
  - `/media-kit` style guide.
- Store: `familyStore`, `uiStore`. Every list is paginated and inside a `ScrollPanel`.
- Docs: `docs/media-kit.md`.
- Tests (Vitest): the API client's error mapping, `Paginator`, `ScrollPanel`, `VerdictCard` states, auth forms.

- **Result (12 Dec):**
  - **Pages:** Home (safety score, wallet, active cover, latest calls and payouts), Scam Shield (record or upload → verdict, red flags, explanation and spoken warning, complaint draft; history and `/shield/[id]`), Cover (type or speak → quote or refusal → pay from the wallet; policy list with a status filter; a demo panel that calls `/triggers/simulate` and hides itself when simulation is off), Wallet (top-up, transactions, payouts with their spoken notice), Family (members list and add-member; signup creates no member, and every check and quote needs one), and the public `/media-kit`.
  - **Plumbing:** `apiClient.postForm` (multipart) and `getBlob` (audio fetched with the Bearer token and played from an object URL); a `ServicesProvider` so screens are testable with a fake client; `familyStore` (family, wallet balance, members) and `uiStore` toasts; `usePaged` + `PagedList` for every list. Browser recordings are encoded as **16 kHz mono WAV** in the browser (`lib/wav.ts`), because Chrome's `MediaRecorder` only makes WebM, which the backend refuses.
  - **Theme:** fonts via `next/font/google` (Silkscreen pixel display, Inter, Noto Sans Oriya and Devanagari); `tokens.css` uses `@theme static` so every token exists; logo, grain and a dune curve; `docs/media-kit.md` with screenshots. Tailwind v4 keeps the theme in CSS, so there is no `tailwind.config.ts`.
  - **New env keys** (frontend `.env.local`): `NEXT_PUBLIC_RECORD_MAX_SECONDS`, `NEXT_PUBLIC_PAGE_SIZE`.
  - **Tests:** 68 frontend tests pass (32 new: form and blob requests, WAV header and resampling, Paginator, ScrollPanel, paged lists, verdict, red-flag and quote cards, the Cover flow, wallet top-up, toasts, and a no-raw-hex check). `tsc`, ESLint and `next build` clean; the file-length check passes.
  - **Live in Chrome** (a test family, real Gnani, Prune, Open-Meteo and the risk model): added a fisherman; top-up over the cap refused with the backend message, ₹1,000 added; text request "10000 heavy rain cover…" → ₹55 a week, Odia text and Hindi audio; paid; simulated heavy rain → ₹10,000 paid and the policy shows paid; wallet ₹10,945 with the payout notice playing; the digital-arrest role-play call → SCAM, safety score 0 → 5, red flags, warning audio, complaint draft. No console errors.
  - **Fixed along the way:** red-flag reasons came back in Urdu script for an Odia family and the complaint called every member "elderly" (prompt rules tightened in `prompts.py`; re-run gave Odia reasons); the backend test suite could exhaust Postgres connections (each test's engine is now disposed); the open quote card now refreshes after a payout; "SUSPICIOUS" sizes to its card.
  - **Not yet tried:** a live browser microphone recording (it needs the microphone permission prompt clicked by a person); the WAV encoder is unit-tested.

### Phase 8: Integration, security and demo data (no deploy)
Revised 12 Dec: deployment is not part of this phase. It happens last, after the whole web app is complete, and only with the user's approval (see "Deploy" below).
- **Security headers.** API (`middleware/security_headers.py`): `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `CSP default-src 'none'; frame-ancestors 'none'`, `CORP same-site`, `Permissions-Policy`; HSTS only when `HSTS_ENABLED`. Frontend (`lib/securityHeaders.ts` via `next.config.ts`): a CSP naming only our API and the Google hosts Firebase phone sign-in needs (reCAPTCHA, Identity Toolkit), `blob:` media, `frame-ancestors 'none'`, `Permissions-Policy: microphone=(self)`. Next's App Router needs `'unsafe-inline'` for its bootstrap scripts; dev adds `'unsafe-eval'` and `ws:` for hot reload.
- **Rate limits** (`core/rate_limit.py`, `routes/limits.py`): fixed windows in process memory. Login, register and refresh count per client IP and route; quote, call analysis and complaint drafting (they spend Gnani/Prune credits) per user and route. Over the limit → `RATE_LIMITED` (429) with `Retry-After`. Counts are per process, right for the single instance we'll run.
- **Input limits:** `QUOTE_TEXT_MAX_CHARS` replaces a hardcoded 1000.
- **New env keys:** `HSTS_ENABLED`, `RATE_LIMIT_WINDOW_SECONDS`, `RATE_LIMIT_AUTH_PER_WINDOW`, `RATE_LIMIT_EXPENSIVE_PER_WINDOW`, `QUOTE_TEXT_MAX_CHARS`.
- **Result (12 Dec):**
  - **Log leak fixed:** validation errors logged pydantic's `errors()`, which include the submitted values, so a malformed login logged the PIN. Now only the field and error type are logged (a test proves the old code leaked). `scripts/check_logs.py` fails on tokens, Bearer headers, phone numbers, PIN fields, cookies, Odia/Devanagari text, transcript/quote fields and audio bytes; the API and model-server logs of the full run pass.
  - **Prompt fix:** for the genuine bank call Gemini once wrote Bengali words in Odia script. The family-language instruction now names the Odia language explicitly; the re-run gave proper Odia.
  - **Demo calls** (`demo/calls/`, synthesised from `scripts.txt`): digital arrest → SCAM 100%, fake KYC → SCAM 100% (typed "fake kyc"), genuine SBI call → SAFE 1%; explanations and red-flag reasons in Odia.
  - **Kalahandi back in pricing:** its 26-year history downloaded, the backtest re-run on all 10 districts (15/16 known disaster days still paid). Kalahandi: cyclone 0.45%, heavy rain 2.15%, heatwave 7.14% a week (63 heat-trigger weeks in 26 years, so in-season heat cover there is refused as unaffordable). Season factors moved slightly (April cyclone 3.1 → 2.8).
  - **Live checks:** production build with the CSP on: signup renders, Google reCAPTCHA loads and a script from any other host is blocked; Scam Shield and a voice Cover quote work. `curl`: headers on API responses; the 11th login in a minute → 429 with `Retry-After`. Seed re-run: Behera family (Sabitri, elder; Ramesh, fisherman), ₹2,000.
  - **Tests:** backend 359, frontend 72. ruff, ESLint, `tsc`, `next build` and the file-length check pass.
  - **Still with the user:** a live microphone recording (Chrome's permission prompt), and the Prune usage-dashboard screenshot.

### Phase 9: Polish, documentation and submission — MANUAL, later (user)
**Status:** deferred on 12 Dec by the user; done by hand later. Claude helps only when asked.

Checklist:
- [ ] Final checks: backend and frontend tests, lint, `tsc`, build, the file-length check.
- [ ] `README.md`: the problem with sources, architecture diagram, **how each track is used** (Gnani, Adaption, Prune, ArgosX, Graphify), setup and env, API list and error codes, Adaption eval metrics, ArgosX score, media-kit link.
- [ ] Demo video, 2–3 minutes: (1) the grandmother's scam call is caught and the warning is spoken in Odia; (2) the fisherman gets a discounted cyclone quote and activates it; (3) a simulated cyclone triggers the payout and the spoken notice.
- [ ] Repo made public (it is private now; env files are already git-ignored). Devfolio needs a public repo link.
- [ ] Devfolio submission: description, tech stack, screenshots, video, repo link, live link. **Select every track** (Open, Gnani, Adaption, Prune, ArgosX, Graphify). **Submit by 11:00 AM**, an hour before the 12:00 PM deadline.

Open decisions:
- The live link needs the Deploy step below, which waits for the user's approval.
- Who records the demo video (the user with voice-over, or a silent cut with captions).

Carried over:
- [x] Live microphone test on Scam Shield (Record → allow mic → Check this call). Done 12 Dec: the fake-KYC call played on speaker and recorded through the Mac mic in Chrome → SCAM 99% (fake KYC), red flags and explanation in Odia.
- [x] Prune model mismatch, fixed 12 Dec. Prune no longer serves `gemini-2.5-flash`: it silently answered with `gemini-3.5-flash-lite` (header `x-prune-original-model`, routing off, so not the "Recommended" mode). Every live test so far (demo calls, Odia fixes, mic test) ran on 3.5 Flash-Lite, so `PRUNE_MODEL=gemini-3.5-flash-lite` now, and `prune_client` refuses any reply whose `x-prune-served-model` differs from `PRUNE_MODEL` (no hidden fallback).
- [ ] Crop the Gmail address out of the Prune screenshots (`~/Downloads/raksha_prune/`) before using them.
- [x] Genuine-call false alarms, done 12 Dec:
  - **(A)** The README now has "Known limits (Scam Shield)". 29% was the model alone; with the Prune demand check the app flags 7% of genuine calls (1 of 14) and still alerts on every scam.
  - **(B)** Already in place (the Phase 5 demand check).
  - **(C)** Retrained on 600 speech-to-text-style calls (60 credits, run `6343b21d`), **not adopted**: 0% false alarms, but it missed a fake-KYC scam (100% → 95% of scams alerted). Details in `ml/README.md`. The app keeps model `03f7bbfb`.

### Deploy (after the user's approval; last)
Only after the whole web app is complete and the user approves.
- **Hosting:** to be chosen then (options considered: Railway + Vercel, Render + Vercel, Fly.io + Vercel).
- **Risk model:** about 4.5 GB RAM; no free host runs it. Options: a cloud box with 8 GB (CPU, 10–30 s per check), a tunnel to the user's Mac, or Scam Shield shown only in the demo video.
- **Production env:** `TRIGGER_SIMULATION_ENABLED=false`, `HSTS_ENABLED=true`, `REFRESH_COOKIE_SECURE=true` and `REFRESH_COOKIE_SAMESITE=none` (cross-site), `CORS_ORIGINS` = the frontend domain only, `NEXT_PUBLIC_API_BASE_URL` = the API's https URL. Rate limits assume one API instance.
- **Audio storage:** needs a persistent volume (or object storage); `AUDIO_RETENTION_DAYS` purge via `scripts/purge_audio.py`.
- **ArgosX:** quick scan and the 3 Pro scans of the live URL, fix findings, rescan, record the score and screenshots.
- **Open-Meteo:** free for non-commercial use only; a commercial launch needs their paid plan.
