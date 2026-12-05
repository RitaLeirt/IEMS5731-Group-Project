-- Read-only queries for explore.sqlite. Shell: sqlite3 data/explore.sqlite < demo_queries.sql

-- Repository default, src/App.tsx: PVG -> HKG, 2027-01-07 to 2027-01-14.
-- Repository Explore uses two adult travellers with USD by default.
SELECT f.offer_id, f.depart_date, f.return_date, f.price_hkd AS unit_price_hkd,
       ROUND(2*f.price_hkd*CAST(x.units_per_hkd AS REAL)) AS party_price_usd, f.is_simulated
FROM flight_offers f CROSS JOIN fx_rates x
WHERE f.origin_iata='PVG' AND f.destination_iata='HKG' AND x.currency='USD'
  AND f.trip_type='round_trip' AND f.cabin='economy' AND f.available_seats>=2
  AND f.depart_date='2027-01-07' AND f.return_date='2027-01-14'
ORDER BY party_price_usd,f.outbound_minutes,f.offer_id;

-- All origin routings, including the direct / 1-stop / 2-stop combinations.
SELECT origin_iata,outbound_stops,count(*) AS offers
FROM flight_offers GROUP BY origin_iata,outbound_stops ORDER BY origin_iata,outbound_stops;

-- Genuine Tokyo monthly weather with separately labelled demo popularity.
SELECT month,avg_high_c,avg_low_c,weather_source,weather_observations,popularity,popularity_is_simulated
FROM destination_months WHERE destination_id='tokyo' ORDER BY month;

-- Provenance of lodging name/coordinates and independently simulated metrics.
SELECT stay_type,name_en,place_source,coordinates_are_simulated,nightly_price_hkd,price_is_simulated
FROM stay_cards WHERE destination_id='hong-kong' ORDER BY stay_type,nightly_price_hkd;
