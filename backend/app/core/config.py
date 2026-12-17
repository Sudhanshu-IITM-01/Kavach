"""Application settings. Every value comes from the environment; none has a default."""

from typing import Annotated, Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore", case_sensitive=True)

    DATABASE_URL: str = Field(min_length=1)
    LOG_LEVEL: str = Field(pattern="^(DEBUG|INFO|WARNING|ERROR)$")
    CORS_ORIGINS: Annotated[list[str], NoDecode]
    PAGE_SIZE_DEFAULT: int = Field(gt=0)
    PAGE_SIZE_MAX: int = Field(gt=0)
    HSTS_ENABLED: bool  # only behind HTTPS (deployment); false locally
    RATE_LIMIT_WINDOW_SECONDS: int = Field(gt=0)
    RATE_LIMIT_AUTH_PER_WINDOW: int = Field(gt=0)  # login / register / refresh, per client IP and route
    RATE_LIMIT_EXPENSIVE_PER_WINDOW: int = Field(gt=0)  # calls that spend Gnani / Prune credits, per user and route
    QUOTE_TEXT_MAX_CHARS: int = Field(gt=0)

    JWT_SECRET: str = Field(min_length=32)
    JWT_ALGORITHM: Literal["HS256"]
    JWT_ACCESS_TTL_MINUTES: int = Field(gt=0)
    JWT_REFRESH_TTL_DAYS: int = Field(gt=0)
    PIN_MIN_LENGTH: int = Field(ge=4)
    PIN_MAX_LENGTH: int = Field(ge=4)
    PIN_MAX_ATTEMPTS: int = Field(gt=0)
    PIN_LOCK_MINUTES: int = Field(gt=0)
    BCRYPT_ROUNDS: int = Field(ge=4, le=16)
    REFRESH_COOKIE_NAME: str = Field(min_length=1)
    REFRESH_COOKIE_SECURE: bool
    REFRESH_COOKIE_SAMESITE: Literal["lax", "strict", "none"]

    RISK_MODEL_BASE_URL: str = Field(pattern=r"^https?://")
    RISK_MODEL_TOKEN: str = Field(min_length=32)  # shared secret, sent to the model server as a Bearer token
    PROVIDER_TIMEOUT_SECONDS: float = Field(gt=0)

    GNANI_API_KEY: str = Field(min_length=1)
    GNANI_BASE_URL: str = Field(pattern=r"^https?://")
    GNANI_STT_MODEL: str = Field(min_length=1)
    GNANI_STT_LANGUAGES: str = Field(min_length=1)
    GNANI_TTS_MODEL: str = Field(min_length=1)
    GNANI_TTS_VOICE: str = Field(min_length=1)

    PRUNE_API_KEY: str = Field(min_length=1)
    PRUNE_BASE_URL: str = Field(pattern=r"^https?://")
    PRUNE_MODEL: str = Field(min_length=1)

    AUDIO_MAX_BYTES: int = Field(gt=0)
    AUDIO_ALLOWED_TYPES: Annotated[list[str], NoDecode]
    AUDIO_STORAGE_DIR: str = Field(min_length=1)
    AUDIO_RETENTION_DAYS: int = Field(ge=0)
    AUDIO_MAX_SECONDS: int = Field(gt=0)
    STT_CHUNK_SECONDS: int = Field(gt=0, le=30)  # Gnani's synchronous STT accepts at most 30 s per request
    FFMPEG_PATH: str = Field(min_length=1)

    SCAM_THRESHOLD: float = Field(gt=0, le=1)
    SUSPICIOUS_THRESHOLD: float = Field(gt=0, le=1)
    SAFETY_SCORE_PER_SCAM: float = Field(gt=0)
    SAFETY_SCORE_MAX: float = Field(gt=0)

    WEATHERAPI_BASE_URL: str = Field(pattern=r"^https?://")
    WEATHERAPI_KEY: str = Field(min_length=1)
    PRICING_CONFIG_PATH: str = Field(min_length=1)
    SAFETY_DISCOUNT_MAX_PCT: float = Field(ge=0, lt=100)
    SAFETY_DISCOUNT_PCT_PER_POINT: float = Field(ge=0)
    MAX_COVER_WEEKS_OF_INCOME: float = Field(gt=0)
    MAX_PREMIUM_PCT_OF_INCOME: float = Field(gt=0, le=100)
    IMMINENT_FORECAST_DAYS: int = Field(ge=1, le=3)  # WeatherAPI's free plan forecasts at most 3 days
    POLICY_TERM_DAYS: int = Field(gt=0)
    WALLET_TOPUP_MAX: int = Field(gt=0)
    TRIGGER_SIMULATION_ENABLED: bool

    FIREBASE_PROJECT_ID: str = Field(min_length=1)
    FIREBASE_SERVICE_ACCOUNT_PATH: str = Field(min_length=1)

    @field_validator("DATABASE_URL")
    @classmethod
    def _psycopg_driver(cls, value: str) -> str:
        """Hosted Postgres gives postgres:// or postgresql:// URLs; SQLAlchemy needs the psycopg driver named."""
        for scheme in ("postgres://", "postgresql://"):
            if value.startswith(scheme):
                return "postgresql+psycopg://" + value[len(scheme):]
        return value

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [o.strip() for o in value.split(",") if o.strip()]
        return value

    @field_validator("AUDIO_ALLOWED_TYPES", mode="before")
    @classmethod
    def _split_audio_types(cls, value: object) -> object:
        if isinstance(value, str):
            return [t.strip().lower() for t in value.split(",") if t.strip()]
        return value

    @field_validator("PAGE_SIZE_MAX")
    @classmethod
    def _max_not_below_default(cls, value: int, info) -> int:
        default = info.data.get("PAGE_SIZE_DEFAULT")
        if default is not None and value < default:
            raise ValueError("PAGE_SIZE_MAX must be >= PAGE_SIZE_DEFAULT")
        return value

    @field_validator("PIN_MAX_LENGTH")
    @classmethod
    def _pin_max_not_below_min(cls, value: int, info) -> int:
        minimum = info.data.get("PIN_MIN_LENGTH")
        if minimum is not None and value < minimum:
            raise ValueError("PIN_MAX_LENGTH must be >= PIN_MIN_LENGTH")
        return value

    @model_validator(mode="after")
    def _thresholds_ordered(self) -> "Settings":
        if self.SUSPICIOUS_THRESHOLD >= self.SCAM_THRESHOLD:
            raise ValueError("SUSPICIOUS_THRESHOLD must be below SCAM_THRESHOLD")
        if self.STT_CHUNK_SECONDS > self.AUDIO_MAX_SECONDS:
            raise ValueError("STT_CHUNK_SECONDS must not exceed AUDIO_MAX_SECONDS")
        return self

    @model_validator(mode="after")
    def _samesite_none_needs_secure(self) -> "Settings":
        if self.REFRESH_COOKIE_SAMESITE == "none" and not self.REFRESH_COOKIE_SECURE:
            raise ValueError("REFRESH_COOKIE_SAMESITE=none requires REFRESH_COOKIE_SECURE=true")
        return self


def load_settings(env_file: str = ".env") -> Settings:
    """Build settings from env vars and the given .env file. Raises ValidationError if any key is missing."""
    return Settings(_env_file=env_file)  # type: ignore[call-arg]
