"""WeatherAPI.com daily forecast. Used for Weather Cover triggers and the EVENT_IMMINENT refusal.

A keyed provider: its quota belongs to this app, unlike a keyless one rate-limited per IP, which shared hosting IPs
use up. Callers ask for readings by the names in config/pricing.json (WeatherField); READINGS maps each name to
WeatherAPI's data for one forecast day. Days are in the location's local time (Asia/Kolkata for Odisha).
"""
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date

import httpx
from fastapi import Request

from app.clients.http_call import send
from app.core.config import Settings
from app.core.errors import AppError, ErrorCode

TIMEZONE = "Asia/Kolkata"
PROVIDER = "weatherapi"

READINGS: dict[str, Callable[[dict], object]] = {
    "wind_speed_10m_max": lambda day: day["day"]["maxwind_kph"],
    # The daily summary has no gust figure, so the day's strongest hourly gust stands in for it.
    "wind_gusts_10m_max": lambda day: max(hour["gust_kph"] for hour in day["hour"]),
    "precipitation_sum": lambda day: day["day"]["totalprecip_mm"],
    "temperature_2m_max": lambda day: day["day"]["maxtemp_c"],
}


@dataclass(frozen=True)
class DailyReading:
    day: date
    values: dict[str, float | None]


class WeatherClient:
    def __init__(self, settings: Settings, transport: httpx.BaseTransport | None = None) -> None:
        self._key = settings.WEATHERAPI_KEY
        self._client = httpx.Client(base_url=settings.WEATHERAPI_BASE_URL, timeout=settings.PROVIDER_TIMEOUT_SECONDS,
                                    transport=transport)

    def daily_forecast(self, lat: float, lon: float, fields: list[str], days: int) -> list[DailyReading]:
        """Today first, then the following days."""
        unknown = [f for f in fields if f not in READINGS]
        if unknown:
            raise AppError(ErrorCode.WEATHER_PROVIDER_ERROR, f"{PROVIDER}: no reading named {unknown}")
        response = send(self._client, "GET", "/v1/forecast.json", provider=PROVIDER, operation="forecast",
                        error_code=ErrorCode.WEATHER_PROVIDER_ERROR,
                        params={"key": self._key, "q": f"{lat},{lon}", "days": days, "aqi": "no", "alerts": "no"})
        try:
            forecast_days = response.json()["forecast"]["forecastday"]
            readings = [DailyReading(day=date.fromisoformat(d["date"]),
                                     values={f: _number(READINGS[f](d)) for f in fields})
                        for d in forecast_days]
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise AppError(ErrorCode.WEATHER_PROVIDER_ERROR, f"{PROVIDER}: unexpected response shape") from exc
        if not readings:
            raise AppError(ErrorCode.WEATHER_PROVIDER_ERROR, f"{PROVIDER}: no days returned")
        return readings


def _number(value: object) -> float | None:
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise TypeError("reading is not a number")
    return float(value)


def get_weather_client(request: Request) -> WeatherClient:
    return request.app.state.weather_client
