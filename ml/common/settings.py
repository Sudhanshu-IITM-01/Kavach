"""Settings for ml scripts and the serving app. Read from ml/.env; no defaults."""
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class AdaptionSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=True)

    ADAPTION_API_KEY: str = Field(min_length=10)
    ADAPTION_BASE_URL: str = Field(pattern=r"^https://")
    ADAPTION_TIMEOUT_SECONDS: float = Field(gt=0)
    RISK_BASE_MODEL: str = Field(min_length=3)


class ServeSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=True)

    RISK_BASE_MODEL: str = Field(min_length=3)
    RISK_ADAPTER_DIR: str = Field(min_length=1)
    RISK_MODEL_DEVICE: Literal["cpu", "mps", "cuda"]
    RISK_MODEL_DTYPE: Literal["float16", "bfloat16", "float32"]
    RISK_MODEL_PORT: int = Field(gt=0, lt=65536)
    RISK_MODEL_TOKEN: str = Field(min_length=32)  # shared secret the backend sends as a Bearer token
