"""Probe Open-Meteo forecast for coastal Odisha districts (no API key)."""
import sys

import httpx

from common import env, report, timed, timeout

DISTRICTS = {"Puri": (19.81, 85.83), "Balasore": (21.49, 86.93)}


def probe_district(name: str, lat: float, lon: float) -> bool:
    params = {"latitude": lat, "longitude": lon, "timezone": "Asia/Kolkata", "forecast_days": 3,
              "daily": "wind_speed_10m_max,precipitation_sum,temperature_2m_max"}
    with timed() as t:
        try:
            resp = httpx.get(f"{env('OPEN_METEO_BASE_URL')}/forecast", params=params, timeout=timeout())
        except httpx.HTTPError as exc:
            return report(f"weather:{name}", False, None, f"network error: {exc}")
    if resp.status_code != 200:
        return report(f"weather:{name}", False, t["ms"], f"HTTP {resp.status_code}: {resp.text[:200]}")
    daily = resp.json()["daily"]
    detail = (f"wind_max={daily['wind_speed_10m_max']} rain={daily['precipitation_sum']} "
              f"tmax={daily['temperature_2m_max']}")
    return report(f"weather:{name}", True, t["ms"], detail)


def main() -> bool:
    return all([probe_district(n, *c) for n, c in DISTRICTS.items()])


if __name__ == "__main__":
    sys.exit(0 if main() else 1)
