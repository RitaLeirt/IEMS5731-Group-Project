-- Run from the extracted directory with sqlite3 data/explore.sqlite < v1_demo_queries.sql
.headers on
.mode column

-- Independent profiles. Complete itinerary pricing uses integer minor units.
SELECT profile, trip_type, adults, currency, count(*) AS count
FROM v1_offers GROUP BY profile, trip_type, adults, currency ORDER BY 1,2,3;

-- Two fixture combinations share one outbound leg and have independent return legs.
SELECT o.id AS offer_id, o.amount_minor, o.currency, l.position AS direction,
       l.leg_id, s.position AS segment, s.origin_id, s.destination_id, s.depart_at
FROM v1_offers o
JOIN v1_offer_legs l ON (o.profile,o.id)=(l.profile,l.offer_id)
JOIN v1_segments s ON (l.profile,l.leg_id)=(s.profile,s.leg_id)
WHERE o.profile='fixture'
ORDER BY o.id, l.position,s.position;

-- Cheapest PVG -> HKG fixed-date round trip for 2 adults in the demo profile.
SELECT id, first_origin, first_destination, first_date, last_date, amount_minor, currency
FROM v1_offers WHERE profile='demo' AND trip_type='round_trip' AND adults=2
  AND cabin='economy' AND first_origin='PVG' AND first_destination='HKG'
  AND first_date='2027-03-12' AND last_date='2027-03-19'
ORDER BY amount_minor,id LIMIT 5;

-- A hotel and a rental preserve distinct IDs and independent per-night bands.
SELECT r.stay_id,s.stay_type,r.nightly_amount_minor,r.currency,r.source_label
FROM v1_stay_rates r JOIN stays s USING (stay_id)
WHERE s.destination_id='hong-kong' AND r.check_in='2027-03-12' AND r.check_out='2027-03-19'
ORDER BY s.stay_type,r.nightly_amount_minor;
