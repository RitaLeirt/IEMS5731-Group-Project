PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS destination_faqs (
  id TEXT PRIMARY KEY NOT NULL,
  destination_id TEXT NOT NULL REFERENCES destinations(destination_id),
  position INTEGER NOT NULL CHECK(position>=0),
  category_code TEXT NOT NULL CHECK(length(trim(category_code))>0),
  question TEXT NOT NULL CHECK(length(trim(question))>0),
  answer TEXT NOT NULL CHECK(length(trim(answer))>0),
  UNIQUE(destination_id,question)
);
CREATE INDEX IF NOT EXISTS destination_faq_order ON destination_faqs(destination_id,position,id);

CREATE TABLE IF NOT EXISTS destination_faq_sources (
  faq_id TEXT PRIMARY KEY NOT NULL REFERENCES destination_faqs(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK(length(trim(label))>0),
  url TEXT NOT NULL CHECK(url LIKE 'https://_%')
);

CREATE TABLE IF NOT EXISTS flight_price_history_queries (
  search_key TEXT PRIMARY KEY NOT NULL CHECK(length(search_key)=64),
  criteria_json TEXT NOT NULL CHECK(json_valid(criteria_json))
);
CREATE TABLE IF NOT EXISTS flight_price_history (
  search_key TEXT NOT NULL REFERENCES flight_price_history_queries(search_key) ON DELETE CASCADE,
  observed_on TEXT NOT NULL CHECK(observed_on=date(observed_on,'+0 days') AND date(observed_on,'+0 days') IS NOT NULL),
  amount_minor INTEGER NOT NULL CHECK(typeof(amount_minor)='integer' AND amount_minor>=0),
  currency TEXT NOT NULL CHECK(currency IN ('USD','CNY','TWD')),
  PRIMARY KEY(search_key,observed_on)
) WITHOUT ROWID;

-- integration_stay_rates is a view, so its ownership is validated with
-- triggers plus the same exact-rate join at read time.
CREATE TABLE IF NOT EXISTS stay_rate_booking_links (
  rate_id TEXT PRIMARY KEY NOT NULL,
  stay_id TEXT NOT NULL REFERENCES stays(stay_id),
  provider_label TEXT NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL CHECK(check_out>check_in),
  booking_url TEXT NOT NULL CHECK(booking_url LIKE 'https://_%'),
  is_simulated INTEGER NOT NULL DEFAULT 0 CHECK(is_simulated IN (0,1))
);
CREATE TRIGGER IF NOT EXISTS booking_link_rate_insert BEFORE INSERT ON stay_rate_booking_links
WHEN NOT EXISTS(SELECT 1 FROM integration_stay_rates r WHERE r.id=NEW.rate_id AND r.stay_id=NEW.stay_id
  AND r.provider_label=NEW.provider_label AND r.check_in=NEW.check_in AND r.check_out=NEW.check_out)
BEGIN SELECT RAISE(ABORT,'Booking link must match its stay rate'); END;
CREATE TRIGGER IF NOT EXISTS booking_link_rate_update BEFORE UPDATE OF rate_id,stay_id,provider_label,check_in,check_out
ON stay_rate_booking_links
WHEN NOT EXISTS(SELECT 1 FROM integration_stay_rates r WHERE r.id=NEW.rate_id AND r.stay_id=NEW.stay_id
  AND r.provider_label=NEW.provider_label AND r.check_in=NEW.check_in AND r.check_out=NEW.check_out)
BEGIN SELECT RAISE(ABORT,'Booking link must match its stay rate'); END;
