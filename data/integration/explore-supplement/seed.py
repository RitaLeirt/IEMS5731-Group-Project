"""Build the next SQLite version from the published V5 snapshot and saved API data."""
import argparse
from calendar import month_name
import csv
from datetime import datetime
from math import asin, cos, radians, sin, sqrt
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import tempfile
from urllib.parse import quote, urlsplit
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1]
ORIGINAL_WEATHER = DATA / "explore/v3/data/csv/destination_months.csv"

# Original wording. Links point to independently checked operator or tourism pages.
CURATED = {
    "hong-kong": [
        ("star-ferry", "getting_around", "Where can I check fares and departures for the Star Ferry?",
         "Use the operator’s route timetables for Central, Wan Chai and Tsim Sha Tsui. Check the fare table for the day you plan to cross.",
         "Star Ferry · Ferry Services", "https://www.starferry.com.hk/en/service"),
        ("airport-express", "getting_around", "Where do I check Airport Express stops and fares in Hong Kong?",
         "MTR lists fares for the Airport Express stops at Hong Kong, Kowloon and Tsing Yi stations. Compare the station with your onward route.",
         "MTR · Tickets and fares", "https://www.mtr.com.hk/en/customer/tickets/tf_index.html"),
        ("harbour-evening", "trip_planning", "How can I plan an evening on both sides of Victoria Harbour?",
         "Group waterfront stops by shore and check the last ferry before planning your return.",
         None, None),
    ],
    "tokyo": [
        ("airport-choice", "getting_around", "Should I check both Haneda and Narita when planning Tokyo?",
         "Yes. Compare routes for both airports and check your transfer to the area where you are staying. The airports are in different locations.",
         "GO TOKYO · Airport access", "https://www.gotokyo.org/en/plan/airport-access/index.html"),
    ],
}


def distance_km(lat1, lon1, lat2, lon2):
    dlat, dlon = radians(lat2-lat1), radians(lon2-lon1)
    angle = sin(dlat/2)**2 + cos(radians(lat1))*cos(radians(lat2))*sin(dlon/2)**2
    return round(6371*2*asin(min(1,sqrt(angle))))


