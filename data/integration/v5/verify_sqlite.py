"""Verify the shipped database without using the extension generator's data model."""
import argparse
import hashlib
import json
import sqlite3
import time
from pathlib import Path

PK_COUNTS={
 'distinct Asia destinations with a round-trip quote':"""SELECT DISTINCT a.destination_id FROM v1_offers o
    JOIN airports a ON a.iata_code=o.first_destination WHERE o.profile='demo' AND o.trip_type='round_trip'""",
 'actual Explore origin-city-week keys':"""SELECT o.first_origin,a.destination_id,strftime('%Y-%W',o.first_date)
    FROM v1_offers o JOIN airports a ON a.iata_code=o.first_destination WHERE o.profile='demo' AND o.trip_type='round_trip'
    GROUP BY 1,2,3""",
 'monthly simulated weather':"SELECT destination_id,month FROM destination_months WHERE weather_source='IEMS5731 classroom simulation'",
 'provider stay-date keys':"SELECT stay_id,check_in,check_out,provider_label FROM stay_provider_rates",
 'daily calendar prices':"""SELECT origin,destination,departure,return_on,cabin,trip_type,adults,children,infants_in_seat,infants_on_lap
       FROM prd_daily_prices WHERE state='priced'""",
 'historical prices':"SELECT origin,destination,observed_on FROM prd_price_history",
 'lodging rules':"SELECT stay_id FROM integration_stay_rules",
}
for trip in ('round_trip','one_way','multi_city'):
    PK_COUNTS[trip]=f"SELECT id FROM v1_offers WHERE profile='demo' AND trip_type='{trip}'"
for column in ('children','infants_in_seat','infants_on_lap'):
    PK_COUNTS[column]=f"SELECT id FROM v1_offers WHERE profile='demo' AND {column}>0"
for t in ('hotel','vacation_rental'):
    PK_COUNTS[t]=f"SELECT destination_id,COALESCE(demo_name_en,stay_id) FROM stays WHERE stay_type='{t}'"
    for tab,col in [('stay_reviews','id'),('stay_photos','id'),('stay_nearby_places','id')]:
        PK_COUNTS[t+':'+tab]=f"SELECT a.{col} FROM {tab} a JOIN stays USING(stay_id) WHERE stay_type='{t}'"
for tab in ('prd_sessions','prd_tracks','prd_saved','prd_feedback','prd_events'):
    col='id' if tab=='prd_sessions' else 'session_id'
    PK_COUNTS[tab]=f"SELECT DISTINCT {col} FROM {tab} WHERE {col} LIKE 'v5-course-synthetic-%'"


