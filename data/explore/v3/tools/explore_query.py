"""Reference read-only SQLite queries for the Explore data handoff."""
import argparse
import json
import sqlite3
import unicodedata
from collections import defaultdict
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

DB = Path(__file__).resolve().parents[1]/'data'/'explore.sqlite'
AIRPORT_CITY_IDS = dict(zip(
    ('shanghai','hong-kong','shenzhen','guangzhou','tokyo','osaka','fukuoka','seoul','taipei','bangkok',
     'hanoi','ho-chi-minh-city','chiang-mai','phuket','singapore','kaohsiung','taichung'),
    ('pvg','hkg','szx','can','nrt','kix','fuk','icn','tpe','bkk','han','sgn','cnx','hkt','sin','khh','rmq')))
COUNTRY_CHINA = {'HK','MO','TW'}
PLACEHOLDER = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
DEFAULT = dict(origin=['PVG','SHA'],destination={'kind':'any'},tripType='round_trip',cabin='economy',
               dateMode='flexible',stayPreset='week',passengers={'adult':2},currency='USD')
CITY_TO_API = {**AIRPORT_CITY_IDS}
API_TO_CITY = {v:k for k,v in CITY_TO_API.items()}

def connect(path=DB):
    db=sqlite3.connect(f'{Path(path).resolve().as_uri()}?mode=ro',uri=True)
    db.row_factory=sqlite3.Row
    return db

def format_duration(minutes):
    hours, mins=divmod(minutes,60)
    return ' '.join(x for x in (f'{hours} hr'+('s' if hours!=1 else '') if hours else '',f'{mins} min' if mins else '') if x)

def money(amount):
    return int(Decimal(amount).quantize(Decimal('1'),rounding=ROUND_HALF_UP))

def key(text):
    return unicodedata.normalize('NFKC',text).strip().casefold()

def airports(db, query='', origins_only=False):
    rows=db.execute("""
        SELECT a.iata_code AS code,a.name_en AS name,a.name_zh_tw,
               d.name_en AS city,d.name_zh_tw AS city_zh,a.is_origin,
               d.country_code,d.country_name_en AS country,a.latitude AS lat,a.longitude AS lng,
               coalesce((SELECT group_concat(alias,' ') FROM destination_aliases
                        WHERE destination_id=d.destination_id),'') aliases
        FROM airports a JOIN destinations d USING(destination_id)
        ORDER BY CASE a.iata_code WHEN 'PVG' THEN 0 WHEN 'SHA' THEN 1 WHEN 'HKG' THEN 2
              WHEN 'SZX' THEN 3 WHEN 'CAN' THEN 4 ELSE 5 END,a.iata_code
    """).fetchall()
    q=key(query)
    rows=[r for r in rows if (r['is_origin'] or not origins_only) and (not q or any(
          q in key(str(r[col])) for col in ('code','name','name_zh_tw','city','city_zh','country','aliases')))]
    return [dict(code=r['code'],name=r['name'],city=r['city'],
                 country='China' if r['country_code'] in COUNTRY_CHINA else r['country'],lat=r['lat'],lng=r['lng'])
            for r in rows[:8 if query else len(rows)]]

