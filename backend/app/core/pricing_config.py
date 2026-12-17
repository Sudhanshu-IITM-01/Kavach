"""Pricing rules for Weather Cover and Scam-Loss Cover, loaded from the JSON file at PRICING_CONFIG_PATH.
Validated at startup: a bad table stops the app rather than mispricing a policy."""
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

MONTHS = 12
WeatherField = Literal["wind_speed_10m_max", "wind_gusts_10m_max", "precipitation_sum", "temperature_2m_max"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class District(_Strict):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class Trigger(_Strict):
    field: WeatherField
    threshold: float = Field(gt=0)
    unit: str = Field(min_length=1)


class ScamLoss(_Strict):
    weekly_rate_pct: float = Field(gt=0, lt=100)
    max_coverage: int = Field(gt=0)


class PricingConfig(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)

    districts: dict[str, District] = Field(min_length=1)
    # Weekly premium as % of cover, averaged over the year (from scripts/pricing_backtest.py), per district and peril.
    base_weekly_rate_pct: dict[str, dict[str, float]]
    # Month 1..12 multiplier per peril (mean 1 over the year): weekly cover is priced for the season it is bought in.
    season_factor: dict[str, list[float]]
    min_weekly_rate_pct: float = Field(gt=0, lt=100)
    exposed_occupation_keywords: list[str]
    exposed_occupation_factor: float = Field(ge=1)
    triggers: dict[str, Trigger] = Field(min_length=1)
    scam_loss: ScamLoss

    @model_validator(mode="after")
    def _consistent(self) -> "PricingConfig":
        if set(self.base_weekly_rate_pct) != set(self.districts):
            raise ValueError("base_weekly_rate_pct must list exactly the configured districts")
        for district, perils in self.base_weekly_rate_pct.items():
            if set(perils) != set(self.triggers):
                raise ValueError(f"base_weekly_rate_pct for {district} must cover exactly the configured perils")
            if any(not 0 <= rate < 100 for rate in perils.values()):
                raise ValueError(f"base_weekly_rate_pct for {district} must be between 0 and 100")
        if set(self.season_factor) != set(self.triggers):
            raise ValueError("season_factor must cover exactly the configured perils")
        if any(len(f) != MONTHS or any(x < 0 for x in f) for f in self.season_factor.values()):
            raise ValueError("season_factor needs 12 non-negative monthly values per peril")
        if any(k != k.strip().lower() or not k for k in self.exposed_occupation_keywords):
            raise ValueError("exposed_occupation_keywords must be non-empty lowercase words")
        return self


def load_pricing_config(path: str) -> PricingConfig:
    return PricingConfig.model_validate_json(Path(path).read_text(encoding="utf-8"))
