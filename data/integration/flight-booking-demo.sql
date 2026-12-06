-- Reproducible supplier markups and observed price indices for the course simulation.
CREATE TABLE IF NOT EXISTS demo_booking_sellers (
  name TEXT PRIMARY KEY, markup_bps INTEGER NOT NULL CHECK(markup_bps >= 0)
);
INSERT OR IGNORE INTO demo_booking_sellers VALUES
  ('Waypoint Travel', 0), ('Skyline Tickets', 190), ('Atlas Journeys', 310),
  ('Travel Exchange', 470), ('Fare Studio', 570), ('Sky Desk', 780);

CREATE TABLE IF NOT EXISTS demo_booking_observations (
  observed_on TEXT PRIMARY KEY, price_index INTEGER NOT NULL CHECK(price_index > 0)
);
INSERT OR IGNORE INTO demo_booking_observations VALUES
  ('2026-10-12', 113), ('2026-10-17', 119), ('2026-10-22', 111),
  ('2026-10-27', 105), ('2026-11-01', 108), ('2026-11-06', 112),
  ('2026-11-11', 116), ('2026-11-16', 109), ('2026-11-21', 103),
  ('2026-11-26', 106), ('2026-12-01', 98), ('2026-12-05', 100);
