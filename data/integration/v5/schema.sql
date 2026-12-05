CREATE TABLE prd_daily_prices (
 origin TEXT NOT NULL REFERENCES airports(iata_code), destination TEXT NOT NULL REFERENCES airports(iata_code),
 departure TEXT NOT NULL, return_on TEXT NOT NULL DEFAULT '', cabin TEXT NOT NULL, trip_type TEXT NOT NULL,
 adults INTEGER NOT NULL DEFAULT 1 CHECK(adults BETWEEN 1 AND 9),
 children INTEGER NOT NULL DEFAULT 0 CHECK(children>=0),
 infants_in_seat INTEGER NOT NULL DEFAULT 0 CHECK(infants_in_seat BETWEEN 0 AND adults),
 infants_on_lap INTEGER NOT NULL DEFAULT 0 CHECK(infants_on_lap BETWEEN 0 AND adults),
 min_minor INTEGER CHECK(min_minor>=0), state TEXT NOT NULL CHECK(state IN('priced','no_price','unavailable')),
 currency TEXT NOT NULL DEFAULT 'USD' CHECK(currency='USD'),
 CHECK((state='priced') = (min_minor IS NOT NULL)),
 CHECK(adults+children+infants_in_seat+infants_on_lap<=9),
 PRIMARY KEY(origin,destination,departure,return_on,cabin,trip_type,adults,children,infants_in_seat,infants_on_lap)
);
CREATE TABLE prd_price_history (
 origin TEXT NOT NULL REFERENCES airports(iata_code), destination TEXT NOT NULL REFERENCES airports(iata_code),
 observed_on TEXT NOT NULL, amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
 currency TEXT NOT NULL DEFAULT 'USD' CHECK(currency='USD'),
 PRIMARY KEY(origin,destination,observed_on)
);
CREATE TABLE prd_sessions (
 id TEXT PRIMARY KEY, locale TEXT NOT NULL DEFAULT 'en-US', currency TEXT NOT NULL DEFAULT 'USD',
 region TEXT NOT NULL DEFAULT 'US', theme TEXT NOT NULL DEFAULT 'system' CHECK(theme IN('light','dark','system')),
 flight_alerts INTEGER NOT NULL DEFAULT 0 CHECK(flight_alerts IN(0,1)),
 hotel_alerts INTEGER NOT NULL DEFAULT 0 CHECK(hotel_alerts IN(0,1)),
 travel_tips INTEGER NOT NULL DEFAULT 0 CHECK(travel_tips IN(0,1))
);
CREATE TABLE prd_tracks (
 id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES prd_sessions(id), type TEXT NOT NULL CHECK(type IN('flight','hotel')),
 criteria_json TEXT NOT NULL CHECK(json_valid(criteria_json)), created_at TEXT NOT NULL,
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)), UNIQUE(session_id,type,criteria_json)
);
CREATE TABLE prd_saved (
 session_id TEXT NOT NULL REFERENCES prd_sessions(id), property_id TEXT NOT NULL REFERENCES stays(stay_id),
 created_at TEXT NOT NULL, PRIMARY KEY(session_id,property_id)
);
CREATE TABLE prd_feedback (
 id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES prd_sessions(id), type TEXT NOT NULL,
 message TEXT NOT NULL CHECK(length(trim(message)) BETWEEN 1 AND 1200), page TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE prd_events (
 id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES prd_sessions(id), name TEXT NOT NULL,
 payload TEXT NOT NULL CHECK(json_valid(payload)), trace_id TEXT NOT NULL, occurred_at TEXT NOT NULL
);
CREATE TABLE prd_idempotency (
 session_id TEXT NOT NULL REFERENCES prd_sessions(id), method TEXT NOT NULL, path TEXT NOT NULL,
 key TEXT NOT NULL, request_hash TEXT NOT NULL, response_json TEXT NOT NULL CHECK(json_valid(response_json)),
 PRIMARY KEY(session_id,method,path,key)
);
CREATE TABLE integration_stay_rules (
 stay_id TEXT PRIMARY KEY REFERENCES stays(stay_id), check_in_after TEXT NOT NULL,
 check_out_by TEXT NOT NULL, children_rule TEXT NOT NULL, pet_rule TEXT NOT NULL,
 cancellation_rule TEXT NOT NULL, host_label TEXT NOT NULL
);
CREATE TABLE integration_rental_filter_options (
 group_key TEXT NOT NULL, position INTEGER NOT NULL, code TEXT NOT NULL, label TEXT NOT NULL, icon TEXT,
 PRIMARY KEY(group_key,code), UNIQUE(group_key,position)
);
CREATE INDEX v5_matched_offers ON v1_offers(profile,trip_type,cabin,adults,children,infants_in_seat,infants_on_lap,first_date,last_date);
CREATE INDEX v5_nearby_stay ON stay_nearby_places(stay_id,category,id);
CREATE INDEX v5_provider_unique_search ON stay_provider_rates(stay_id,check_in,check_out,provider_label);

-- The shared AB fixture deliberately has no real carrier/catalog data.
CREATE TRIGGER v5_demo_segment_insert BEFORE INSERT ON v1_segments WHEN NEW.profile='demo'
 AND (NOT EXISTS (SELECT 1 FROM carriers WHERE carrier_id=NEW.marketing_airline_code)
 OR NOT EXISTS (SELECT 1 FROM airports WHERE iata_code=NEW.origin_id)
 OR NOT EXISTS (SELECT 1 FROM airports WHERE iata_code=NEW.destination_id))
 BEGIN SELECT RAISE(ABORT,'Unknown demo segment airport or carrier'); END;
CREATE TRIGGER v5_demo_segment_update BEFORE UPDATE OF profile,origin_id,destination_id,marketing_airline_code ON v1_segments
 WHEN NEW.profile='demo' AND (NOT EXISTS (SELECT 1 FROM carriers WHERE carrier_id=NEW.marketing_airline_code)
 OR NOT EXISTS (SELECT 1 FROM airports WHERE iata_code=NEW.origin_id)
 OR NOT EXISTS (SELECT 1 FROM airports WHERE iata_code=NEW.destination_id))
 BEGIN SELECT RAISE(ABORT,'Unknown demo segment airport or carrier'); END;
CREATE TRIGGER v5_carrier_delete BEFORE DELETE ON carriers
 WHEN EXISTS (SELECT 1 FROM v1_segments WHERE profile='demo' AND marketing_airline_code=OLD.carrier_id)
 BEGIN SELECT RAISE(ABORT,'Carrier is referenced by demo segments'); END;
CREATE TRIGGER v5_carrier_update BEFORE UPDATE OF carrier_id ON carriers
 WHEN OLD.carrier_id<>NEW.carrier_id AND EXISTS (SELECT 1 FROM v1_segments WHERE profile='demo' AND marketing_airline_code=OLD.carrier_id)
 BEGIN SELECT RAISE(ABORT,'Carrier is referenced by demo segments'); END;