def conditions(db, request):
    request={**DEFAULT,**request}
    values=request['origin']
    if isinstance(values,str):
        values=[values]
    if not values or not isinstance(values,list):
        raise ValueError('origin must be a nonempty list of airport codes')
    origins=list(dict.fromkeys(str(code).upper() for code in values))
    available={r[0] for r in db.execute('SELECT iata_code FROM airports WHERE is_origin=1')}
    if not set(origins)<=available:
        raise ValueError('origin must use the supported departure airports: '+', '.join(sorted(available)))
    where=[f"f.origin_iata IN ({','.join('?' for _ in origins)})"]
    parameters=list(origins)
    trip,cabin=request['tripType'],request['cabin']
    if trip not in ('round_trip','one_way') or cabin not in ('economy','premium_economy','business','first'):
        raise ValueError('unsupported tripType/cabin')
    where.extend(('f.trip_type=?','f.cabin=?'))
    parameters.extend((trip,cabin))
    d=request['destination'] or {'kind':'any'}
    selector={'city':'d.destination_id','airport':'f.destination_iata','country':'d.country_code','continent':'d.continent_code'}
    if d['kind']!='any':
        if d['kind'] not in selector or not d.get('id'):
            raise ValueError('destination requires kind any, city, airport, country or continent')
        where.append(f"{selector[d['kind']]}=?")
        parameters.append(API_TO_CITY.get(d['id'],d['id']) if d['kind']=='city' else d['id'].upper())
    if request['dateMode']=='fixed':
        depart=date.fromisoformat(request['depart']).isoformat()
        where.append('f.depart_date=?')
        parameters.append(depart)
        if trip=='round_trip':
            back=date.fromisoformat(request['returnDate']).isoformat()
            if back<=depart:
                raise ValueError('returnDate must be after depart')
            where.append('f.return_date=?')
            parameters.append(back)
    elif request['dateMode']=='flexible':
        if trip=='round_trip' and request.get('stayPreset'):
            if request['stayPreset'] not in ('weekend','week','two_weeks'):
                raise ValueError('invalid stayPreset')
            where.append('f.stay_preset=?')
            parameters.append(request['stayPreset'])
        if request.get('month'):
            datetime.strptime(request['month'],'%Y-%m')
            where.append('substr(f.depart_date,1,7)=?')
            parameters.append(request['month'])
    else:
        raise ValueError('dateMode must be fixed or flexible')
    pax=request['passengers']
    rules={r['passenger_type']:(Decimal(str(r['fare_factor'])),r['occupies_seat'])
           for r in db.execute('SELECT * FROM passenger_pricing')}
    if set(pax)-rules.keys() or any(type(n) is not int or n<0 for n in pax.values()) or pax.get('adult',0)<1:
        raise ValueError('passengers must include at least one adult and use nonnegative integer counts')
    if pax.get('infant_lap',0)>pax['adult']:
        raise ValueError('only one lap infant per adult is supported')
    seats=sum(pax.get(k,0)*v[1] for k,v in rules.items())
    if seats>9:
        raise ValueError('maximum nine occupied seats')
    factor=sum(pax.get(k,0)*v[0] for k,v in rules.items())
    where.append('f.available_seats>=?')
    parameters.append(seats)

    for field, expression in (
        ('maxStops','max(f.outbound_stops,coalesce(f.return_stops,0))<=?'),
        ('maxDurationMinutes','max(f.outbound_minutes,coalesce(f.return_minutes,0))<=?'),
        ('carryOnBags','f.included_carry_on * ? >= ?')):
        value=request.get(field)
        if value is not None:
            if type(value) is not int or value<0:
                raise ValueError(f'{field} must be a nonnegative integer')
            where.append(expression)
            if field=='carryOnBags':
                parameters.append(seats)
            parameters.append(value)
    criteria=[]
    for field,col in (('airlines','f.carrier_id'),('alliances','c.alliance')):
        if request.get(field):
            entries=request[field]
            if not isinstance(entries,list) or not all(isinstance(x,str) for x in entries):
                raise ValueError(f'{field} must be a list')
            criteria.append(f"{col} IN ({','.join('?' for _ in entries)})")
            parameters.extend(entries)
    if criteria:
        where.append('('+' OR '.join(criteria)+')')
    if request.get('bounds'):
        b=request['bounds']
        north,south,west,east=(float(b[x]) for x in ('north','south','west','east'))
        if not (-90<=south<=north<=90 and -180<=west<=180 and -180<=east<=180):
            raise ValueError('map bounds out of range')
        where.append('d.latitude BETWEEN ? AND ?')
        where.append('(d.longitude BETWEEN ? AND ?)' if west<=east else '(d.longitude>=? OR d.longitude<=?)')
        parameters.extend((south,north,west,east))
    currency=request['currency'].upper()
    rate=db.execute('SELECT units_per_hkd FROM fx_rates WHERE currency=?',(currency,)).fetchone()
    if rate is None:
        raise ValueError('currency has no snapshot')
    budget=request.get('maxPrice')
    if budget is not None and (type(budget) is not int or budget<0):
        raise ValueError('maxPrice must be a nonnegative integer in the display currency')
    return request,where,parameters,factor,Decimal(rate[0]),currency,budget

def filtered(db, request):
    request,where,params,factor,rate,currency,budget=conditions(db,request)
    sql="""
    SELECT f.*,d.destination_id,d.name_en,d.country_name_en,d.latitude,d.longitude,
           c.name_en AS airline_name,c.alliance,i.media_url
    FROM flight_offers f JOIN airports a ON a.iata_code=f.destination_iata
    JOIN destinations d USING(destination_id)
    JOIN carriers c USING(carrier_id)
    LEFT JOIN destination_images i USING(destination_id)
    WHERE """+' AND '.join(where)
    all_results=defaultdict(list)
    for row in db.execute(sql,params):
        result=dict(row)
        result['price']=money(Decimal(row['price_hkd'])*factor*rate)
        all_results[row['destination_id']].append(result)
    for offers in all_results.values():
        offers.sort(key=lambda r:(r['price'],r['outbound_minutes'],r['offer_id']))
    matches={city:[r for r in options if budget is None or r['price']<=budget] for city,options in all_results.items()}
    return {city:offers for city,offers in matches.items() if offers},all_results,currency,rate