def questions(name, country, timezone, airports, vicinity, monthly, inventory):
    codes = ", ".join(code for _, code in airports)
    nearest, nearest_code = vicinity[0]
    alternate, alternate_code = vicinity[1]
    highs = [r for r in monthly if r[2] is not None]
    complete = [r for r in highs if r[1] is not None]
    hottest = max(highs, key=lambda r: r[2], default=None)
    coolest = min(highs, key=lambda r: r[2], default=None)
    spread = max(complete, key=lambda r: r[2]-r[1], default=None)
    quiet = [month_name[m] for m, _, _, level in monthly if level == "low"]
    zone = ZoneInfo(timezone)
    jan = datetime(2025,1,15,tzinfo=zone).strftime("%z")
    jul = datetime(2025,7,15,tzinfo=zone).strftime("%z")
    hotels = inventory.get("hotel", (0,None))
    rentals = inventory.get("vacation_rental", (0,None))

    yield ("airport-codes", "getting_around", f"Which airport codes can I compare for {name}?",
           f"The destination catalogue links {name} with {codes}." if airports
           else f"Use the city selector for {name}. The nearest airport in this catalogue is {nearest_code}.")
    yield ("arrival-transfer", "getting_around", f"How far is {nearest_code} from the map pin for {name}?",
           f"The straight-line distance is about {nearest} km. Use the terminal and your address in {name} to check the actual transfer.")
    yield ("late-arrival", "getting_around", f"Which airport should I use when arranging a late pickup for {name}?",
           f"The nearest listed airport is {nearest_code}; the comparison airport is {alternate_code}. Reserve a pickup using the code on your landing flight and confirm the property's last check-in time.")
    yield ("station-to-room", "getting_around", f"How does {alternate_code} compare with {nearest_code} for reaching {name}?",
           f"From the map pin, {alternate_code} is about {alternate} km away and {nearest_code} about {nearest} km away in a straight line. Check road or transit routes for the actual journey.")
    yield ("luggage-gap", "getting_around", f"What should I tell a property in {name} when asking about bag storage?",
           f"Give the property your expected arrival time from {nearest_code}, or your actual arrival airport if different. Confirm whether the desk can accept bags before your check-in window.")
    yield ("local-time", "trip_planning", f"Which local time should I use for plans in {name}?",
           f"The local zone for {name} is {timezone}. Its UTC offsets on January 15 and July 15, 2025 were {jan[:3]}:{jan[3:]} and {jul[:3]}:{jul[3:]}, respectively. Use the zone for bookings on your dates.")
    yield ("weather-window", "trip_planning", f"Which month had the warmest typical afternoon in the climate data for {name}?",
           f"{month_name[hottest[0]]} had the highest monthly average daily high, about {hottest[2]:g} °C. The corresponding coolest month was {month_name[coolest[0]]} at {coolest[2]:g} °C." if hottest
           else f"The climate data lacks enough high temperatures to rank months for {name}. Use a forecast when your dates get closer.")
    yield ("walking-day", "trip_planning", f"When is the difference between typical daytime and overnight temperatures largest in {name}?",
           f"{month_name[spread[0]]} has the largest difference in the climate data: typical highs of {spread[2]:g} °C and lows of {spread[1]:g} °C." if spread
           else f"There is no complete monthly temperature pair for {name}. Check the forecast for daytime and overnight temperatures.")
    yield ("guest-setup", "trip_planning", f"Can I compare hotels and vacation rentals for {name}?",
           f"The classroom catalogue includes {hotels[0]} hotel profiles and {rentals[0]} rental profiles in {name}. Use your dates and guest count to see matching rates.")
    yield ("local-calendar", "trip_planning", f"Which months are marked less busy in the teaching data for {name}?",
           f"The demonstration marks {', '.join(quiet)} as low popularity for {name}. This is a scenario for comparing seasons. Check the local holiday calendar for {country} before travel." if quiet
           else f"There is no low-popularity month assigned in the classroom data for {name}. Check the local calendar for {country} and compare your dates.")
    yield ("rental-capacity", "trip_planning", f"How many guests can I use in a rental search for {name}?",
           f"The largest rental capacity in the classroom catalogue for {name} is {rentals[1]} guests. Enter your guest counts and confirm beds and dates on the returned property." if rentals[1]
           else f"The classroom catalogue has no known rental capacity for {name}. You can still search hotels with your actual guest count.")

def seed_faqs(db):
    records, sources = [], []
    all_airports = db.execute("SELECT iata_code,destination_id,latitude,longitude FROM airports ORDER BY iata_code").fetchall()
    for dest, name, country, timezone, lat, lng in db.execute(
            "SELECT destination_id,name_en,country_name_en,timezone,latitude,longitude FROM destinations ORDER BY destination_id"):
        airports = sorted((distance_km(lat,lng,a_lat,a_lng),code)
                          for code, a_dest, a_lat, a_lng in all_airports if a_dest==dest)
        vicinity = airports or sorted((distance_km(lat,lng,a_lat,a_lng),code)
                                       for code, _, a_lat, a_lng in all_airports)[:2]
        if len(vicinity)==1:
            vicinity = vicinity + [min((distance_km(lat,lng,a_lat,a_lng),code)
                                       for code, a_dest, a_lat, a_lng in all_airports if a_dest!=dest)]
        monthly = db.execute("SELECT month,avg_low_c,avg_high_c,popularity FROM destination_months WHERE destination_id=? ORDER BY month",
                             (dest,)).fetchall()
        inventory = {kind: (count,capacity) for kind,count,capacity in db.execute(
            "SELECT stay_type,count(*),max(occupancy_max) FROM stays WHERE destination_id=? GROUP BY stay_type",(dest,))}
        curated = CURATED.get(dest, [])
        entries = curated + [(*row, None, None) for row in questions(name,country,timezone,airports,vicinity,monthly,inventory)]
        for position, (key, category, question, answer, label, url) in enumerate(entries):
            faq_id = f"demo-faq:{dest}:{key}"
            records.append((faq_id,dest,position,category,question,answer))
            if url:
                sources.append((faq_id,label,url))
    db.executemany("INSERT INTO destination_faqs VALUES(?,?,?,?,?,?)", records)
    db.executemany("INSERT INTO destination_faq_sources VALUES(?,?,?)", sources)


