"""Replay the data checks and named Explore scenarios."""
import csv
import json
import sqlite3
from collections import Counter,defaultdict
from datetime import date,datetime
from pathlib import Path

from explore_query import connect, detail, search, airports, DB

ROOT=Path(__file__).resolve().parents[1]
SQLITE=DB
CSV=ROOT/'data'/'csv'
EXPECTED_ORIGINS={'HKG':1080,'SZX':720,'CAN':720,'PVG':360,'SHA':360}

def assert_csv_import(db):
    replica=sqlite3.connect(':memory:')
    replica.executescript((ROOT/'schema.sql').read_text(encoding='utf-8'))
    for table, in db.execute("select name from sqlite_master where type='table' and name not like 'sqlite_%' order by rowid"):
        path=CSV/f'{table}.csv'
        rows=db.execute(f'SELECT * FROM {table} ORDER BY rowid').fetchall()
        with path.open(encoding='utf-8',newline='') as f:
            reader=csv.reader(f)
            fields=next(reader)
            definitions=db.execute(f'PRAGMA table_info({table})').fetchall()
            columns=[r[1] for r in definitions]
            casts=[{'INTEGER':int,'REAL':float}.get(r[2],str) for r in definitions]
            assert fields==columns,(table,fields,columns)
            replica.executemany(f"INSERT INTO {table} VALUES ({','.join('?' for _ in fields)})",
                                ([cast(value) if value!='' else None for cast,value in zip(casts,row)] for row in reader))
        assert [tuple(row) for row in rows]==replica.execute(f'SELECT * FROM {table} ORDER BY rowid').fetchall(),table
    assert replica.execute('PRAGMA foreign_key_check').fetchall()==[]
    return True

def check_segments(db):
    itinerary=defaultdict(list)
    for r in db.execute('SELECT * FROM flight_legs ORDER BY offer_id,direction,leg_no'):
        itinerary[(r['offer_id'],r['direction'])].append(r)
    for offer in db.execute('SELECT * FROM flight_offers'):
        a,b=offer['origin_iata'],offer['destination_iata']
        for direction,origin,target,prefix in (('outbound',a,b,'outbound'),('return',b,a,'return')):
            legs=itinerary[(offer['offer_id'],direction)]
            if prefix=='return' and offer['trip_type']=='one_way':
                assert not legs
                continue
            assert len(legs)==offer[prefix+'_stops']+1
            assert legs[0]['origin_iata']==origin and legs[-1]['destination_iata']==target
            dates=[]
            for i,r in enumerate(legs):
                depart,arrive=map(datetime.fromisoformat,(r['departure_at'],r['arrival_at']))
                assert int((arrive-depart).total_seconds()/60)==r['duration_minutes']>0
                if i:
                    assert dates[-1][1]<depart and legs[i-1]['destination_iata']==r['origin_iata']
                dates.append((depart,arrive))
            assert int((dates[-1][1]-dates[0][0]).total_seconds()/60)==offer[prefix+'_minutes']
            date_key='depart_date' if prefix=='outbound' else 'return_date'
            assert dates[0][0].date().isoformat()==offer[date_key]
        if offer['return_date']:
            days=(date.fromisoformat(offer['return_date'])-date.fromisoformat(offer['depart_date'])).days
            assert days==offer['trip_nights']>0

