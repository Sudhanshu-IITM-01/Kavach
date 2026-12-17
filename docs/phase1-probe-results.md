# Phase 1 probe results (12 Dec 2026)

| Provider | Endpoint | Status | Latency |
|---|---|---|---|
| Open-Meteo | GET /v1/forecast (Puri, Balasore) | PASS | ~770 ms |
| Prune | POST /v1/chat/completions, Bearer auth, X-Prune-Cache: off | PASS | ~960 ms |
| Gnani STT | POST /stt/v3, prisma-v3.0, hi-IN,en-IN | PASS (hi + en) | ~460–580 ms |
| Gnani TTS | POST /api/v1/tts/inference, timbre-v3.0, Shivani | PASS (hi + en) | ~750 ms |
| Adaption | GET /datasets, POST /datasets/invent (estimate) | PASS, 1500 credits | 1.3 s / 6.7 s |
| Firebase Admin | auth.list_users | PASS | ~830 ms |

## Settled decisions
- **Prune:** `Authorization: Bearer` works. Provider is Gemini, `PRUNE_MODEL=gemini-2.5-flash` at the time (changed on 12 Dec to `gemini-3.5-flash-lite`: Prune had been answering 2.5 Flash with 3.5 Flash-Lite, see plan.md Phase 8). For Gemini models Prune returns the **Gemini-native** body (`candidates[].content.parts[].text`, `usageMetadata`), not the OpenAI `choices` shape, and Prune's router served `gemini-3.5-flash-lite`. `prune_client` must parse the Gemini shape.
- **Gnani STT:** Hindi clip transcribed with code-mixing kept ("SBI bank", "KYC") — ideal for scam keywords. English misheard "SBI" as "SBE"; the LLM step tolerates this.
- **Gnani TTS voice:** Shivani — approved by the user on 12 Dec.
- **Odia:** on-screen text only (see plan.md).
- Sample clips were synthesised with macOS `say` (voices Lekha / Rishi), 16 kHz mono WAV.

## Open
- How to call an Adaption-trained model (settled in Phase 4).
- Firebase test phone number added: +91 99999 99999, code 123456 (Phase 3 tests).
