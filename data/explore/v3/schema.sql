PRAGMA foreign_keys = ON;

CREATE TABLE dataset_metadata (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE destinations (
  destination_id TEXT PRIMARY KEY NOT NULL,
  name_zh_tw TEXT NOT NULL,
  name_en TEXT NOT NULL,
  country_code TEXT NOT NULL CHECK (length(country_code) = 2),
  region_code TEXT NOT NULL,
  continent_code TEXT NOT NULL,
  country_name_zh_tw TEXT NOT NULL,
  country_name_en TEXT NOT NULL,
  latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  timezone TEXT NOT NULL,
  geography_source TEXT NOT NULL,
  geography_source_id TEXT NOT NULL,
  cover_key TEXT NOT NULL UNIQUE,
  summary_zh_tw TEXT NOT NULL,
  summary_is_simulated INTEGER NOT NULL CHECK (summary_is_simulated = 1)
);

CREATE TABLE destination_aliases (
  destination_id TEXT NOT NULL REFERENCES destinations(destination_id),
  alias TEXT NOT NULL,
  PRIMARY KEY (destination_id, alias)
);
CREATE INDEX idx_destination_alias_lookup ON destination_aliases(alias COLLATE NOCASE);

CREATE TABLE interests (
  interest_id TEXT PRIMARY KEY NOT NULL,
  name_zh_tw TEXT NOT NULL,
  name_en TEXT NOT NULL
);

CREATE TABLE destination_interests (
  destination_id TEXT NOT NULL REFERENCES destinations(destination_id),
  interest_id TEXT NOT NULL REFERENCES interests(interest_id),
  PRIMARY KEY (destination_id, interest_id)
);
CREATE INDEX idx_destination_interest ON destination_interests(interest_id, destination_id);

CREATE TABLE airports (
  iata_code TEXT PRIMARY KEY NOT NULL CHECK (length(iata_code) = 3),
  destination_id TEXT NOT NULL REFERENCES destinations(destination_id),
  name_zh_tw TEXT NOT NULL,
  name_en TEXT NOT NULL,
  icao_code TEXT,
  latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  timezone TEXT NOT NULL,
  is_origin INTEGER NOT NULL CHECK (is_origin IN (0, 1)),
  source TEXT NOT NULL,
  source_id TEXT NOT NULL
);
CREATE INDEX idx_airport_city ON airports(destination_id);

CREATE TABLE carriers (
  carrier_id TEXT PRIMARY KEY NOT NULL,
  name_zh_tw TEXT NOT NULL,
  name_en TEXT NOT NULL,
  iata_code TEXT NOT NULL UNIQUE,
  alliance TEXT,
  source_url TEXT NOT NULL,
  is_simulated INTEGER NOT NULL CHECK (is_simulated IN (0,1))
);

CREATE TABLE flight_offers (
  offer_id TEXT PRIMARY KEY NOT NULL,
  origin_iata TEXT NOT NULL REFERENCES airports(iata_code),
  destination_iata TEXT NOT NULL REFERENCES airports(iata_code),
  carrier_id TEXT NOT NULL REFERENCES carriers(carrier_id),
  trip_type TEXT NOT NULL CHECK (trip_type IN ('one_way','round_trip')),
  cabin TEXT NOT NULL CHECK (cabin IN ('economy','premium_economy','business','first')),
  depart_date TEXT NOT NULL,
  return_date TEXT,
  trip_nights INTEGER,
  outbound_minutes INTEGER NOT NULL CHECK (outbound_minutes > 0),
  return_minutes INTEGER,
  outbound_stops INTEGER NOT NULL CHECK (outbound_stops BETWEEN 0 AND 2),
  return_stops INTEGER,
  currency TEXT NOT NULL CHECK (currency = 'HKD'),
  price_hkd INTEGER NOT NULL CHECK (price_hkd > 0),
  stay_preset TEXT CHECK (stay_preset IN ('weekend','week','two_weeks')),
  pricing_source TEXT NOT NULL,
  included_carry_on INTEGER NOT NULL CHECK (included_carry_on IN (0,1)),
  included_checked_bags INTEGER NOT NULL CHECK (included_checked_bags BETWEEN 0 AND 2),
  available_seats INTEGER NOT NULL CHECK (available_seats BETWEEN 1 AND 9),
  is_simulated INTEGER NOT NULL CHECK (is_simulated = 1),
  CHECK (origin_iata <> destination_iata),
  CHECK ((trip_type='one_way' AND stay_preset IS NULL) OR (trip_type='round_trip' AND stay_preset IS NOT NULL)),
  CHECK (
    (trip_type = 'one_way' AND return_date IS NULL AND trip_nights IS NULL
      AND return_minutes IS NULL AND return_stops IS NULL) OR
    (trip_type = 'round_trip' AND return_date IS NOT NULL AND return_date > depart_date
      AND trip_nights IS NOT NULL AND trip_nights > 0
      AND return_minutes IS NOT NULL AND return_minutes > 0
      AND return_stops IS NOT NULL AND return_stops BETWEEN 0 AND 2)
  )
);
CREATE INDEX idx_offers_search ON flight_offers(origin_iata, trip_type, cabin, depart_date, price_hkd);
CREATE INDEX idx_offers_destination ON flight_offers(destination_iata, origin_iata, depart_date);

CREATE TABLE flight_legs (
  offer_id TEXT NOT NULL REFERENCES flight_offers(offer_id),
  direction TEXT NOT NULL CHECK (direction IN ('outbound','return')),
  leg_no INTEGER NOT NULL CHECK (leg_no > 0),
  origin_iata TEXT NOT NULL REFERENCES airports(iata_code),
  destination_iata TEXT NOT NULL REFERENCES airports(iata_code),
  departure_at TEXT NOT NULL,
  arrival_at TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  carrier_id TEXT NOT NULL REFERENCES carriers(carrier_id),
  flight_label TEXT NOT NULL,
  is_simulated INTEGER NOT NULL CHECK (is_simulated = 1),
  PRIMARY KEY (offer_id, direction, leg_no),
  CHECK (origin_iata <> destination_iata)
);

CREATE TABLE fx_rates (
  snapshot_date TEXT NOT NULL,
  currency TEXT NOT NULL,
  units_per_eur TEXT NOT NULL,
  units_per_hkd TEXT NOT NULL,
  source_series TEXT NOT NULL,
  source_url TEXT NOT NULL,
  PRIMARY KEY (snapshot_date,currency)
);

CREATE TABLE open_stay_properties (
  property_id TEXT PRIMARY KEY NOT NULL,
  destination_id TEXT NOT NULL REFERENCES destinations(destination_id),
  property_type TEXT NOT NULL CHECK(property_type IN ('hotel','vacation_rental')),
  name TEXT NOT NULL,
  name_local TEXT NOT NULL,
  source_provider TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  source_url TEXT NOT NULL,
  license TEXT NOT NULL,
  UNIQUE(source_provider,provider_id)
);

CREATE TABLE stays (
  stay_id TEXT PRIMARY KEY NOT NULL,
  destination_id TEXT NOT NULL REFERENCES destinations(destination_id),
  property_id TEXT REFERENCES open_stay_properties(property_id),
  stay_type TEXT NOT NULL CHECK(stay_type IN ('hotel','vacation_rental')),
  demo_name_zh_tw TEXT,
  demo_name_en TEXT,
  latitude REAL NOT NULL CHECK(latitude BETWEEN -90 AND 90),
  longitude REAL NOT NULL CHECK(longitude BETWEEN -180 AND 180),
  place_source TEXT NOT NULL,
  place_is_simulated INTEGER NOT NULL CHECK(place_is_simulated IN (0,1)),
  coordinates_are_simulated INTEGER NOT NULL CHECK(coordinates_are_simulated IN (0,1)),
  review_score REAL NOT NULL CHECK(review_score BETWEEN 0 AND 5),
  review_count INTEGER NOT NULL CHECK(review_count >= 0),
  nightly_price_hkd INTEGER NOT NULL CHECK(nightly_price_hkd > 0),
  occupancy_max INTEGER NOT NULL CHECK(occupancy_max > 0),
  available_rooms INTEGER NOT NULL CHECK(available_rooms > 0),
  currency TEXT NOT NULL CHECK(currency='HKD'),
  price_is_simulated INTEGER NOT NULL CHECK(price_is_simulated=1),
  reviews_are_simulated INTEGER NOT NULL CHECK(reviews_are_simulated=1),
  inventory_is_simulated INTEGER NOT NULL CHECK(inventory_is_simulated=1),
  CHECK ((property_id IS NULL AND place_is_simulated=1 AND demo_name_zh_tw IS NOT NULL)
      OR (property_id IS NOT NULL AND place_is_simulated=0))
);
CREATE INDEX idx_stays_city_type ON stays(destination_id,stay_type,nightly_price_hkd);

CREATE TABLE destination_months (
  destination_id TEXT NOT NULL REFERENCES destinations(destination_id),
  month INTEGER NOT NULL CHECK(month BETWEEN 1 AND 12),
  avg_high_c REAL,
  avg_low_c REAL,
  weather_indicator_type TEXT,
  weather_indicator_value TEXT,
  weather_observations INTEGER,
  weather_source TEXT,
  weather_source_url TEXT,
  weather_period_start TEXT,
  weather_period_end TEXT,
  popularity TEXT NOT NULL CHECK(popularity IN ('low','moderate','high')),
  season TEXT NOT NULL CHECK(season IN ('low','shoulder','peak')),
  popularity_source TEXT NOT NULL,
  popularity_is_simulated INTEGER NOT NULL CHECK(popularity_is_simulated IN (0,1)),
  PRIMARY KEY(destination_id,month),
  CHECK(avg_low_c IS NULL OR avg_high_c >= avg_low_c)
);

CREATE TABLE destination_images (
  destination_id TEXT PRIMARY KEY NOT NULL REFERENCES destinations(destination_id),
  file_title TEXT NOT NULL,
  file_page_url TEXT NOT NULL,
  media_url TEXT NOT NULL,
  creator TEXT NOT NULL,
  license_name TEXT NOT NULL,
  license_url TEXT NOT NULL,
  source_api_url TEXT NOT NULL,
  verified_on TEXT NOT NULL
);

CREATE TABLE passenger_pricing (
  passenger_type TEXT PRIMARY KEY NOT NULL,
  fare_factor REAL NOT NULL CHECK(fare_factor >= 0),
  occupies_seat INTEGER NOT NULL CHECK(occupies_seat IN (0,1)),
  is_simulated INTEGER NOT NULL CHECK(is_simulated=1)
);

CREATE VIEW stay_cards AS
SELECT s.stay_id,s.destination_id,s.stay_type,coalesce(o.name,s.demo_name_en) AS name_en,
       coalesce(o.name_local,s.demo_name_zh_tw) AS name_local,s.latitude,s.longitude,
       s.place_source,s.place_is_simulated,s.coordinates_are_simulated,s.review_score,s.review_count,s.nightly_price_hkd,s.currency,
       s.occupancy_max,s.available_rooms,s.price_is_simulated,s.reviews_are_simulated,s.inventory_is_simulated
FROM stays s LEFT JOIN open_stay_properties o USING(property_id);

-- Contract v1 seed. Separate profiles keep S01-S12 isolated from the broad dataset.
CREATE TABLE v1_places (
  profile TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('city','airport')), id TEXT NOT NULL,
  dto_json TEXT NOT NULL, PRIMARY KEY(profile,kind,id)
);
CREATE TABLE v1_offers (
  profile TEXT NOT NULL, id TEXT NOT NULL, trip_type TEXT NOT NULL, cabin TEXT NOT NULL,
  adults INTEGER NOT NULL, children INTEGER NOT NULL, infants_in_seat INTEGER NOT NULL, infants_on_lap INTEGER NOT NULL,
  first_origin TEXT NOT NULL, first_destination TEXT NOT NULL, first_date TEXT NOT NULL, last_date TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK(amount_minor>=0), currency TEXT NOT NULL,
  dto_json TEXT NOT NULL, provenance TEXT NOT NULL, PRIMARY KEY(profile,id)
);
CREATE INDEX v1_offer_route ON v1_offers(profile,trip_type,cabin,adults,children,infants_in_seat,infants_on_lap,first_date);
CREATE TABLE v1_legs (
  profile TEXT NOT NULL, id TEXT NOT NULL, duration_minutes INTEGER NOT NULL, stops INTEGER NOT NULL,
  PRIMARY KEY(profile,id)
);
CREATE TABLE v1_offer_legs (
  profile TEXT NOT NULL, offer_id TEXT NOT NULL, position INTEGER NOT NULL, leg_id TEXT NOT NULL,
  PRIMARY KEY(profile,offer_id,position),
  FOREIGN KEY(profile,offer_id) REFERENCES v1_offers(profile,id),
  FOREIGN KEY(profile,leg_id) REFERENCES v1_legs(profile,id)
);
CREATE TABLE v1_segments (
  profile TEXT NOT NULL, id TEXT NOT NULL, leg_id TEXT NOT NULL, position INTEGER NOT NULL,
  origin_id TEXT NOT NULL, destination_id TEXT NOT NULL, depart_at TEXT NOT NULL, arrive_at TEXT NOT NULL,
  marketing_airline_code TEXT NOT NULL, flight_number TEXT NOT NULL,
  PRIMARY KEY(profile,id), UNIQUE(profile,leg_id,position),
  FOREIGN KEY(profile,leg_id) REFERENCES v1_legs(profile,id)
);
CREATE TABLE v1_stay_rates (
  stay_id TEXT NOT NULL REFERENCES stays(stay_id), check_in TEXT NOT NULL, check_out TEXT NOT NULL,
  max_guests INTEGER NOT NULL, max_rooms INTEGER NOT NULL, nightly_amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL CHECK(currency='USD'), source_label TEXT NOT NULL,
  PRIMARY KEY(stay_id,check_in,check_out), CHECK(check_out>check_in)
);
CREATE TABLE v1_fx (
  currency TEXT PRIMARY KEY, units_per_usd TEXT NOT NULL, source_label TEXT NOT NULL
);