def verify():
    with connect() as db:
        assert [r[0] for r in db.execute('PRAGMA integrity_check')]==['ok']
        assert not db.execute('PRAGMA foreign_key_check').fetchall()
        assert dict(db.execute('SELECT origin_iata,COUNT(*) FROM flight_offers GROUP BY origin_iata'))==EXPECTED_ORIGINS
        assert db.execute('SELECT COUNT(DISTINCT f.origin_iata||a.destination_id) FROM flight_offers f JOIN airports a ON a.iata_code=f.destination_iata').fetchone()[0]==108
        assert db.execute('SELECT COUNT(*) FROM destination_months WHERE weather_observations IS NOT NULL').fetchone()[0]==600
        assert {r[0] for r in db.execute('SELECT DISTINCT snapshot_date FROM fx_rates')}=={'2026-12-03'}
        assert len(db.execute('SELECT DISTINCT currency FROM fx_rates').fetchall())==6
        assert all(r['code'] in ('PVG','SHA') for r in airports(db,'上海',True))
        assert {x['code'] for x in airports(db,'上海',True)}=={'PVG','SHA'}
        check_segments(db)
        assert_csv_import(db)
        sample=dict(origin=['PVG'],destination={'kind':'city','id':'hkg'},dateMode='fixed',
                    depart='2027-01-07',returnDate='2027-01-14',passengers={'adult':2},currency='USD')
        hits=search(db,sample)
        assert len(hits)==1 and hits[0]['destination']['id']=='hkg'
        hkg=hits[0]
        expected={'repository_default':{'request':sample,'result':hkg}}
        assert detail(db,'hkg',sample)['offerId']==hkg['offerId']
        assert detail(db,'hkg',sample)['destination']['price']==hkg['destination']['price']
        expected['repository_default']['lodging_types']={}
        for kind in ('hotel','vacation_rental'):
            view=detail(db,'hkg',sample,kind)
            assert {x['type'] for x in view['stays']}=={kind}
            assert {x['checkIn'] for x in view['stays']}=={'2027-01-07'}
            assert {x['checkOut'] for x in view['stays']}=={'2027-01-14'}
            assert {x['nights'] for x in view['stays']}=={7}
            expected['repository_default']['lodging_types'][kind]=len(view['stays'])
        jp=dict(origin=['HKG','SZX'],destination={'kind':'country','id':'JP'},dateMode='fixed',
                depart='2026-12-11',returnDate='2026-12-18')
        nonstop=search(db,{**jp,'maxStops':0})
        upto2=search(db,{**jp,'maxStops':2,'airlines':['KE']})
        assert len(nonstop)>=3 and all(r['destination']['stops']==0 for r in nonstop)
        assert upto2 and all(r['destination']['stops']==2 for r in upto2)
        selected=next(x for x in nonstop if x['destination']['id']=='nrt')
        exact_tokyo={**jp,'destination':{'kind':'city','id':'nrt'},'maxStops':0}
        prices={}
        for currency in ('USD','HKD','CNY','JPY','EUR','GBP'):
            request={**exact_tokyo,'currency':currency}
            found=search(db,request)[0]
            single=detail(db,'tokyo',request)
            assert found['offerId']==single['offerId']
            assert found['destination']['price']==single['destination']['price']
            assert search(db,{**request,'maxPrice':found['destination']['price']})
            assert not search(db,{**request,'maxPrice':found['destination']['price']-1})
            prices[currency]=found['destination']['price']
        assert detail(db,'tokyo',jp)['months'][0]['weather_observations']>270
        assert not search(db,{**jp,'carryOnBags':10})
        zero={'north':2,'south':-2,'east':2,'west':-2}
        assert not search(db,{**jp,'bounds':zero})
        one=search(db,dict(origin=['HKG'],destination={'kind':'airport','id':'NRT'},tripType='one_way',
                           dateMode='fixed',depart='2026-12-11'))
        assert one and one[0]['returnDate'] is None
        assert search(db,{'origin':['PVG'],'destination':{'kind':'continent','id':'EU'}})
        assert search(db,{'origin':['HKG'],'destination':{'kind':'country','id':'JP'},'stayPreset':'weekend'})
        expected['hong_kong_and_shenzhen_to_japan']=dict(request=jp,nonstop=len(nonstop),two_stop_fixture=len(upto2),
                                                       tokyo_offer=selected['offerId'],prices=prices)
        expected['counts']={'offers':sum(EXPECTED_ORIGINS.values()),'origins':EXPECTED_ORIGINS}
        expected['checks']=[
            'SQLite integrity/foreign keys','all CSV imports match SQLite','all flight segment and chronology checks',
            'fixed and flexible dates','map bounds and no results','stops and airline filters',
            'same offer and fare in list and detail','currency, price cap and carry-on filters',
            'hotel/rental options and checked-in nights','real monthly weather for all destinations',
        ]
        return expected

if __name__=='__main__':
    print(json.dumps(verify(),ensure_ascii=False,indent=2))
