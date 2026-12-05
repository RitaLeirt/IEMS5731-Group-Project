-- Optional additions for a newly prepared demo database.
CREATE TABLE IF NOT EXISTS stay_rate_booking_links (
  rate_id TEXT PRIMARY KEY NOT NULL,
  booking_url TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flight_price_history (
  search_key TEXT NOT NULL,
  observed_on TEXT NOT NULL,
  -- The largest conversion is USD to TWD (32x). Converted amounts must remain safe JSON integers.
  amount_minor INTEGER NOT NULL CHECK (typeof(amount_minor) = 'integer' AND amount_minor BETWEEN 0 AND 281474976710655),
  currency TEXT NOT NULL CHECK (currency IN ('USD', 'CNY', 'TWD')),
  PRIMARY KEY (search_key, observed_on)
);

CREATE TABLE IF NOT EXISTS destination_faqs (
  id TEXT PRIMARY KEY NOT NULL,
  destination_id TEXT NOT NULL REFERENCES destinations(destination_id),
  position INTEGER NOT NULL CHECK (position >= 0),
  category_code TEXT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS destination_faqs_order ON destination_faqs(destination_id, position, id);

CREATE TABLE IF NOT EXISTS destination_faq_sources (
  faq_id TEXT PRIMARY KEY NOT NULL REFERENCES destination_faqs(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  url TEXT NOT NULL
);