def verify(path,original=None):
    started=time.monotonic()
    report={}
    with sqlite3.connect(path.absolute().as_uri()+'?mode=ro',uri=True) as d:
        assert d.execute('PRAGMA integrity_check').fetchone()==('ok',)
        assert d.execute('PRAGMA foreign_key_check').fetchall()==[]
        report['integrity']='ok'
        report['counts']={}
        for t,q in PK_COUNTS.items():
            n=d.execute(f'SELECT count(*) FROM ({q})').fetchone()[0]
            distinct=d.execute(f'SELECT count(*) FROM (SELECT DISTINCT * FROM ({q}))').fetchone()[0]
            assert n==distinct,(t,n,distinct)
            if t!='distinct Asia destinations with a round-trip quote':assert n>10000,(t,n)
            report['counts'][t]=n
        sql={
          'negative/DTO price mismatch': """SELECT count(*) FROM v1_offers WHERE profile='demo'
            AND (amount_minor<0 OR amount_minor<>json_extract(dto_json,'$.totalPrice.amountMinor')
              OR currency<>json_extract(dto_json,'$.totalPrice.currency'))""",
          'unknown keys in flight segments': """SELECT count(*) FROM v1_segments s LEFT JOIN airports a ON a.iata_code=s.origin_id
             LEFT JOIN airports b ON b.iata_code=s.destination_id LEFT JOIN carriers c ON c.carrier_id=s.marketing_airline_code
             WHERE s.profile='demo' AND (a.iata_code IS NULL OR b.iata_code IS NULL OR c.carrier_id IS NULL)""",
          'new itinerary overlap': """SELECT count(*) FROM v1_offer_legs a JOIN v1_offer_legs b
              ON a.profile=b.profile AND a.offer_id=b.offer_id AND a.position+1=b.position
              WHERE a.profile='demo' AND a.offer_id LIKE 'v5-%' AND julianday((SELECT arrive_at FROM v1_segments s
                 WHERE s.profile=a.profile AND s.leg_id=a.leg_id ORDER BY position DESC LIMIT 1))
               >=julianday((SELECT depart_at FROM v1_segments s WHERE s.profile=b.profile AND s.leg_id=b.leg_id AND s.position=0))""",
          'new profile duplicate business key': """SELECT count(*) FROM (
              SELECT trip_type,cabin,adults,children,infants_in_seat,infants_on_lap,
                (SELECT group_concat(leg_id,'|') FROM (SELECT leg_id FROM v1_offer_legs
                  WHERE profile=o.profile AND offer_id=o.id ORDER BY position)) AS legs
              FROM v1_offers o WHERE profile='demo' AND id LIKE 'v5-%' GROUP BY 1,2,3,4,5,6,7 HAVING count(*)>1)""",
          'non-Asia city records':"SELECT count(*) FROM destinations WHERE continent_code<>'AS'",
          'new price/fare tax code gap':"""SELECT count(*) FROM v1_offers WHERE profile='demo' AND id LIKE 'v5-%'
              AND COALESCE(json_array_length(dto_json,'$.fareOptions'),0)<>3""",
          'calendar exactly matches minimum by party':"""SELECT count(*) FROM prd_daily_prices d
              WHERE d.state='priced' AND d.min_minor IS NOT (SELECT min(o.amount_minor) FROM v1_offers o
                 WHERE o.profile='demo' AND o.trip_type=d.trip_type AND o.cabin=d.cabin AND o.first_origin=d.origin
                   AND o.first_destination=d.destination AND o.first_date=d.departure
                   AND o.last_date=CASE WHEN d.return_on='' THEN d.departure ELSE d.return_on END AND o.adults=d.adults
                   AND o.children=d.children AND o.infants_in_seat=d.infants_in_seat AND o.infants_on_lap=d.infants_on_lap)""",
          'stay rates exceed stay capacity': """SELECT count(*) FROM stay_provider_rates p JOIN stays s USING(stay_id)
              WHERE p.stay_id LIKE 'v5-%' AND (p.max_rooms>s.available_rooms OR p.max_guests>s.occupancy_max)""",
          'stay rating differs from new teaching reviews':"""SELECT count(*) FROM stays s
             WHERE s.stay_id LIKE 'v5-%' AND (s.review_count<>3 OR ABS(review_score-(
              SELECT round(avg(score),2) FROM stay_reviews r WHERE r.stay_id=s.stay_id))>.011)""",
        }
        report['invariants']={}
        for key,q in sql.items():
            failures=d.execute(q).fetchone()[0]
            assert not failures,(key,failures)
            report['invariants'][key]=failures
        report['calendar_states']=dict(d.execute('SELECT state,count(*) FROM prd_daily_prices GROUP BY state'))
        report['carrier_dictionary']=d.execute('SELECT count(*) FROM carriers').fetchone()[0]
        assert set(report['calendar_states'])=={'priced','no_price','unavailable'}
        if original:
            d.execute('ATTACH DATABASE ? AS team',(original.absolute().as_uri()+'?mode=ro',))
            for t in ('v1_places','v1_legs','v1_segments','v1_offers','v1_offer_legs'):
                assert not d.execute(f"SELECT * FROM main.{t} WHERE profile='fixture' EXCEPT SELECT * FROM team.{t} WHERE profile='fixture'").fetchall(),t
                assert not d.execute(f"SELECT * FROM team.{t} WHERE profile='fixture' EXCEPT SELECT * FROM main.{t} WHERE profile='fixture'").fetchall(),t
            report['fixture_matches_branch']=True
    # Use a savepoint in an isolated memory schema to test CHECKs. Test the production trigger in a copied segment schema.
    with sqlite3.connect(':memory:') as t,sqlite3.connect(path.absolute().as_uri()+'?mode=ro',uri=True) as d:
        for tab in ('destinations','airports','prd_daily_prices','carriers','v1_legs','v1_segments'):
            t.execute(d.execute('SELECT sql FROM sqlite_master WHERE name=?',(tab,)).fetchone()[0])
            names=[r[1] for r in d.execute(f'PRAGMA table_info({tab})')]
            where=" WHERE iata_code IN ('PVG','HKG')" if tab=='airports' else " WHERE destination_id IN ('shanghai','hong-kong')" if tab=='destinations' else ' LIMIT 1'
            t.executemany(f"INSERT INTO {tab} VALUES ({','.join('?' for _ in names)})",d.execute('SELECT * FROM '+tab+where))
        t.executescript(d.execute("SELECT sql FROM sqlite_master WHERE name='v5_demo_segment_insert'").fetchone()[0]+';')
        failures=["UPDATE destinations SET latitude=123",
                  "UPDATE prd_daily_prices SET min_minor=-1,state='priced'",
                  """INSERT INTO v1_segments SELECT 'demo','invalid',leg_id,position+777,'PVG','HKG',depart_at,
                     arrive_at,'FAKE-INVALID','INVALID' FROM v1_segments LIMIT 1"""]
        for n,q in enumerate(failures):
            t.execute('SAVEPOINT check_constraints')
            try:
                try:t.execute(q)
                except sqlite3.IntegrityError:pass
                else:raise AssertionError((n,q))
            finally:t.execute('ROLLBACK TO check_constraints');t.execute('RELEASE check_constraints')
        report['negative_constraint_writes_rejected']=len(failures)
    with path.open('rb') as f:report['sha256']=hashlib.file_digest(f,'sha256').hexdigest()
    report['seconds']=round(time.monotonic()-started,2)
    return report

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('db',type=Path)
    ap.add_argument('--branch',type=Path)
    a=ap.parse_args()
    print(json.dumps(verify(a.db,a.branch),ensure_ascii=False,indent=2))