def seed_weather(db):
    # Adapt V5's existing table so unknown temperatures and popularity can be represented.
    ddl, = db.execute("SELECT sql FROM sqlite_schema WHERE name='destination_months'").fetchone()
    db.execute("ALTER TABLE destination_months RENAME TO v5_previous_destination_months")
    ddl = ddl.replace("popularity TEXT NOT NULL", "popularity TEXT").replace("season TEXT NOT NULL", "season TEXT")
    db.execute(ddl)
    db.execute("INSERT INTO destination_months SELECT * FROM v5_previous_destination_months")
    db.execute("DROP TABLE v5_previous_destination_months")
    update = """UPDATE destination_months SET avg_low_c=?,avg_high_c=?,weather_observations=?,weather_source=?,
      weather_source_url=?,weather_period_start=?,weather_period_end=?,weather_indicator_type=?,weather_indicator_value=?
      WHERE destination_id=? AND month=?"""
    with (HERE / "weather-api-2025.csv").open() as fh:
        db.executemany(update, [(r["avg_low_c"],r["avg_high_c"],r["weather_observations"],"Open-Meteo ERA5 · 2025 daily averages",
                                r["weather_source_url"],"2025-01-01","2025-12-31",None,None,r["destination_id"],r["month"])
                               for r in csv.DictReader(fh)])
    with ORIGINAL_WEATHER.open() as fh:
        db.executemany(update, [(r["avg_low_c"],r["avg_high_c"],r["weather_observations"],r["weather_source"],
                                r["weather_source_url"],r["weather_period_start"],r["weather_period_end"],
                                r["weather_indicator_type"] or None,r["weather_indicator_value"] or None,r["destination_id"],r["month"])
                               for r in csv.DictReader(fh) if r["weather_observations"]])


def seed_booking_links(db, origin):
    url = urlsplit(origin)
    if url.scheme != "https" or not url.hostname or url.path not in ("","/") or url.query or url.fragment or url.username is not None or url.password is not None:
        raise ValueError("Expected an HTTPS origin without a path, query or credentials")
    # Balance types and destinations. Keep other rates without a demo link.
    rates = db.execute("""WITH pool AS (
      SELECT r.id,r.stay_id,r.provider_label,r.check_in,r.check_out,s.stay_type,s.destination_id,
        ROW_NUMBER() OVER (PARTITION BY s.destination_id,s.stay_type ORDER BY r.check_in,r.stay_id,r.provider_label,r.id) sequence
      FROM integration_stay_rates r JOIN stays s USING(stay_id)
      WHERE r.provider_label IN ('Asia Course Stays','Classroom Rooms','Simulated Direct','Simulated Stay Desk')
    ), ranked AS (
      SELECT *,ROW_NUMBER() OVER (PARTITION BY stay_type ORDER BY sequence,destination_id,id) rank
      FROM pool
    ) SELECT id,stay_id,provider_label,check_in,check_out FROM ranked
      WHERE rank<=12000 OR destination_id IN ('hong-kong','tokyo') ORDER BY id""")
    db.executemany("INSERT INTO stay_rate_booking_links VALUES(?,?,?,?,?,?,1)",
                   [(*rate,origin.rstrip("/") + "/demo-booking/" + quote(rate[0],safe="")) for rate in rates])


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("v5", type=Path)
    cli.add_argument("output", type=Path)
    cli.add_argument("--booking-origin",default="https://127.0.0.1:8443")
    args = cli.parse_args()
    if args.output.exists():
        cli.error(f"Will not overwrite {args.output}")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.output.parent) as staging:
        path = Path(staging) / "supplemented.sqlite"
        shutil.copyfile(args.v5,path)
        with sqlite3.connect(path) as db:
            db.executescript((DATA / "integration/explore-detail-supplement.sql").read_text())
            seed_weather(db)
            seed_faqs(db)
            seed_booking_links(db,args.booking_origin)
        subprocess.run(["node", HERE / "seed-history.mjs", path], check=True)
        with sqlite3.connect(path) as db:
            problem = db.execute("PRAGMA foreign_key_check").fetchone()
            if problem:
                raise ValueError(f"Foreign key check failed: {problem}")
        os.link(path,args.output)
    print(f"Created {args.output}")


if __name__ == "__main__":
    main()
