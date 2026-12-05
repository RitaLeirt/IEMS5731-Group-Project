"""Build the V5 teaching database from the team's Asia snapshot and the delivered V4 file."""
import argparse
import base64
import csv
import hashlib
import json
import math
import shutil
import sqlite3
import struct
import zlib
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from zoneinfo import ZoneInfo

from legacy_flights import dump, money, ref, write_offer

ROOT=Path(__file__).resolve().parent
PAX=('adults','children','infantsInSeat','infantsOnLap')
ADULT=(1,0,0,0)
START=date(2026,12,5)
SNAPSHOT='2026-12-05T00:00:00Z'
AMENITIES=('wifi','fitness_centre','air_conditioning','child_friendly','pool','pet_friendly','hot_tub','kitchen','patio_or_deck','outdoor_grill','cot','fireplace')
TYPES=('houses','apartments','bungalows','villas','cottages','houseboats','cabins','other')
GALLERY=('room','living_area','kitchen','bathroom','view')


def number(*parts):
    return int.from_bytes(hashlib.blake2s('|'.join(map(str,parts)).encode(),digest_size=8).digest(),'big')


def img(key,category):
    # Shared-style raster placeholder, with the category and resource ID in PNG metadata.
    seed=number(key,category)
    w,h=32,20
    pixels=b''.join(b'\0'+b''.join(bytes(((seed>>(15+i*7)&127)+35+((x+y)//7)%3*12 for i in range(3)))
                    for x in range(w)) for y in range(h))
    def chunk(t,b):
        content=t+b
        return struct.pack('>I',len(b))+content+struct.pack('>I',zlib.crc32(content))
    raw=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))
    raw+=chunk(b'tEXt',('Description\0Teaching illustration '+category+' '+key).encode())+chunk(b'IDAT',zlib.compress(pixels))+chunk(b'IEND',b'')
    return 'data:image/png;base64,'+base64.b64encode(raw).decode()


def import_geography(db,source,airport_csv):
    with airport_csv.open(newline='',encoding='utf-8-sig') as f:
        raw={x['iata_code']:x for x in csv.DictReader(f) if len(x['iata_code'])==3 and x['continent']=='AS'}
    airports={r['iata_code']:r['destination_id'] for r in db.execute('SELECT iata_code,destination_id FROM airports')}
    original=set(airports)
    city_map={}
    v4_airports=[r for r in source.execute('SELECT * FROM prd_airports WHERE searchable=1 ORDER BY code') if r['code'] in raw or r['code'] in airports]
    v4_cities={r['id']:r for r in source.execute('SELECT * FROM prd_cities')}
    country={r[0]:(r[1],r[2],r[3]) for r in db.execute('SELECT country_code,country_name_en,country_name_zh_tw,region_code FROM destinations ORDER BY destination_id')}
    for a in v4_airports:
        if a['code'] in airports:city_map.setdefault(a['city_id'],airports[a['code']])
    for a in v4_airports:
        code=a['code']
        c=v4_cities[a['city_id']]
        key=city_map.setdefault(c['id'],c['id'])
        if code in airports:continue
        if not db.execute('SELECT 1 FROM destinations WHERE destination_id=?',(key,)).fetchone():
            en,zh,region=country.get(c['country'],(c['country'],c['country'],'asia'))
            db.execute('INSERT INTO destinations VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)',
              (key,c['name'],c['name'],c['country'],region,'AS',zh,en,c['latitude'],c['longitude'],c['timezone'],
               'GeoNames (CC BY 4.0)',c['id'].removeprefix('geo-'),key,'亞洲課堂演示目的地'))
            dto=dict(ref('city',key),name=c['name'],countryCode=c['country'],timezone=c['timezone'],
                     location=dict(lat=c['latitude'],lng=c['longitude']),airportCode=None)
            db.execute("INSERT INTO v1_places VALUES ('demo','city',?,?)",(key,dump(dto)))
            art=img(key,'city')
            db.execute('INSERT INTO destination_images VALUES (?,?,?,?,?,?,?,?,?)',
                      (key,c['name']+' teaching illustration',art,art,'Course demo','Project-owned illustration','',
                       'Local simulation','2026-12-05'))
        airports[code]=key
        info=raw[code]
        db.execute('INSERT INTO airports VALUES (?,?,?,?,?,?,?,?,?,?,?)',
                  (code,key,a['name'],a['name'],info['icao_code'] or None,a['latitude'],a['longitude'],a['timezone'],0,'OurAirports',info['id']))
        dto=dict(ref('airport',code),name=a['name'],cityId=key,countryCode=a['country'],timezone=a['timezone'],
                 airportCode=code,location=dict(lat=a['latitude'],lng=a['longitude']))
        db.execute("INSERT INTO v1_places VALUES ('demo','airport',?,?)",(code,dump(dto)))
    return airports,city_map,original


def fares(id,minor,seats,cabin,bags,carry):
    return [dict(id=f'{id}:{tier}',label=label,providerLabel='Simulated Air Desk',
                 totalPrice=money(minor+per_seat*seats),carryOnIncluded=carry,checkedBagsIncluded=bags+i,
                 refundable=bool(i==2),changeFee=money((5200,2000,0)[i]*seats),
                 baggageNote='Simulation, allowance per seated traveller.',
                 termsNote=('Changes incur a demo fee.','Seat choice and a lower change fee.','Refundable before departure in the demo.')[i])
            for i,(tier,label,per_seat) in enumerate((('light','Light',0),('standard','Standard',2300),('flex','Flex',5700)))]


def seed_flights(db,source,airports,original):
    counters=Counter()
    seen=set()
    samples={}
    connected=defaultdict(dict)
    segments=list(source.execute("""SELECT id,trip_type,cabin,first_origin,first_destination,first_date,dto_json,amount_minor
                                  FROM v1_offers WHERE profile='prd' AND id LIKE 'p4-%' ORDER BY first_date,id"""))
    def put(id,trip,cabin,legs,party,minor,available=9,extra=None):
        key=(trip,cabin,tuple(party),tuple(l['id'] for l in legs))
        if key in seen:return False
        seen.add(key)
        if any(datetime.fromisoformat(a['segments'][-1]['arriveAt'])>=datetime.fromisoformat(b['segments'][0]['departAt'])
               for a,b in zip(legs,legs[1:])):return False
        if not all(s[r]['id'] in airports for l in legs for s in l['segments'] for r in ('origin','destination')):return False
        seats=sum(party[:3])
        carry=1
        bags=int(cabin!='economy' or number(id)%3==0 or id=='v5-prd-s13-spring')
        emissions=sum(s.get('emissionsKg') or 0 for l in legs for s in l['segments'])
        dto=dict(id=id,legs=legs,totalPrice=money(minor),bestScore=max(28,98-sum(l['stops'] for l in legs)*8),
                 availableSeats=max(available,seats),carryOnIncluded=carry,checkedBagsIncluded=bags,
                 emissionsKg=emissions or None,emissionsComparisonPercent=(number(id)%46)-24 if emissions else None,
                 fareOptions=fares(id,minor,seats,cabin,bags,carry),sourceLabel='IEMS5731 simulated teaching data')
        if extra:dto.update(extra)
        write_offer(db,'demo',trip,cabin,dict(zip(PAX,party)),dto,'V5 Asia synthetic fare / V4 schedule reuse')
        counters[trip]+=1
        if party[1]:counters['children']+=1
        if party[2]:counters['infantsInSeat']+=1
        if party[3]:counters['infantsOnLap']+=1
        return True

    for row in segments:
        off=json.loads(row['dto_json'])
        legs=off['legs']
        if not all(s[r]['id'] in airports for l in legs for s in l['segments'] for r in ('origin','destination')):continue
        trip,cabin=row['trip_type'],row['cabin']
        first=legs[0]['segments'][0]
        a,b=first['origin']['id'],legs[0]['segments'][-1]['destination']['id']
        dep=first['departAt'][:10]
        connected[a,cabin,dep][legs[0]['id']]=legs[0]
        if trip=='round_trip':
            ret=legs[-1]['segments'][0]['departAt'][:10]
            if a in ('PVG','SHA','HKG','SZX','CAN') and b in original and dep<'2027-02-01':
                if a=='PVG' and b=='HKG' and dep=='2027-01-08' and ret=='2027-01-15' and cabin=='economy':
                    samples.setdefault('family',(legs,row['amount_minor']))
                continue
        if trip=='one_way' and a in original and b in original and dep<'2027-02-01':continue
        put('v5-'+row['id'],trip,cabin,legs,ADULT,row['amount_minor'],off.get('availableSeats') or 1)
        if trip=='round_trip' and cabin=='economy':
            if a in ('PVG','SHA','HKG','SZX','CAN'):
                put('v5-'+row['id']+'-2a',trip,cabin,legs,(2,0,0,0),2*row['amount_minor'])
            for mark,p,mult in (('children',(1,1,0,0),175),('infantsInSeat',(1,0,1,0),165),('infantsOnLap',(1,0,0,1),110)):
                if counters[mark]<10200:
                    put('v5-'+row['id']+'-'+mark,trip,cabin,legs,p,(row['amount_minor']*mult+50)//100)

    # Build open-jaw alternatives from distinct V4 inventory legs separated by an overnight stop.
    for (a,cabin,dep), first_legs in sorted(connected.items()):
        if counters['multi_city']>=10200:break
        if cabin!='economy':continue
        for leg in first_legs.values():
            b=leg['segments'][-1]['destination']['id']
            for gap in (2,4,6):
                d=str(date.fromisoformat(dep)+timedelta(days=gap))
                for other in connected.get((b,cabin,d),{}).values():
                    c=other['segments'][-1]['destination']['id']
                    if c in (a,b) or airports[c] in (airports[a],airports[b]):continue
                    id='v5-multi-'+hex(number(leg['id'],other['id']))[2:]
                    minor=21500+((leg['durationMinutes']+other['durationMinutes'])*37)+number(id)%9000
                    put(id,'multi_city',cabin,[leg,other],ADULT,minor)
                if counters['multi_city']>=10200:break
    if db.execute('SELECT count(*) FROM v1_offers WHERE profile=\'demo\' AND trip_type=\'one_way\'').fetchone()[0]<=10000:
        for _,legs in sorted(connected.items()):
            for leg in legs.values():
                dep=leg['segments'][0]['departAt'][:10]
                if dep<'2027-02-01':continue
                cabin=leg['segments'][0]['cabin']
                id='v5-solo-'+hex(number(leg['id']))[2:]
                if put(id,'one_way',cabin,[leg],ADULT,8800+leg['durationMinutes']*37) and counters['one_way']>=10200:break
            if counters['one_way']>=10200:break

    zones={x[0]:x[1] for x in db.execute('SELECT iata_code,timezone FROM airports')}
    def anchor(tag,a,b,d,airline='MU',flight='SIM MU',hour=9,mins=0,duration=180):
        t=datetime.combine(date.fromisoformat(d),datetime.min.time(),ZoneInfo(zones[a])).replace(hour=hour,minute=mins)
        arrival=(t+timedelta(minutes=duration)).astimezone(ZoneInfo(zones[b]))
        s=dict(id=tag+':1',origin=ref('airport',a),destination=ref('airport',b),departAt=t.isoformat(),arriveAt=arrival.isoformat(),
               marketingAirlineCode=airline,operatingAirlineCode=airline,flightNumber=flight,aircraft='Airbus A320',
               cabin='economy',emissionsKg=237,departureTerminal='2',arrivalTerminal='1')
        return dict(id=tag,segments=[s],durationMinutes=duration,stops=0)
    db.execute('INSERT OR IGNORE INTO carriers VALUES (?,?,?,?,?,?,0)',('9C','春秋航空','Spring Airlines','9C',None,'https://en.ch.com/pages/help/9C'))
    out=anchor('v5-prd-8715','PVG','HKG','2027-01-07','9C','9C 8715',9,15)
    back=anchor('v5-prd-8716','HKG','PVG','2027-01-14','9C','9C 8716',16,0)
    put('v5-prd-s13-spring','round_trip','economy',[out,back],(2,0,0,0),38900)
    family=[anchor('v5-jan-family-out','PVG','HKG','2027-01-08'),anchor('v5-jan-family-back','HKG','PVG','2027-01-15')]
    for key,party,price in [('child',(1,1,0,0),42600),('infant-seat',(1,0,1,0),43600),('infant-lap',(1,0,0,1),44600)]:
        put('v5-family-'+key,'round_trip','economy',family,party,price)
    chain=('HKG','PVG','BKK','SIN','NRT','ICN')
    leg_data=[anchor(f'v5-show-multi-{i}',a,b,str(date(2027,1,14)+timedelta(days=2*i)),duration=210)
              for i,(a,b) in enumerate(zip(chain,chain[1:]))]
    for n in range(2,6):put('v5-show-multi-'+str(n)+'-legs','multi_city','economy',leg_data[:n],ADULT,24000*n)
    print('Inserted offer profiles',dict(counters),flush=True)


def seed_dates(db):
    db.execute("""INSERT INTO prd_daily_prices(origin,destination,departure,return_on,cabin,trip_type,
            adults,children,infants_in_seat,infants_on_lap,min_minor,state)
            SELECT first_origin,first_destination,first_date,CASE WHEN trip_type='one_way' THEN '' ELSE last_date END,
            cabin,trip_type,adults,children,infants_in_seat,infants_on_lap,MIN(amount_minor),'priced' FROM v1_offers
            WHERE profile='demo' AND trip_type IN ('one_way','round_trip') AND currency='USD'
            GROUP BY 1,2,3,4,5,6,7,8,9,10""")
    gaps=[]
    for k in range(-4,185):
        d=START+timedelta(days=k)
        for a,b in (('PVG','HKG'),('PVG','NRT'),('HKG','PVG')):
            for c in ('economy','premium_economy','business','first'):
                gaps.append((a,b,str(d),str(d+timedelta(days=7)),c,'round_trip','unavailable' if k<0 or k>180 else 'no_price'))
    db.executemany("""INSERT OR IGNORE INTO prd_daily_prices(origin,destination,departure,return_on,cabin,trip_type,state)
                       VALUES (?,?,?,?,?,?,?)""",gaps)
    quotes=db.execute("""SELECT origin,destination,min(min_minor) FROM prd_daily_prices
                         WHERE state='priced' GROUP BY origin,destination ORDER BY origin,destination""").fetchall()
    history=[(a,b,str(START-timedelta(days=1+3*n)),max(1,round(m*(88+number(a,b,n)%34)/100)))
             for a,b,m in quotes for n in range(20)]
    db.executemany("INSERT INTO prd_price_history(origin,destination,observed_on,amount_minor) VALUES (?,?,?,?)",history)


def seed_stays(db,source,city_map):
    cities={r['destination_id']:r for r in db.execute('SELECT * FROM destinations ORDER BY destination_id')}
    keys=defaultdict(list)
    for r in source.execute('SELECT * FROM prd_properties ORDER BY city_id,kind,id'):
        if r['city_id'] in city_map:keys[city_map[r['city_id']],r['kind']].append(r)
    windows=defaultdict(list)
    for a,b,c in db.execute("""SELECT DISTINCT a.destination_id,o.first_date,o.last_date
              FROM v1_offers o JOIN airports a ON a.iata_code=o.first_destination
              WHERE o.profile='demo' AND o.trip_type='round_trip' AND o.last_date>o.first_date
              ORDER BY a.destination_id,o.first_date,o.last_date"""):
        windows[a].append((b,c))
    old_weather=defaultdict(list)
    for r in source.execute('SELECT * FROM prd_weather ORDER BY city_id,month'):
        if r['city_id'] in city_map:old_weather[city_map[r['city_id']]].append(r)
    old_rates=defaultdict(list)
    for r in source.execute('SELECT * FROM prd_stay_rates ORDER BY property_id,date'):
        old_rates[r['property_id']].append(r)
    hotels=('Cedar Court','Lantern Inn','Jade Garden','Cloud Pavilion','Stone Terrace','Harbour Lodge','Lotus Courtyard')
    rentals=('Willow Flat','Maple Studio','Harbour House','Lotus Suite','Cobalt Terrace','Jade Loft','Bamboo Cottage')
    providers=('Asia Course Stays','Classroom Rooms')
    nightly={}
    special=set(r[0] for r in db.execute("SELECT stay_id FROM stays"))
    count=Counter()
    per_city=math.ceil(10240/len(cities))
    def one_stay(city,kind,ix,v4=None):
        s=number(city['destination_id'],kind,ix)
        cid=city['destination_id']
        hotel=kind=='hotel'
        typ='hotel' if hotel else 'vacation_rental'
        id=f'v5-{typ}-{cid}-{ix+1:03}'
        details=v4 is not None
        name=(v4['title'] if details else f'{(hotels if hotel else rentals)[s%7]} {city["name_en"]} {ix+1} (Demo)')
        lat=v4['latitude'] if details else city['latitude']+((s%97)-48)/15000
        lng=v4['longitude'] if details else city['longitude']+(((s//97)%97)-48)/15000
        maxguests=(v4['sleeps'] if details else 2+s% (3 if hotel else 7))
        rooms=1+s%4 if hotel else 1
        policies=dict(child='Children welcome with an adult. A cot is subject to demo inventory.',
                      pet='Pets allowed with prior demo confirmation.' if s%5==0 else 'Pets are not permitted.',
                      cancel='Free cancellation before the simulated cutoff.')
        content='Fictional teaching property. Room, provider and location data are simulated.'
        typecode=None if hotel else v4['property_type'] if details else TYPES[s%len(TYPES)]
        rating=round((5+(s%5)/2+3.5+(s%7)/4+3.5)/3,2)
        db.execute("""INSERT INTO stays(stay_id,destination_id,stay_type,demo_name_zh_tw,demo_name_en,
                    latitude,longitude,place_source,place_is_simulated,coordinates_are_simulated,review_score,review_count,
                    nightly_price_hkd,occupancy_max,available_rooms,currency,price_is_simulated,reviews_are_simulated,inventory_is_simulated)
                    VALUES (?,?,?,?,?,?,?,'V5 classroom inventory',1,1,?,3,?,?,?,'HKD',1,1,1)""",
                   (id,cid,typ,'教學住宿 '+str(ix+1),name,lat,lng,min(5,rating),450+s%1150,maxguests,rooms))
        db.execute('INSERT INTO stay_profiles VALUES (?,?,?,?,?,?)',
                   (id,content,v4['stars'] if details and hotel else 2+s%4 if hotel else None,typecode,
                    None if hotel else v4['bedrooms'] if details else 1+s%6,
                    None if hotel else v4['bathrooms'] if details else 1+((s//97)%5)+(s%2)*.5))
        db.execute('INSERT INTO integration_stay_rules VALUES (?,?,?,?,?,?,?)',
                   (id,'15:00' if s%2 else '14:00','11:00' if s%3 else '12:00',policies['child'],policies['pet'],policies['cancel'],'Course demo host'))
        amen={'wifi','air_conditioning'}
        if details:amen.update(r[0] for r in source.execute('SELECT code FROM prd_amenities WHERE property_id=?',(v4['id'],)))
        amen.update(x for n,x in enumerate(AMENITIES+(('spa','free_parking') if hotel else ())) if (s>>(2*n))%4==0)
        if not hotel:amen.add('kitchen')
        db.executemany('INSERT INTO stay_amenities VALUES (?,?)',[(id,x) for x in sorted(amen)])
        reused=[] if not details else source.execute('SELECT * FROM prd_reviews WHERE property_id=? ORDER BY id',(v4['id'],)).fetchall()
        actual=[]
        for i,topic in enumerate(('comfort','transport','cleanliness')):
            reviewid=f'{id}:review:{i}'
            if i<len(reused):
                r=reused[i]
                score=r['score']/2
                review,visited=r['text'],r['visited_on']
            else:
                score=round(3.5+(number(id,i)%16)/10,1)
                review=f'Demo visit to {name}: '+('the bedding was quiet and comfortable.' if i==0 else 'the illustrated station walk was easy to follow.' if i==1 else 'the room matched the classroom examples.')
                visited=str(START-timedelta(days=3+number(id,i)%225))
            actual.append(score)
            db.execute('INSERT INTO stay_reviews VALUES (?,?,?,?,?,?,?,?)',(reviewid,id,i,score,review,'Course guest simulation',visited,'en'))
            db.execute('INSERT INTO stay_review_topics VALUES (?,?)',(reviewid,topic))
        db.execute('UPDATE stays SET review_score=? WHERE stay_id=?',(round(sum(actual)/len(actual),2),id))
        db.executemany('INSERT INTO stay_photos VALUES (?,?,?,?,?,?)',
            [(f'{id}:{cat}',id,i,img(id,cat),f'Fictional {cat.replace("_"," ")} illustration for {name}',cat)
             for i,cat in enumerate(GALLERY)])
        area=v4['district'] if details else ('Old quarter','River district','Station district','City centre')[s%4]
        score=v4['neighbourhood_rating'] if details else round(3.3+(s%18)/10,1)
        db.execute('INSERT INTO stay_locations VALUES (?,?,?,?)',(id,area,'Fictional teaching neighbourhood.',score))
        known={} if not details else {k['category']:k for k in source.execute('SELECT * FROM prd_nearby WHERE property_id=?',(v4['id'],))}
        for i,(cat,label) in enumerate([('sight','Local square'),('restaurant','Neighbourhood café'),('airport','Course air terminal'),('transit','Sample transit stop')]):
            raw=known.get(dict(restaurant='restaurants',airport='airports',transit='public_transport').get(cat,''))
            db.execute('INSERT INTO stay_nearby_places VALUES (?,?,?,?,?,?,?)',(id+':'+cat,id,raw['label'] if raw else label,cat,
                raw['latitude'] if raw else lat+.002*(i+1),raw['longitude'] if raw else lng+.003*(i+1),
                int(raw['distance_minutes']*58) if raw else 260+number(id,cat)%2200))
        # One price row represents one supplier's reservation for the entire requested interval.
        market=windows[cid]
        use=market[(ix*3)%len(market):(ix*3)%len(market)+3] if market else []
        target=set(use)|{('2027-01-07','2027-01-14')}
        base=5500+s%19300
        v4_daily={r['date']:r['amount_minor'] for r in old_rates[v4['id']] if r['provider']=='Course Stay Desk'} if details else {}
        for date_from,date_to in sorted(target):
            days=(date.fromisoformat(date_to)-date.fromisoformat(date_from)).days
            complete=[v4_daily.get(str(date.fromisoformat(date_from)+timedelta(days=n))) for n in range(days)]
            amount=int((Decimal(sum(complete))/days).quantize(Decimal(1),ROUND_HALF_UP)) if complete and all(complete) else base+number(id,date_from)%2800
            for n,provider in enumerate(providers):
                db.execute('INSERT INTO stay_provider_rates VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
                    (f'{id}:{date_from}:{date_to}:{n}',id,date_from,date_to,rooms,maxguests,amount+n*1250,'USD',provider,
                     int(n==0),'Simulated taxes included.',policies['cancel'] if n==0 else 'Non-refundable in the demo.',None))
        count[kind]+=1

    for cid,city in cities.items():
        months={r['month']:r for r in old_weather.get(cid,())}
        for m in range(1,13):
            r=months.get(m)
            temp=round(23-.38*abs(city['latitude'])+(math.sin(m*math.tau/12-2)*abs(city['latitude'])*.26),1)
            ph=(r['popularity'] if r else max(1,min(5,round((temp-5)/5))))
            db.execute("""INSERT INTO destination_months(destination_id,month,avg_high_c,avg_low_c,weather_indicator_type,
                         weather_indicator_value,weather_source,popularity,season,popularity_source,popularity_is_simulated)
                         VALUES(?,?,?,?,'demo_sky',?,'IEMS5731 classroom simulation',?,?, 'IEMS5731 classroom simulation',1)
                         ON CONFLICT(destination_id,month) DO UPDATE SET avg_high_c=excluded.avg_high_c,avg_low_c=excluded.avg_low_c,
                         weather_indicator_type=excluded.weather_indicator_type, weather_indicator_value=excluded.weather_indicator_value,
                         weather_observations=NULL,weather_source=excluded.weather_source,weather_source_url=NULL,weather_period_start=NULL,
                         weather_period_end=NULL,popularity=excluded.popularity,season=excluded.season,popularity_source=excluded.popularity_source""",
                       (cid,m,r['high_c'] if r else temp+8,r['low_c'] if r else temp,r['sky'] if r else ('clear','cloudy','rain')[m%3],
                        'high' if ph>=4 else 'low' if ph<=2 else 'moderate','peak' if ph>=4 else 'low' if ph<=2 else 'shoulder'))
        for kind in ('hotel','rental'):
            for i in range(per_city):
                v4=keys[cid,kind]
                one_stay(city,kind,i,v4[i] if i<len(v4) else None)

    for id in sorted(special):
        db.execute('INSERT INTO integration_stay_rules VALUES (?,?,?,?,?,?,?)',
                   (id,'15:00','11:00','Children welcome with an adult.','Pets are not permitted.',
                    'See the selected simulated provider rate.','Course demo host'))
        for i,cat in enumerate(GALLERY,10):
            if db.execute('SELECT 1 FROM stay_photos WHERE stay_id=? AND category=?',(id,cat)).fetchone():continue
            db.execute('INSERT INTO stay_photos VALUES (?,?,?,?,?,?)',
                       (id+':v5:'+cat,id,i,img(id,cat),f'Fictional {cat} illustration',cat))
    # Match pricing for at least three actual properties of each type on every priced Explore city-window.
    rates=[]
    for cid,market in sorted(windows.items()):
        for typ in ('hotel','vacation_rental'):
            selected=db.execute('SELECT * FROM stays WHERE destination_id=? AND stay_type=? ORDER BY stay_id LIMIT 3',(cid,typ)).fetchall()
            for x in selected:
                seen={(r[0],r[1]) for r in db.execute('SELECT check_in,check_out FROM stay_provider_rates WHERE stay_id=?',(x['stay_id'],))}
                for a,b in market:
                    if (a,b) in seen:continue
                    for n,provider in enumerate(providers):
                        amount=round(x['nightly_price_hkd']*100/7.8)+number(x['stay_id'],a)%800+n*1300
                        rates.append((f'{x["stay_id"]}:added:{a}:{b}:{n}',x['stay_id'],a,b,x['available_rooms'],x['occupancy_max'],
                                      amount,'USD',provider,int(n==0),'Simulated taxes included.','Demo policy',None))
    db.executemany('INSERT INTO stay_provider_rates VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',rates)
    options=[('amenities',i,x,x.replace('_',' ').title(),x) for i,x in enumerate(AMENITIES)]
    options.extend(('propertyTypes',i,x,x.title(),None) for i,x in enumerate(TYPES))
    options.extend(('guestRatings',i,x,l,None) for i,(x,l) in enumerate((('any','Any'),('3.5','3.5+'),('4.0','4.0+'),('4.5','4.5+'))))
    options.extend(('roomOptions',i,str(i),f'{i}+',None) for i in range(6))
    db.executemany('INSERT INTO integration_rental_filter_options VALUES (?,?,?,?,?)',options)
    print('Inserted lodging',dict(count),'supplementary provider rates',len(rates),flush=True)


def seed_state(db):
    # Public demo catalogue has no state. Use 10,001 pseudonymous, reserved QA sessions in a separable namespace.
    routes=db.execute("""SELECT DISTINCT origin,destination,departure,return_on,cabin FROM prd_daily_prices
            WHERE trip_type='round_trip' AND state='priced' ORDER BY departure,origin,destination,return_on,cabin LIMIT 10001""").fetchall()
    props=db.execute("SELECT stay_id FROM stays ORDER BY stay_id LIMIT 10001").fetchall()
    assert len(routes)==len(props)==10001
    for i,(r,p) in enumerate(zip(routes,props)):
        sid=f'v5-course-synthetic-{i:05d}'
        data=dict(origin=r[0],destination=r[1],departureDate=r[2],returnDate=r[3],cabin=r[4],tripType='round_trip',
                  adults=1+i%3,filters={'stops':['nonstop']} if i%3==0 else {})
        db.execute('INSERT INTO prd_sessions VALUES (?,?,?,?,?,?,?,?)',(sid,('en-US','zh-HK','zh-TW')[i%3],
                      ('USD','CNY','TWD')[i%3],('US','HK','TW')[i%3],('system','light','dark')[(i//3)%3],i%2,(i//5)%2,(i//7)%2))
        db.execute('INSERT INTO prd_tracks VALUES (?,?,?,?,?,1)',(sid+':track',sid,'flight',dump(data),SNAPSHOT))
        db.execute('INSERT INTO prd_saved VALUES (?,?,?)',(sid,p[0],SNAPSHOT))
        db.execute('INSERT INTO prd_feedback VALUES (?,?,?,?,?,?)',(sid+':feedback',sid,'suggestion',
                   f'Simulated QA scenario {r[0]} to {r[1]} on {r[2]}: review the price filters for this demo fare.','/flights/results',SNAPSHOT))
        db.execute('INSERT INTO prd_events VALUES (?,?,?,?,?,?)',(sid+':event',sid,'search.submitted',dump(data),sid,SNAPSHOT))


def build(args):
    if args.output.exists():raise FileExistsError(args.output)
    tmp=args.output.with_suffix('.building.sqlite')
    if tmp.exists():raise FileExistsError(tmp)
    shutil.copyfile(args.branch,tmp)
    try:
        with sqlite3.connect(tmp) as db, sqlite3.connect(args.v4.absolute().as_uri()+'?mode=ro',uri=True) as source:
            db.row_factory=source.row_factory=sqlite3.Row
            db.execute('PRAGMA foreign_keys=ON')
            db.executescript((ROOT/'schema.sql').read_text())
            airports,citymap,original=import_geography(db,source,args.airports)
            print('Asia airports/cities',len(airports),len(set(airports.values())),flush=True)
            seed_flights(db,source,airports,original)
            seed_dates(db)
            seed_stays(db,source,citymap)
            seed_state(db)
            db.execute("UPDATE dataset_metadata SET value='5.0-asia-prd-db' WHERE key='dataset_version'")
            for k,p in [('integration_commit',args.branch_id),('v4_source_sha256','cd29ef683154dea424ed080d32c54c76d94f046c669e1a6c19efe503577d1b7f'),
                        ('v5_seed','fixed hashes, start 2026-12-05; simulated commerce / independently open reference geography')]:
                db.execute('INSERT INTO dataset_metadata VALUES (?,?)',(k,p))
            db.execute('PRAGMA user_version=5')
            db.execute('ANALYZE')
            assert db.execute('PRAGMA foreign_key_check').fetchone() is None
        tmp.rename(args.output)
    except BaseException:
        tmp.unlink(missing_ok=True)
        raise

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ('branch','v4','airports','output'):p.add_argument('--'+arg,type=Path,required=True)
    p.add_argument('--branch-id',default='7598acec07d391ca1c0f65cd66138b85ffdc685e')
    build(p.parse_args())
