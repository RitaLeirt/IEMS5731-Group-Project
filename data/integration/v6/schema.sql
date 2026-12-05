PRAGMA foreign_keys=ON;

CREATE TABLE airline_logo_catalog (
  slot INTEGER PRIMARY KEY CHECK(slot BETWEEN 1 AND 177),
  iata_code TEXT NOT NULL CHECK(length(iata_code)=2 AND iata_code NOT GLOB '*[^A-Z0-9]*'),
  asset_path TEXT NOT NULL UNIQUE CHECK(asset_path LIKE '/travel-media/v6/airlines/%.png'),
  name TEXT NOT NULL,
  source_domain TEXT NOT NULL UNIQUE,
  sheet INTEGER NOT NULL CHECK(sheet BETWEEN 1 AND 4),
  row INTEGER NOT NULL CHECK(row BETWEEN 1 AND 6),
  col INTEGER NOT NULL CHECK(col BETWEEN 1 AND 8),
  asset_origin TEXT NOT NULL CHECK(asset_origin IN ('user_screenshot','official_fallback')),
  source_url TEXT NOT NULL CHECK(source_url LIKE 'https://_%'),
  code_source_url TEXT NOT NULL CHECK(code_source_url LIKE 'https://_%'),
  lookup INTEGER NOT NULL CHECK(lookup IN (0,1)),
  notes TEXT NOT NULL,
  UNIQUE(sheet,row,col),
  UNIQUE(slot,iata_code,asset_path)
);
CREATE UNIQUE INDEX airline_primary_by_code ON airline_logo_catalog(iata_code) WHERE lookup=1;

CREATE TABLE carrier_logos (
  carrier_id TEXT PRIMARY KEY NOT NULL,
  slot INTEGER NOT NULL UNIQUE,
  asset_path TEXT NOT NULL UNIQUE,
  FOREIGN KEY(slot,carrier_id,asset_path) REFERENCES airline_logo_catalog(slot,iata_code,asset_path)
);

CREATE TABLE hotel_photo_assets (
  photo_id TEXT PRIMARY KEY NOT NULL,
  asset_path TEXT NOT NULL UNIQUE CHECK(asset_path LIKE '/travel-media/v6/hotels/%.jpg'),
  source_url TEXT NOT NULL,
  author TEXT NOT NULL,
  license_url TEXT NOT NULL,
  license_name TEXT NOT NULL,
  alt TEXT NOT NULL,
  is_illustrative INTEGER NOT NULL DEFAULT 1 CHECK(is_illustrative IN (0,1))
);

CREATE TABLE explore_stay_photos (
  stay_id TEXT PRIMARY KEY NOT NULL REFERENCES stays(stay_id),
  photo_id TEXT NOT NULL REFERENCES hotel_photo_assets(photo_id)
);
