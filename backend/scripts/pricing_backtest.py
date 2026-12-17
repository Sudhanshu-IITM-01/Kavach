"""Derive Weather Cover pricing from history. For each district and peril, how often the trigger in pricing.json
would have fired on Open-Meteo's archive (ERA5 reanalysis, 2000-2025); whether famous Odisha disasters trip it;
the base weekly rate that pays claims at TARGET_LOSS_RATIO; and each peril's month-by-month season factor.
Writes config/pricing_backtest.json, whose suggested numbers are copied into pricing.json by hand after review.
The archive is free (non-commercial) and rate-limited per hour, so downloads are cached in --cache.
Run: uv run python -m scripts.pricing_backtest --cache /path/to/cache.json
"""
import argparse
import json
import time
from collections import defaultdict
from datetime import date
from pathlib import Path

import httpx

from app.core.config import load_settings
from app.core.pricing_config import load_pricing_config

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
START, END = date(2000, 1, 1), date(2025, 12, 31)
FIELDS = ("wind_speed_10m_max", "wind_gusts_10m_max", "precipitation_sum", "temperature_2m_max")
PAUSE_SECONDS = 25
TARGET_LOSS_RATIO = 0.65  # share of premiums paid back as claims, typical for micro-insurance
OUT = Path("config/pricing_backtest.json")
# Landfall or peak days of major Odisha disasters (IMD reports) and the districts worst hit.
KNOWN_EVENTS = [
    ("Phailin", "2013-10-12", "cyclone", ["Ganjam", "Puri", "Khordha"]),
    ("Hudhud", "2014-10-12", "cyclone", ["Ganjam"]),
    ("Titli", "2018-10-11", "cyclone", ["Ganjam"]),
    ("Fani", "2019-05-03", "cyclone", ["Puri", "Khordha", "Cuttack"]),
    ("Amphan", "2020-05-20", "cyclone", ["Balasore", "Bhadrak", "Kendrapara", "Jagatsinghpur"]),
    ("Yaas", "2021-05-26", "cyclone", ["Balasore", "Bhadrak"]),
    ("Fani rain", "2019-05-03", "heavy_rain", ["Puri", "Khordha"]),
]


def download(cache: Path, districts: dict) -> dict:
    data = json.loads(cache.read_text()) if cache.exists() else {}
    with httpx.Client(timeout=120) as client:
        for name, place in districts.items():
            if name in data:
                continue
            response = client.get(ARCHIVE_URL, params={
                "latitude": place.lat, "longitude": place.lon, "start_date": START.isoformat(),
                "end_date": END.isoformat(), "daily": ",".join(FIELDS), "timezone": "Asia/Kolkata"})
            if response.status_code == 429:
                raise SystemExit(f"Open-Meteo hourly limit reached at {name}; cached so far, re-run within the hour")
            response.raise_for_status()
            data[name] = response.json()["daily"]
            cache.write_text(json.dumps(data))
            print(f"downloaded {name}", flush=True)
            time.sleep(PAUSE_SECONDS)
    return data


def trigger_weeks(daily: dict, field: str, threshold: float) -> dict[int, bool]:
    """A 7-day policy pays if any day of its week trips the trigger. Weeks are counted from 1 Jan 2000."""
    weeks: dict[int, bool] = defaultdict(bool)
    for day, value in zip(daily["time"], daily[field], strict=True):
        weeks[(date.fromisoformat(day) - START).days // 7] |= value is not None and value >= threshold
    return weeks


def month_of(week: int) -> int:
    return date.fromordinal(START.toordinal() + week * 7).month


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path, required=True)
    config = load_pricing_config(load_settings().PRICING_CONFIG_PATH)
    history = download(parser.parse_args().cache, config.districts)
    report: dict = {"period": f"{START}..{END}", "source": "Open-Meteo archive (ERA5)",
                    "target_loss_ratio": TARGET_LOSS_RATIO, "base_weekly_rate_pct": {}, "season_factor": {},
                    "trigger_weeks": {}, "known_events": []}
    for peril, trigger in config.triggers.items():
        by_month: dict[int, list[int]] = defaultdict(lambda: [0, 0])
        for district, daily in history.items():
            weeks = trigger_weeks(daily, trigger.field, trigger.threshold)
            hits = sum(weeks.values())
            report["trigger_weeks"].setdefault(district, {})[peril] = hits
            rate = hits / len(weeks) / TARGET_LOSS_RATIO * 100
            report["base_weekly_rate_pct"].setdefault(district, {})[peril] = round(rate, 2)
            for week, hit in weeks.items():
                by_month[month_of(week)][0] += hit
                by_month[month_of(week)][1] += 1
        overall = sum(h for h, _ in by_month.values()) / sum(n for _, n in by_month.values())
        report["season_factor"][peril] = [round(by_month[m][0] / by_month[m][1] / overall, 1) if overall else 1.0
                                          for m in range(1, 13)]
    for event, day, peril, districts in KNOWN_EVENTS:
        trigger = config.triggers[peril]
        for district in districts:
            daily = history[district]
            index = daily["time"].index(day)
            reading = max(v for v in daily[trigger.field][index - 1:index + 2] if v is not None)
            report["known_events"].append({"event": event, "district": district, "peril": peril, "reading": reading,
                                           "threshold": trigger.threshold, "paid": reading >= trigger.threshold})
    OUT.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("base_weekly_rate_pct", "season_factor")}, indent=1))
    print(f"known events paid: {sum(e['paid'] for e in report['known_events'])}/{len(report['known_events'])}")


if __name__ == "__main__":
    main()
