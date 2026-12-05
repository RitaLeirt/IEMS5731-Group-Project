-- Run once on an isolated copy of the V3 database with foreign_keys enabled.
CREATE TABLE stay_profiles (
  stay_id TEXT PRIMARY KEY REFERENCES stays(stay_id), description TEXT, hotel_class INTEGER CHECK(hotel_class BETWEEN 1 AND 5),
  property_type TEXT, bedrooms INTEGER CHECK(bedrooms>=0), bathrooms REAL CHECK(bathrooms>=0)
);
CREATE TABLE stay_amenities (stay_id TEXT REFERENCES stays(stay_id), code TEXT NOT NULL, PRIMARY KEY(stay_id,code));
CREATE TABLE stay_reviews (
  id TEXT PRIMARY KEY, stay_id TEXT NOT NULL REFERENCES stays(stay_id), position INTEGER NOT NULL CHECK(position>=0),
  score REAL NOT NULL CHECK(score BETWEEN 0 AND 5), body TEXT NOT NULL CHECK(length(trim(body))>0), source_label TEXT NOT NULL,
  visited_on TEXT, language_code TEXT
);
CREATE INDEX stay_reviews_order ON stay_reviews(stay_id,position,id);
CREATE TABLE stay_review_topics (review_id TEXT REFERENCES stay_reviews(id), topic_code TEXT NOT NULL, PRIMARY KEY(review_id,topic_code));
CREATE TABLE stay_photos (
  id TEXT PRIMARY KEY, stay_id TEXT NOT NULL REFERENCES stays(stay_id), position INTEGER NOT NULL CHECK(position>=0),
  url TEXT NOT NULL, alt TEXT NOT NULL, category TEXT NOT NULL CHECK(category IN ('room','bathroom','exterior','amenity','living_area','kitchen','view','other'))
);
CREATE INDEX stay_photos_order ON stay_photos(stay_id,position,id);
CREATE TABLE stay_provider_rates (
  id TEXT PRIMARY KEY, stay_id TEXT NOT NULL REFERENCES stays(stay_id), check_in TEXT NOT NULL, check_out TEXT NOT NULL CHECK(check_out>check_in),
  max_rooms INTEGER NOT NULL CHECK(max_rooms>=1), max_guests INTEGER NOT NULL CHECK(max_guests>=1),
  nightly_amount_minor INTEGER NOT NULL CHECK(nightly_amount_minor>=0), currency TEXT NOT NULL,
  provider_label TEXT NOT NULL, cancellable INTEGER CHECK(cancellable IN (0,1)), fees_note TEXT, cancellation_note TEXT, provider_logo_url TEXT
);
CREATE INDEX stay_provider_dates ON stay_provider_rates(stay_id,check_in,check_out);
CREATE INDEX IF NOT EXISTS idx_v1_stay_rates_stay_dates ON v1_stay_rates(stay_id,check_in,check_out);
CREATE TABLE stay_locations (stay_id TEXT PRIMARY KEY REFERENCES stays(stay_id), neighborhood TEXT, summary TEXT, score REAL CHECK(score BETWEEN 0 AND 5));
CREATE TABLE stay_nearby_places (id TEXT PRIMARY KEY, stay_id TEXT NOT NULL REFERENCES stays(stay_id), name TEXT NOT NULL, category TEXT NOT NULL,
  lat REAL, lng REAL, distance_meters INTEGER CHECK(distance_meters>=0));
-- Preserve only the legacy attributes the reference demo previously displayed.
-- Newly added properties have no inferred amenities, class, or room layout.
WITH legacy AS (SELECT stay_id,stay_type, CAST(substr(stay_id,-1) AS INTEGER) AS n FROM stays
  WHERE stay_id= 'stay-'||destination_id||'-'||stay_type||'-'||substr(stay_id,-1)
    AND substr(stay_id,-1) IN ('1','2','3'))
INSERT INTO stay_profiles(stay_id,hotel_class,property_type,bedrooms,bathrooms)
SELECT stay_id,CASE WHEN stay_type='hotel' THEN n+2 END,
  CASE WHEN stay_type!='hotel' THEN CASE n WHEN 3 THEN 'houses' ELSE 'apartments' END END,
  CASE WHEN stay_type!='hotel' THEN n END, CASE WHEN stay_type!='hotel' THEN n END FROM legacy;
INSERT INTO stay_amenities SELECT stay_id,'wifi' FROM stay_profiles;
INSERT INTO stay_amenities SELECT stay_id,'air_conditioning' FROM stay_profiles;
INSERT INTO stay_amenities SELECT stay_id,'pool' FROM stay_profiles WHERE hotel_class=5;
INSERT INTO stay_amenities SELECT stay_id,'kitchen' FROM stay_profiles WHERE property_type IS NOT NULL;
-- For a property/date with named supplier inventory, that set is authoritative even if
-- no row can accommodate the party. Other dates continue to consume v1_stay_rates.
CREATE VIEW integration_stay_rates AS
SELECT id,stay_id,check_in,check_out,max_rooms,max_guests,nightly_amount_minor,currency,provider_label,cancellable,fees_note,cancellation_note,provider_logo_url FROM stay_provider_rates
UNION ALL SELECT r.stay_id||':'||r.check_in||':'||r.check_out,r.stay_id,r.check_in,r.check_out,r.max_rooms,r.max_guests,r.nightly_amount_minor,r.currency,'Course demo',NULL,NULL,NULL,NULL
FROM v1_stay_rates r WHERE NOT EXISTS (SELECT 1 FROM stay_provider_rates x WHERE x.stay_id=r.stay_id AND x.check_in=r.check_in AND x.check_out=r.check_out);
