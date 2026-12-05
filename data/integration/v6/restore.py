from hashlib import sha256
from pathlib import Path
import lzma
import sqlite3
import tempfile

here = Path(__file__).resolve().parent
target = here / "travel-demo-v6.sqlite"
archive = here / "travel-demo-v6.sqlite.xz"
expected = "aaf67d80518774a037489afe53d89f1db6d542df90da3a1bcff4126283c5ab98"

if target.exists():
    raise SystemExit(f"Database already exists at {target}. Move it first to restore a fresh copy.")

with tempfile.TemporaryDirectory(dir=here) as scratch:
    staging = Path(scratch) / target.name
    digest = sha256()
    with lzma.open(archive, "rb") as source, staging.open("wb") as output:
        while chunk := source.read(1024 * 1024):
            digest.update(chunk)
            output.write(chunk)
    if digest.hexdigest() != expected:
        raise SystemExit("V6 source checksum mismatch.")
    connection = sqlite3.connect(staging)
    try:
        overlay = (here / "integration-overlay.sql").read_text(encoding="utf-8")
        names = (here.parent / "refine-demo-hotel-names.sql").read_text(encoding="utf-8")
        connection.executescript("PRAGMA foreign_keys=ON; BEGIN IMMEDIATE;\n" + overlay + "\n" + names)
        if connection.execute("PRAGMA quick_check").fetchone() != ("ok",):
            raise SystemExit("Restored database failed quick_check.")
        connection.commit()
    finally:
        connection.close()
    target.hardlink_to(staging)

print(f"Restored {target}")
