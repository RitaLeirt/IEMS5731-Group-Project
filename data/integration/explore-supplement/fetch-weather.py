"""Fetch published ERA5 daily values for the cities without an existing API snapshot."""
import argparse
import csv
import json
from pathlib import Path
import sqlite3
import subprocess
from statistics import mean
import time
from urllib.parse import urlencode

START, END = "2025-01-01", "2025-12-31"
API = "https://archive-api.open-meteo.com/v1/archive"
FIELDS = "destination_id month avg_low_c avg_high_c weather_observations weather_source_url".split()


def url(cities):
    return API + "?" + urlencode({
        "latitude": ",".join(str(round(r[1], 5)) for r in cities),
        "longitude": ",".join(str(round(r[2], 5)) for r in cities),
        "start_date": START, "end_date": END, "timezone": "auto", "models": "era5",
        "daily": "temperature_2m_min,temperature_2m_max",
    })


def collect(cities, response):
    payloads = response if isinstance(response, list) else [response]
    if len(payloads) != len(cities):
        raise ValueError("Unexpected Open-Meteo response length")
    order = sorted(payloads, key=lambda item: item.get("location_id", 0))
    if [item.get("location_id", 0) for item in order] != list(range(len(cities))):
        raise ValueError("Unexpected Open-Meteo location IDs")
    for city, payload in zip(cities, order):
        daily = payload["daily"]
        if max(abs(payload["latitude"]-city[1]), abs(payload["longitude"]-city[2])) > 0.5:
            raise ValueError(f"Response does not match {city[0]}")
        by_month = [[] for _ in range(12)]
        for day, low, high in zip(daily["time"], daily["temperature_2m_min"], daily["temperature_2m_max"], strict=True):
            if low is not None and high is not None and low <= high:
                by_month[int(day[5:7])-1].append((low, high))
        for month, values in enumerate(by_month, 1):
            if len(values) >= 28:
                yield dict(zip(FIELDS, (city[0], month, round(mean(v[0] for v in values),1),
                                        round(mean(v[1] for v in values),1), len(values), url([city]))))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("database", type=Path)
    cli.add_argument("previous_csv", type=Path)
    cli.add_argument("output", type=Path)
    cli.add_argument("--cache", required=True, type=Path)
    args = cli.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    with args.previous_csv.open() as fh:
        previous = {r["destination_id"] for r in csv.DictReader(fh) if r["weather_observations"]}
    with sqlite3.connect(args.database.resolve().as_uri() + "?mode=ro", uri=True) as db:
        cities = [r for r in db.execute("SELECT destination_id,latitude,longitude FROM destinations ORDER BY destination_id")
                  if r[0] not in previous]
    rows = []
    next_request = 0
    for offset in range(0, len(cities), 25):
        batch = cities[offset:offset+25]
        stored = args.cache / f"{batch[0][0]}.json"
        if stored.exists():
            data = json.loads(stored.read_text())
        else:
            time.sleep(max(next_request-time.monotonic(), 0))
            next_request = time.monotonic() + 16
            for attempt in range(3):
                try:
                    output = subprocess.check_output(["curl", "-fsSL", "--max-time", "45", url(batch)], text=True)
                    data = json.loads(output)
                    list(collect(batch, data))
                    stored.write_text(output)
                    break
                except (subprocess.CalledProcessError, ValueError, KeyError) as error:
                    if attempt == 2:
                        raise
                    print(f"Retrying batch {offset}: {error}", flush=True)
                    time.sleep(65)
        rows.extend(collect(batch, data))
        print(f"Fetched {offset+len(batch)}/{len(cities)} cities, {len(rows)} months", flush=True)
        temp = args.output.with_suffix(".tmp")
        with temp.open("w", newline="") as fh:
            writer = csv.DictWriter(fh, FIELDS, lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)
        temp.replace(args.output)


if __name__ == "__main__":
    main()
