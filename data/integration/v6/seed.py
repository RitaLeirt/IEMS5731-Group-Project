"""Add the V6 artwork catalog and stay attachments to a separate V5.1 SQLite copy."""
import argparse
import csv
from hashlib import sha256
import os
from pathlib import Path
import shutil
import sqlite3
import tempfile

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[2] / "public"
CREDITS = "/travel-media/v6/hotels/credits.html"

PHOTOS = [
    ("hotel-exterior-1","/travel-media/v6/hotels/exterior-1.jpg","Illustrative photo of a hotel tower"),
    ("hotel-exterior-2","/travel-media/v6/hotels/exterior-2.jpg","Illustrative photo of a hotel entrance"),
]


def seed_media(db):
    with (HERE/"airline-catalog.csv").open(encoding="utf-8",newline="") as fh:
        rows=list(csv.DictReader(fh))
    if [int(row["slot"]) for row in rows] != list(range(1,178)):
        raise ValueError("Expected all 177 source positions in their original order")
    for asset in [row["asset_path"] for row in rows] + [photo[1] for photo in PHOTOS] + [CREDITS]:
        if not (PUBLIC/asset.lstrip("/")).is_file():
            raise ValueError(f"Missing asset: {asset}")
    db.executemany("""INSERT INTO airline_logo_catalog VALUES(:slot,:iata_code,:asset_path,:name,:source_domain,
      :sheet,:row,:col,:asset_origin,:source_url,:code_source_url,:lookup,:notes)""",rows)
    db.execute("INSERT INTO carrier_logos SELECT iata_code,slot,asset_path FROM airline_logo_catalog WHERE lookup=1")
    db.executemany("INSERT INTO hotel_photo_assets VALUES(?,?,?,?,?,?,?,1)",
                   [(photo_id,path,f"{CREDITS}#{photo_id}","Photographer not supplied",f"{CREDITS}#rights",
                     "Original reuse licence not supplied; course demo image",alt) for photo_id,path,alt in PHOTOS])
    stay_ids = db.execute("SELECT stay_id FROM stays WHERE stay_type='hotel' ORDER BY stay_id").fetchall()
    db.executemany("INSERT INTO explore_stay_photos VALUES(?,?)",
                   [(stay_id,PHOTOS[sha256(stay_id.encode()).digest()[0] % len(PHOTOS)][0]) for (stay_id,) in stay_ids])
    print(f"Imported {len(rows)} brand slots, {len(PHOTOS)} photo assets and {len(stay_ids)} hotel references.")


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("v5_1",type=Path)
    cli.add_argument("output",type=Path)
    args=cli.parse_args()
    if args.output.exists():
        cli.error(f"Will not overwrite {args.output}")
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with sqlite3.connect(args.v5_1.resolve().as_uri()+"?mode=ro",uri=True) as source:
        if source.execute("SELECT COUNT(*) FROM destination_faqs").fetchone()[0] < 10001:
            cli.error("Select the completed V5.1 database")
        source.execute("SELECT observed_on FROM flight_price_history LIMIT 1").fetchone()
        source.execute("SELECT booking_url FROM stay_rate_booking_links LIMIT 1").fetchone()
    with tempfile.TemporaryDirectory(dir=args.output.parent) as temp:
        path=Path(temp)/"travel-demo-v6.sqlite"
        shutil.copyfile(args.v5_1,path)
        with sqlite3.connect(path) as db:
            db.executescript((HERE/"schema.sql").read_text(encoding="utf-8"))
            seed_media(db)
            problem=db.execute("PRAGMA foreign_key_check").fetchone()
            if problem:
                raise ValueError(f"Foreign key check failed: {problem}")
        os.link(path,args.output)
    print(f"Created {args.output}")


if __name__=="__main__":
    main()
