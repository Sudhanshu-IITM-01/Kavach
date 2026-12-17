import httpx
import pytest

from app.clients.weather_client import READINGS, WeatherClient
from app.core.errors import AppError, ErrorCode
from app.core.pricing_config import WeatherField


def _day(on: str, *, wind=20.0, rain=1.5, temp=31.0, gusts=(12.0, 30.5, 18.0)) -> dict:
    return {"date": on, "day": {"maxwind_kph": wind, "totalprecip_mm": rain, "maxtemp_c": temp},
            "hour": [{"gust_kph": g} for g in gusts]}


BODY = {"forecast": {"forecastday": [_day("2026-12-12"), _day("2026-12-13", wind=None)]}}


def client(settings, handler) -> WeatherClient:
    return WeatherClient(settings, transport=httpx.MockTransport(handler))


def test_daily_forecast_maps_readings_and_nulls(settings):
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen.update(request.url.params, path=request.url.path)
        return httpx.Response(200, json=BODY)

    fields = ["wind_speed_10m_max", "wind_gusts_10m_max", "precipitation_sum", "temperature_2m_max"]
    days = client(settings, handler).daily_forecast(19.81, 85.83, fields, 2)
    assert str(days[0].day) == "2026-12-12" and str(days[1].day) == "2026-12-13"
    assert days[0].values == {"wind_speed_10m_max": 20.0, "wind_gusts_10m_max": 30.5,  # strongest hourly gust
                              "precipitation_sum": 1.5, "temperature_2m_max": 31.0}
    assert days[1].values["wind_speed_10m_max"] is None
    assert seen["path"] == "/v1/forecast.json" and seen["q"] == "19.81,85.83" and seen["days"] == "2"
    assert seen["key"] == settings.WEATHERAPI_KEY


def test_every_pricing_field_has_a_reading():
    assert set(READINGS) == set(WeatherField.__args__)


def test_unknown_field_is_refused_before_calling(settings):
    def handler(request):
        raise AssertionError("no request expected")

    with pytest.raises(AppError) as err:
        client(settings, handler).daily_forecast(1, 1, ["snow_depth"], 1)
    assert err.value.code == ErrorCode.WEATHER_PROVIDER_ERROR


def _timeout(request):
    raise httpx.ConnectTimeout("slow", request=request)


def _days(*days):
    return lambda r: httpx.Response(200, json={"forecast": {"forecastday": list(days)}})


@pytest.mark.parametrize("handler, code", [
    (lambda r: httpx.Response(429, json={}), ErrorCode.WEATHER_PROVIDER_ERROR),
    (lambda r: httpx.Response(401, json={"error": {"code": 2006}}), ErrorCode.WEATHER_PROVIDER_ERROR),
    (lambda r: httpx.Response(200, json={"error": True}), ErrorCode.WEATHER_PROVIDER_ERROR),
    (_days({**_day("x")}), ErrorCode.WEATHER_PROVIDER_ERROR),
    (_days(_day("2026-12-12", wind="7")), ErrorCode.WEATHER_PROVIDER_ERROR),
    (_days(_day("2026-12-12", gusts=())), ErrorCode.WEATHER_PROVIDER_ERROR),
    (_days(), ErrorCode.WEATHER_PROVIDER_ERROR),
    (_timeout, ErrorCode.PROVIDER_TIMEOUT),
])
def test_weather_errors(settings, handler, code):
    with pytest.raises(AppError) as err:
        client(settings, handler).daily_forecast(1, 1, ["wind_speed_10m_max", "wind_gusts_10m_max"], 1)
    assert err.value.code == code
