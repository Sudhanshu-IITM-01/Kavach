import pytest
from pydantic import ValidationError

from app.core.config import Settings

VALID = {"DATABASE_URL": "postgresql+psycopg://u@h/db", "LOG_LEVEL": "INFO",
         "CORS_ORIGINS": "http://a.test, http://b.test", "PAGE_SIZE_DEFAULT": "10", "PAGE_SIZE_MAX": "50",
         "JWT_SECRET": "x" * 40, "JWT_ALGORITHM": "HS256", "JWT_ACCESS_TTL_MINUTES": "15",
         "JWT_REFRESH_TTL_DAYS": "30", "PIN_MIN_LENGTH": "4", "PIN_MAX_LENGTH": "6", "PIN_MAX_ATTEMPTS": "5",
         "PIN_LOCK_MINUTES": "15", "BCRYPT_ROUNDS": "4", "REFRESH_COOKIE_NAME": "rf",
         "REFRESH_COOKIE_SECURE": "false", "REFRESH_COOKIE_SAMESITE": "lax",
         "FIREBASE_PROJECT_ID": "proj", "FIREBASE_SERVICE_ACCOUNT_PATH": "sa.json",
         "RISK_MODEL_BASE_URL": "http://localhost:8020", "RISK_MODEL_TOKEN": "r" * 40, "PROVIDER_TIMEOUT_SECONDS": "20",
         "GNANI_API_KEY": "k", "GNANI_BASE_URL": "https://gnani.example", "GNANI_STT_MODEL": "prisma-v3.0",
         "GNANI_STT_LANGUAGES": "hi-IN,en-IN", "GNANI_TTS_MODEL": "timbre-v3.0", "GNANI_TTS_VOICE": "Shivani",
         "PRUNE_API_KEY": "k", "PRUNE_BASE_URL": "https://prune.example", "PRUNE_MODEL": "gemini-3.5-flash-lite",
         "AUDIO_MAX_BYTES": "1000", "AUDIO_ALLOWED_TYPES": "wav, MP3", "AUDIO_STORAGE_DIR": "audio",
         "AUDIO_RETENTION_DAYS": "7", "AUDIO_MAX_SECONDS": "600", "STT_CHUNK_SECONDS": "28",
         "FFMPEG_PATH": "ffmpeg",
         "SCAM_THRESHOLD": "0.6", "SUSPICIOUS_THRESHOLD": "0.3", "SAFETY_SCORE_PER_SCAM": "5",
         "SAFETY_SCORE_MAX": "100", "WEATHERAPI_BASE_URL": "http://weather.test", "WEATHERAPI_KEY": "k",
         "PRICING_CONFIG_PATH": "config/pricing.json", "SAFETY_DISCOUNT_MAX_PCT": "20",
         "SAFETY_DISCOUNT_PCT_PER_POINT": "0.2", "MAX_COVER_WEEKS_OF_INCOME": "4", "MAX_PREMIUM_PCT_OF_INCOME": "5",
         "IMMINENT_FORECAST_DAYS": "3", "POLICY_TERM_DAYS": "7", "WALLET_TOPUP_MAX": "5000",
         "TRIGGER_SIMULATION_ENABLED": "true", "HSTS_ENABLED": "false", "RATE_LIMIT_WINDOW_SECONDS": "60",
         "RATE_LIMIT_AUTH_PER_WINDOW": "10", "RATE_LIMIT_EXPENSIVE_PER_WINDOW": "10", "QUOTE_TEXT_MAX_CHARS": "1000"}


def _build(monkeypatch, values: dict) -> Settings:
    for key in VALID:
        monkeypatch.delenv(key, raising=False)
    for key, value in values.items():
        monkeypatch.setenv(key, value)
    return Settings(_env_file=None)  # type: ignore[call-arg]


def test_valid_settings_parse_origins(monkeypatch):
    settings = _build(monkeypatch, VALID)
    assert settings.CORS_ORIGINS == ["http://a.test", "http://b.test"]


@pytest.mark.parametrize("missing", list(VALID))
def test_every_key_is_required(monkeypatch, missing):
    with pytest.raises(ValidationError):
        _build(monkeypatch, {k: v for k, v in VALID.items() if k != missing})


def test_max_page_size_below_default_rejected(monkeypatch):
    with pytest.raises(ValidationError):
        _build(monkeypatch, {**VALID, "PAGE_SIZE_MAX": "5"})


def test_bad_log_level_rejected(monkeypatch):
    with pytest.raises(ValidationError):
        _build(monkeypatch, {**VALID, "LOG_LEVEL": "LOUD"})


@pytest.mark.parametrize("override", [
    {"JWT_SECRET": "too-short"},
    {"JWT_ALGORITHM": "none"},
    {"PIN_MIN_LENGTH": "6", "PIN_MAX_LENGTH": "4"},
    {"REFRESH_COOKIE_SAMESITE": "none", "REFRESH_COOKIE_SECURE": "false"},
])
def test_auth_settings_rejected(monkeypatch, override):
    with pytest.raises(ValidationError):
        _build(monkeypatch, {**VALID, **override})


def test_samesite_none_allowed_with_secure(monkeypatch):
    settings = _build(monkeypatch, {**VALID, "REFRESH_COOKIE_SAMESITE": "none", "REFRESH_COOKIE_SECURE": "true"})
    assert settings.REFRESH_COOKIE_SECURE is True


def test_audio_types_are_split_and_lowercased(monkeypatch):
    settings = _build(monkeypatch, VALID)
    assert settings.AUDIO_ALLOWED_TYPES == ["wav", "mp3"]


@pytest.mark.parametrize("overrides", [
    {"SUSPICIOUS_THRESHOLD": "0.6"},
    {"SUSPICIOUS_THRESHOLD": "0.7"},
    {"STT_CHUNK_SECONDS": "31"},
    {"STT_CHUNK_SECONDS": "28", "AUDIO_MAX_SECONDS": "10"},
])
def test_audio_and_threshold_rules(monkeypatch, overrides):
    with pytest.raises(ValidationError):
        _build(monkeypatch, VALID | overrides)


@pytest.mark.parametrize("given", ["postgres://u:p@h:5432/db", "postgresql://u:p@h:5432/db",
                                   "postgresql+psycopg://u:p@h:5432/db"])
def test_database_url_always_names_the_psycopg_driver(given, monkeypatch):
    for key, value in {**VALID, "DATABASE_URL": given}.items():
        monkeypatch.setenv(key, value)
    assert Settings(_env_file=None).DATABASE_URL == "postgresql+psycopg://u:p@h:5432/db"


def test_forecast_days_within_the_free_weather_plan(monkeypatch):
    with pytest.raises(ValidationError):
        _build(monkeypatch, {**VALID, "IMMINENT_FORECAST_DAYS": "4"})