def short_date(iso):
    d=date.fromisoformat(iso)
    return f'{d.day} {d:%b %Y}'

def display_card(offers, currency, hotels):
    r=offers[0]
    dates=short_date(r['depart_date'])
    if r['return_date']:
        dates+=' – '+short_date(r['return_date'])
    flights=[dict(airline=f['airline_name'],price=f['price'],duration=format_duration(f['outbound_minutes']),
                  route=f"{f['origin_iata']}–{f['destination_iata']}") for f in offers[:3]]
    city_id=r['destination_id']
    country={'hong-kong':'China, Hong Kong SAR','macau':'China, Macau SAR'}.get(city_id,r['country_name_en'])
    return dict(id=CITY_TO_API.get(city_id,city_id),city=r['name_en'],country=country,lat=r['latitude'],lng=r['longitude'],
                dateRange=dates,price=r['price'],currency=currency,stops=r['outbound_stops'],
                duration=format_duration(r['outbound_minutes']),image=r['media_url'] or PLACEHOLDER,
                flights=flights,hotels=hotels)

def lodging_cards(db, city, kind, rate):
    result=[]
    for r in db.execute('SELECT * FROM stay_cards WHERE destination_id=? AND stay_type=? ORDER BY nightly_price_hkd,stay_id',(city,kind)):
        result.append(dict(name=r['name_en'],rating=r['review_score'],reviews=str(r['review_count']),
                           price=money(Decimal(r['nightly_price_hkd'])*rate),tag='Demo',
                           stayId=r['stay_id'],type=kind,placeSource=r['place_source'],
                           placeIsSimulated=bool(r['place_is_simulated']),priceIsSimulated=True,
                           reviewsAreSimulated=True,inventoryIsSimulated=True))
    return result

def search(db, request):
    matches,_,currency,rate=filtered(db,request)
    results=[]
    for city, offers in sorted(matches.items(),key=lambda pair:(pair[1][0]['price'],pair[0])):
        lodgings=lodging_cards(db,city,'hotel',rate)
        payload=display_card(offers,currency,[{k:r[k] for k in ('name','rating','reviews','price','tag')} for r in lodgings])
        results.append({'destination':payload,'canonicalDestinationId':city,'offerId':offers[0]['offer_id'],
                        'depart':offers[0]['depart_date'],'returnDate':offers[0]['return_date'],'isSimulated':True})
    return results

def detail(db, destination_id, request, stay_type='hotel'):
    if stay_type not in ('hotel','vacation_rental'):
        raise ValueError('stay_type must be hotel or vacation_rental')
    city=API_TO_CITY.get(destination_id,destination_id)
    matches,peers,currency,rate=filtered(db,request)
    offers=matches.get(city)
    if not offers:
        return None
    first=offers[0]
    if request.get('dateMode')=='fixed':
        comparable={**request,'dateMode':'flexible','stayPreset':first['stay_preset']}
        comparable.pop('month',None)
        _,peers,_,_=filtered(db,comparable)
    peer_prices=sorted(x['price'] for x in peers.get(city,offers))
    lower=peer_prices[(len(peer_prices)-1)//4]
    upper=peer_prices[(3*(len(peer_prices)-1))//4]
    price_state='low' if first['price']<lower else 'high' if first['price']>upper else 'typical'
    lodging=lodging_cards(db,city,stay_type,rate)
    for row in lodging:
        row.update(checkIn=first['depart_date'],checkOut=first['return_date'],nights=first['trip_nights'],currency=currency)
    months=[dict(r) for r in db.execute('SELECT * FROM destination_months WHERE destination_id=? ORDER BY month',(city,))]
    return dict(destination=display_card(offers,currency,[{k:r[k] for k in ('name','rating','reviews','price','tag')} for r in lodging]),
                canonicalDestinationId=city,offerId=first['offer_id'],depart=first['depart_date'],returnDate=first['return_date'],
                currency=currency,stays=lodging,months=months,priceInsight=dict(low=lower,high=upper,status=price_state,isSimulated=True),
                isSimulated=True)

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('mode',choices=['airports','search','detail'])
    cli.add_argument('argument',nargs='?',default='{}')
    cli.add_argument('--destination',default='tokyo')
    cli.add_argument('--stay-type',choices=['hotel','vacation_rental'],default='hotel')
    cli.add_argument('--db',type=Path,default=DB)
    args=cli.parse_args()
    with connect(args.db) as db:
        if args.mode=='airports':
            output=airports(db,'' if args.argument=='{}' else args.argument)
        elif args.mode=='search':
            output=search(db,json.loads(args.argument))
        else:
            output=detail(db,args.destination,json.loads(args.argument),args.stay_type)
    print(json.dumps(output,ensure_ascii=False,indent=2))
