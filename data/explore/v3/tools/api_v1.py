"""Local read-only IEMS5731 contract server backed by the V3 SQLite handoff."""
import argparse
import json
import re
from collections import defaultdict
from datetime import date,timedelta
from decimal import Decimal,ROUND_HALF_UP
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import parse_qs,unquote,urlsplit
from explore_query import connect,DB

PAX_KEYS=('adults','children','infantsInSeat','infantsOnLap')
CABINS=('economy','premium_economy','business','first')
FX={'USD':Decimal(1),'CNY':Decimal('7.20'),'TWD':Decimal('32')}

class Problem(Exception):
    def __init__(self,status,code,field,message):
        self.status,self.code,self.field,self.message=status,code,field,message

def invalid(field,message='Invalid query field.'):
    raise Problem(400,'INVALID_QUERY',field,message)

def missing():
    raise Problem(404,'NOT_FOUND',None,'Resource not found.')

def stale(field=None):
    raise Problem(409,'SELECTION_STALE',field,'Selection is no longer compatible with this query.')

def obj(value,field):
    if not isinstance(value,dict):invalid(field)
    return value

def integer(value,field,low=0,high=None):
    if type(value) is not int or value<low or (high is not None and value>high):invalid(field)
    return value

def day(value,field):
    if not isinstance(value,str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',value):invalid(field)
    try:return date.fromisoformat(value)
    except ValueError:invalid(field)

def enum(value,choices,field):
    if value not in choices:invalid(field)
    return value

def money(amount,currency):
    return {'amountMinor':amount,'currency':currency}

def convert(m,target):
    n=(Decimal(m['amountMinor'])*FX[target]/FX[m['currency']]).quantize(Decimal(1),ROUND_HALF_UP)
    return money(int(n),target)

def public_offer(row,target):
    item=json.loads(row['dto_json'])
    item['totalPrice']=convert(item['totalPrice'],target)
    for option in item['fareOptions']:
        for k in ('totalPrice','changeFee'):
            if option.get(k) is not None:option[k]=convert(option[k],target)
    return item

def list_values(value,field):
    if not isinstance(value,list) or any(not isinstance(x,str) or not x for x in value):invalid(field)
    return value

def traveller(q):
    pax=obj(q.get('travellers'),'travellers')
    values=[integer(pax.get(k),f'travellers.{k}',1 if k=='adults' else 0,9) for k in PAX_KEYS]
    if sum(values)>9 or values[3]>values[0]:invalid('travellers')
    return tuple(values)

def page_options(q,default=20):
    return integer(q.get('page',1),'page',1),integer(q.get('pageSize',default),'pageSize',1,50)

def page(items,opts):
    idx,size=opts
    return dict(items=items[(idx-1)*size:idx*size],total=len(items),page=idx,pageSize=size)

def external_int(value,field):
    try:
        return int(value)
    except (TypeError,ValueError):
        invalid(field)

def money_filter(q,name,currency):
    if name not in q:return None
    m=obj(q[name],f'filters.{name}')
    if m.get('currency')!=currency:invalid(f'filters.{name}')
    return integer(m.get('amountMinor'),f'filters.{name}')

def filter_config(q,currency,legs):
    raw=obj(q.get('filters',{}),'filters')
    result={}
    for k,low,high in [('maxStops',0,2),('maxDurationMinutes',1,None),('minCarryOn',0,None)]:
        if k in raw:result[k]=integer(raw[k],'filters.'+k,low,high)
    for k in ('minPrice','maxPrice'):
        result[k]=money_filter(raw,k,currency)
    if None not in (result['minPrice'],result['maxPrice']) and result['minPrice']>result['maxPrice']:invalid('filters.minPrice')
    for k in ('airlineCodes','allianceCodes','connectingAirportIds'):
        result[k]=list_values(raw.get(k,[]),'filters.'+k)
    windows=raw.get('timeWindows',[])
    if not isinstance(windows,list):invalid('filters.timeWindows')
    seen=set()
    for i,w in enumerate(windows):
        prefix=f'filters.timeWindows[{i}]'
        w=obj(w,prefix)
        index=integer(w.get('legIndex'),prefix+'.legIndex',0,legs-1)
        event=enum(w.get('event'),('departure','arrival'),prefix+'.event')
        a=integer(w.get('startMinute'),prefix+'.startMinute',0,1439)
        b=integer(w.get('endMinute'),prefix+'.endMinute',1,1440)
        if a>=b or (index,event) in seen:invalid(prefix)
        seen.add((index,event))
    result['timeWindows']=windows
    return result

def geo_bounds(q):
    if 'bounds' not in q:return None
    b=obj(q['bounds'],'bounds')
    s,w,n,e=(b.get(k) for k in ('south','west','north','east'))
    if any(type(v) not in (int,float) for v in (s,w,n,e)) or not(-90<=s<=n<=90 and -180<=w<=e<=180):
        invalid('bounds')
    return s,w,n,e

def in_bounds(p,b):
    return b is None or (b[0]<=p['lat']<=b[2] and b[1]<=p['lng']<=b[3])

class Store:
    def __init__(self,db,profile):
        self.db,self.profile=db,profile
        self.places={(x['kind'],x['id']):json.loads(x['dto_json']) for x in db.execute(
            'SELECT * FROM v1_places WHERE profile=?',(profile,))}
        self.alliances={r[0]:(r[1] or '').replace('_','-') for r in db.execute('SELECT carrier_id,alliance FROM carriers')}

    def airports_for(self,value,field):
        p=obj(value,field)
        kind=enum(p.get('kind'),('city','airport'),field+'.kind')
        id=p.get('id')
        if not isinstance(id,str) or (kind,id) not in self.places:invalid(field+'.id')
        if kind=='airport':return {id}
        return {p['id'] for p in self.places.values() if p.get('cityId')==id}

    def places_query(self,term):
        q=term.strip().casefold()
        if not q:
            presets=['PVG','HKG','SHA','SZX','CAN','NRT']
            return {'items':[self.places['airport',id] for id in presets if ('airport',id) in self.places][:6]}
        aliases=defaultdict(set)
        if self.profile=='demo':
            for row in self.db.execute('SELECT destination_id,alias FROM destination_aliases'):
                aliases[row[0]].add(row[1].casefold())
        def matches(p):
            return q in (p['airportCode'] or '').casefold() or q in p['name'].casefold() or any(
                q in a for a in aliases.get(p.get('cityId',p['id']),()))
        data=sorted((p for p in self.places.values() if matches(p)),
                    key=lambda p:((p['airportCode'] or '').casefold()!=q,p['id'],p['kind']))
        return {'items':data[:8]}

    def bounds(self,place,b):
        return in_bounds(place['location'],b)

    def matches(self,item,f):
        amount=item['totalPrice']['amountMinor']
        if f['minPrice'] is not None and amount<f['minPrice']:return False
        if f['maxPrice'] is not None and amount>f['maxPrice']:return False
        if f.get('minCarryOn',0)>0 and (item['carryOnIncluded'] or 0)<f['minCarryOn']:return False
        codes=set()
        connecting=set()
        for leg in item['legs']:
            if leg['stops']>f.get('maxStops',2) or leg['durationMinutes']>f.get('maxDurationMinutes',100000):return False
            for segment in leg['segments']:
                codes.add(segment['marketingAirlineCode'])
            connecting.update(s['destination']['id'] for s in leg['segments'][:-1])
        if f['connectingAirportIds'] and not connecting.intersection(f['connectingAirportIds']):return False
        if f['airlineCodes'] and not codes.intersection(f['airlineCodes']):return False
        if f['allianceCodes'] and not {self.alliances.get(c) for c in codes}.intersection(x.replace('_','-') for x in f['allianceCodes']):return False
        for w in f['timeWindows']:
            segments=item['legs'][w['legIndex']]['segments']
            t=segments[0]['departAt'] if w['event']=='departure' else segments[-1]['arriveAt']
            minute=int(t[11:13])*60+int(t[14:16])
            if not w['startMinute']<=minute<w['endMinute']:return False
        return True

    def flight_input(self,q,ignore_page=False):
        obj(q,'query')
        trip=enum(q.get('tripType'),('round_trip','one_way','multi_city'),'tripType')
        legs=q.get('legs')
        if not isinstance(legs,list) or len(legs) not in {'one_way':(1,), 'round_trip':(2,),'multi_city':range(2,6)}[trip]:invalid('legs')
        sizes=[]
        for i,x in enumerate(legs):
            part=f'legs[{i}]'
            x=obj(x,part)
            a=self.airports_for(x.get('origin'),part+'.origin')
            b=self.airports_for(x.get('destination'),part+'.destination')
            if a==b:invalid(part+'.destination')
            d=day(x.get('departDate'),part+'.departDate')
            if sizes and d<sizes[-1][2]:invalid(part+'.departDate','Return date is earlier than departure.')
            sizes.append((a,b,d))
        if trip=='round_trip' and (sizes[0][0]!=sizes[1][1] or sizes[0][1]!=sizes[1][0]):invalid('legs[1].destination')
        pax=traveller(q)
        cabin=enum(q.get('cabin'),CABINS,'cabin')
        cur=enum(q.get('currency','USD'),tuple(FX),'currency')
        f=filter_config(q,cur,len(legs))
        sort='best' if ignore_page else enum(q.get('sort','best'),('best','cheapest'),'sort')
        stage=enum(q.get('stage','outbound'),('outbound','return'),'stage')
        selected=q.get('selectedOutboundId')
        if stage=='return':
            if trip!='round_trip' or ignore_page:invalid('stage')
            if not isinstance(selected,str) or not selected.strip():invalid('selectedOutboundId')
        elif 'selectedOutboundId' in q:
            invalid('selectedOutboundId')
        opts=(1,20) if ignore_page else page_options(q)
        return trip,cabin,pax,cur,f,sort,stage,selected,opts,sizes

    def candidates(self,trip,cabin,pax,cur,f,first_date=None,from_date=None,to_date=None):
        sql='''SELECT * FROM v1_offers WHERE profile=? AND trip_type=? AND cabin=? AND
              adults=? AND children=? AND infants_in_seat=? AND infants_on_lap=?'''
        params=[self.profile,trip,cabin,*pax]
        if first_date:
            sql+=' AND first_date=?'
            params.append(str(first_date))
        if from_date:
            sql+=' AND first_date BETWEEN ? AND ?'
            params.extend((str(from_date),str(to_date)))
        return ((r,public_offer(r,cur)) for r in self.db.execute(sql,params))

    def flight_search(self,q):
        trip,cabin,pax,cur,f,sort,stage,selected,opts,sizes=self.flight_input(q)
        matching=[]
        for _,item in self.candidates(trip,cabin,pax,cur,f,first_date=sizes[0][2]):
            if not all(l['segments'][0]['origin']['id'] in origins and l['segments'][-1]['destination']['id'] in dests
                       and l['segments'][0]['departAt'][:10]==str(d) for l,(origins,dests,d) in zip(item['legs'],sizes)):
                continue
            if self.matches(item,f):matching.append(item)
        if stage=='return':
            matching=[i for i in matching if i['legs'][0]['id']==selected]
            if not matching:stale('selectedOutboundId')
        elif trip=='round_trip':
            reps={}
            for i in sorted(matching,key=lambda x:(x['totalPrice']['amountMinor'],x['id'])):
                reps.setdefault(i['legs'][0]['id'],i)
            matching=list(reps.values())
        matching.sort(key=lambda i:((-i['bestScore'] if sort=='best' else 0),i['totalPrice']['amountMinor'],i['id']))
        low=min((x['totalPrice']['amountMinor'] for x in matching),default=None)
        return dict(results=page(matching,opts),minPrice=money(low,cur) if low is not None else None)

    def flight_detail(self,id,currency):
        enum(currency,tuple(FX),'currency')
        r=self.db.execute('SELECT dto_json FROM v1_offers WHERE profile=? AND id=?',(self.profile,id)).fetchone()
        if r is None:missing()
        return public_offer(r,currency)

    def date_prices(self,body):
        q=obj(obj(body,'query').get('search'),'search')
        trip,cabin,pax,cur,f,_,_,_,_,sizes=self.flight_input(q,True)
        a_z=tuple(day(body.get(k),k) for k in ('departFrom','departTo'))
        if not 0<=(a_z[1]-a_z[0]).days<=30:invalid('departTo')
        if trip=='multi_city':invalid('search.tripType')
        if trip=='round_trip':
            b_z=tuple(day(body.get(k),k) for k in ('returnFrom','returnTo'))
            if not 0<=(b_z[1]-b_z[0]).days<=30:invalid('returnTo')
            backs=[str(b_z[0]+timedelta(days=i)) for i in range((b_z[1]-b_z[0]).days+1)]
        else:
            if 'returnFrom' in body or 'returnTo' in body:invalid('returnFrom')
            backs=[None]
        lows={}
        for r,i in self.candidates(trip,cabin,pax,cur,f,from_date=a_z[0],to_date=a_z[1]):
            if not all(l['segments'][0]['origin']['id'] in a and l['segments'][-1]['destination']['id'] in b
                       for l,(a,b,_) in zip(i['legs'],sizes)) or not self.matches(i,f):continue
            k=(r['first_date'],r['last_date'] if trip=='round_trip' else None)
            p=i['totalPrice']['amountMinor']
            lows[k]=min(lows.get(k,p),p)
        points=[]
        for n in range((a_z[1]-a_z[0]).days+1):
            a=str(a_z[0]+timedelta(days=n))
            for b in backs:
                if b and b<a:continue
                value=lows.get((a,b))
                points.append(dict(departDate=a,returnDate=b,minPrice=None if value is None else money(value,cur)))
        return {'points':points}

    def explore(self,q,chosen=None):
        obj(q,'query')
        origins=self.airports_for(q.get('origin'),'origin')
        targets=self.airports_for(q['destination'],'destination') if 'destination' in q else None
        pax=traveller(q)
        cabin=enum(q.get('cabin'),CABINS,'cabin')
        cur=enum(q.get('currency','USD'),tuple(FX),'currency')
        f=filter_config(q,cur,2)
        b=geo_bounds(q)
        opts=page_options(q)
        dates=obj(q.get('dates'),'dates')
        mode=enum(dates.get('mode'),('fixed','flexible'),'dates.mode')
        dep,ret,start,end,nights=None,None,None,None,None
        if mode=='fixed':
            dep,ret=(day(dates.get(k),'dates.'+k) for k in ('departDate','returnDate'))
            if ret<dep:invalid('dates.returnDate')
        else:
            start=day(dates.get('startDate','2026-12-04'),'dates.startDate')
            end=day(dates.get('endDate',str(start+timedelta(days=180))),'dates.endDate')
            nights=integer(dates.get('durationNights',7),'dates.durationNights',1,60)
            if (end-start).days<nights:invalid('dates.endDate')
        if chosen is not None and ('city',chosen) not in self.places:missing()
        photos=dict(self.db.execute('SELECT destination_id,media_url FROM destination_images'))
        groups=defaultdict(list)
        for r,i in self.candidates('round_trip',cabin,pax,cur,f,first_date=dep,from_date=start,to_date=end):
            if r['first_origin'] not in origins or targets is not None and r['first_destination'] not in targets:continue
            if ret and str(ret)!=r['last_date']:continue
            if start and (r['last_date']>str(end) or (date.fromisoformat(r['last_date'])-date.fromisoformat(r['first_date'])).days!=nights):continue
            airport=self.places.get(('airport',r['first_destination']),{})
            city=airport.get('cityId')
            place=self.places.get(('city',city))
            if not place or chosen is not None and chosen!=city or not self.bounds(place,b) or not self.matches(i,f):continue
            groups[city].append((r,i))
        results=[]
        for city,options in groups.items():
            options.sort(key=lambda t:(t[1]['totalPrice']['amountMinor'],t[1]['id']))
            r,o=options[0]
            results.append(dict(destinationId=city,place=self.places['city',city],imageUrl=photos.get(city),
                bestOfferId=o['id'],minPrice=o['totalPrice'],departDate=r['first_date'],returnDate=r['last_date'],
                durationMinutes=o['legs'][0]['durationMinutes'],stops=o['legs'][0]['stops']))
        results.sort(key=lambda p:(p['minPrice']['amountMinor'],p['destinationId']))
        if chosen is None:return page(results,opts)
        if not results:stale('destination' if targets is not None else None)
        x=results[0]
        stays=[]
        if x['returnDate']>x['departDate']:
            for kind in ('hotel','rental'):
                stay_q=dict(kind=kind,cityId=chosen,checkIn=x['departDate'],checkOut=x['returnDate'],
                            adults=pax[0],children=pax[1]+pax[2]+pax[3],currency=cur,pageSize=3)
                stays.extend(self.stays(stay_q)['items'])
        pop={'low':1,'moderate':3,'high':5}
        months=[dict(month=m[0],lowC=None,highC=None,popularity=pop[m[1]]) for m in self.db.execute(
            'SELECT month,popularity FROM destination_months WHERE destination_id=? ORDER BY month',(chosen,))]
        offers=[i for r,i in groups[chosen] if r['first_date']==x['departDate'] and r['last_date']==x['returnDate']]
        return dict(item=x,flightOffers=offers[:12],stays=stays,visitMonths=months)

    def recommendations(self,origin_id):
        kind=next((k for k in ('airport','city') if (k,origin_id) in self.places),None)
        if kind is None:invalid('originId')
        origin={'kind':kind,'id':origin_id}
        q=dict(origin=origin,travellers=dict(zip(PAX_KEYS,(1,0,0,0))),cabin='economy',
               dates={'mode':'flexible'},pageSize=6)
        return {'items':[dict(id=f"rec:{origin_id}:{c['destinationId']}",origin=origin,
            destination={'kind':'city','id':c['destinationId']},departDate=c['departDate'],
            returnDate=c['returnDate'],minPrice=c['minPrice']) for c in self.explore(q)['items']]}

    def filters(self,scope):
        def group(key,label,choices):
            return dict(key=key,label=label,options=[dict(code=code,label=name) for code,name in choices])
        if scope in ('explore','flights'):
            airlines=dict(self.db.execute('SELECT carrier_id,name_en FROM carriers ORDER BY carrier_id'))
            if self.profile=='fixture':
                airlines={'AB':'AB'}
            alliances={'oneworld':'Oneworld','star-alliance':'Star Alliance','skyteam':'SkyTeam'}
            choices=[(code,alliances[code]) for code in sorted(set(self.alliances.values()) & alliances.keys())]
            return {'groups':[
                group('airlineCodes','Airlines',airlines.items()),
                group('allianceCodes','Alliances',choices if self.profile=='demo' else []),
                group('maxStops','Stops',[('0','Nonstop'),('1','1 stop or fewer'),('2','2 stops or fewer')]),
            ]}
        if scope in ('hotels','rentals'):
            base=[('wifi','Wi-Fi'),('air_conditioning','Air conditioning')]
            if scope=='hotels':
                return {'groups':[group('amenityCodes','Amenities',base+[('pool','Pool')]),
                                  group('hotelClasses','Hotel class',[(str(i),f'{i} stars') for i in (3,4,5)])]}
            return {'groups':[group('amenityCodes','Amenities',base+[('kitchen','Kitchen')]),
                              group('propertyTypes','Property type',[('apartments','Apartments'),('houses','Houses')])]}
        missing()

    def stays(self,q,chosen=None):
        obj(q,'query')
        kind=enum(q.get('kind'),('hotel','rental'),'kind')
        city=q.get('cityId')
        if not isinstance(city,str) or ('city',city) not in self.places:invalid('cityId')
        arrival=day(q.get('checkIn'),'checkIn')
        leave=day(q.get('checkOut'),'checkOut')
        nights=(leave-arrival).days
        if nights<=0:invalid('checkOut')
        adults=integer(q.get('adults'),'adults',1,9)
        kids=integer(q.get('children'),'children',0,8)
        if adults+kids>9:invalid('children')
        if kind=='rental' and 'rooms' in q:invalid('rooms')
        rooms=integer(q.get('rooms',1),'rooms',1,9)
        currency=enum(q.get('currency','USD'),tuple(FX),'currency')
        f=obj(q.get('filters',{}),'filters')
        lo,hi=(money_filter(f,k,currency) for k in ('minNightlyPrice','maxNightlyPrice'))
        if lo is not None and hi is not None and lo>hi:invalid('filters.minNightlyPrice')
        amenities=set(list_values(f.get('amenityCodes',[]),'filters.amenityCodes'))
        property_types=list_values(f.get('propertyTypes',[]),'filters.propertyTypes')
        classes=f.get('hotelClasses',[])
        if not isinstance(classes,list):invalid('filters.hotelClasses')
        for v in classes:integer(v,'filters.hotelClasses',1,5)
        for k in (('propertyTypes','minBedrooms','minBathrooms') if kind=='hotel' else ('hotelClasses',)):
            if k in f:invalid('filters.'+k)
        for k in ('minRating','minBathrooms'):
            if k in f and (type(f[k]) not in (int,float) or not 0<=f[k]<=(5 if k=='minRating' else 100)):invalid('filters.'+k)
        bedrooms_min=integer(f.get('minBedrooms',0),'filters.minBedrooms')
        sorting=enum(f.get('sort','relevance'),('relevance','price_asc','rating_desc','reviews_desc'),'filters.sort')
        b=geo_bounds(q)
        opts=page_options(q)
        if chosen is not None and not self.db.execute('SELECT 1 FROM stays WHERE stay_id=?',(chosen,)).fetchone():missing()
        sql='''SELECT s.*,r.nightly_amount_minor
              FROM stays s LEFT JOIN v1_stay_rates r ON s.stay_id=r.stay_id
              AND r.check_in=? AND r.check_out=? AND r.max_rooms>=? AND r.max_guests*?>=?
              WHERE s.destination_id=? AND s.stay_type=?'''
        items=[]
        for r in self.db.execute(sql,(str(arrival),str(leave),rooms,rooms,adults+kids,city,'hotel' if kind=='hotel' else 'vacation_rental')):
            if chosen is not None and chosen!=r['stay_id']:continue
            ordinal=int(r['stay_id'].rsplit('-',1)[1])
            location={'lat':r['latitude'],'lng':r['longitude']}
            codes=['wifi','air_conditioning']+(['pool'] if ordinal==3 and kind=='hotel' else ['kitchen'] if kind=='rental' else [])
            hotel_class=ordinal+2 if kind=='hotel' else None
            property_type=('apartments' if ordinal!=3 else 'houses') if kind=='rental' else None
            if not in_bounds(location,b) or not amenities.issubset(codes) or classes and hotel_class not in classes:continue
            if property_types and property_type not in property_types:continue
            if r['review_score']<f.get('minRating',0) or kind=='rental' and (ordinal<bedrooms_min or ordinal<f.get('minBathrooms',0)):continue
            total=nightly=None
            if r['nightly_amount_minor'] is not None:
                total=convert(money(r['nightly_amount_minor']*nights*rooms,'USD'),currency)
                avg=int((Decimal(total['amountMinor'])/nights).quantize(Decimal(1),ROUND_HALF_UP))
                nightly=money(avg,currency)
            if lo is not None and (nightly is None or nightly['amountMinor']<lo):continue
            if hi is not None and (nightly is None or nightly['amountMinor']>hi):continue
            suffix=('Hotel' if kind=='hotel' else 'Rental')+' '+str(ordinal)
            name=r['demo_name_en'] or self.places['city',city]['name']+' Demo '+suffix
            items.append(dict(id=r['stay_id'],kind=kind,cityId=city,name=name,location=location,coverImageUrl=None,
                rating=r['review_score'],reviewCount=r['review_count'],nightlyPrice=nightly,totalPrice=total,
                amenityCodes=codes,hotelClass=hotel_class,propertyType=property_type,bedrooms=ordinal if kind=='rental' else None,
                bathrooms=ordinal if kind=='rental' else None,sleeps=r['occupancy_max'] if kind=='rental' else None))
        if chosen is not None:
            if not items:stale('cityId')
            item=items[0]
            rates=[] if item['nightlyPrice'] is None else [dict(id=f'{chosen}:{arrival}:{leave}:{rooms}',providerLabel='Course Demo',
                    nightlyPrice=item['nightlyPrice'],totalPrice=item['totalPrice'],cancellable=None)]
            return dict(item=item,description='Fictional coursework listing and pricing.',photos=[],reviews=[],reviewTotal=0,rates=rates,locationInfo=None)
        def value(i):
            if sorting=='price_asc':return i['nightlyPrice']['amountMinor'] if i['nightlyPrice'] else None
            if sorting=='rating_desc':return -i['rating'] if i['rating'] is not None else None
            if sorting=='reviews_desc':return -i['reviewCount'] if i['reviewCount'] is not None else None
            return 0
        items.sort(key=lambda i:(value(i) is None,value(i) or 0,i['id']))
        return page(items,opts)

    def dispatch(self,path,method,q,params):
        if method=='GET' and path=='/places':return self.places_query(params.get('q',''))
        if method=='GET' and path=='/flight-recommendations':return self.recommendations(params.get('originId','PVG'))
        if method=='GET' and (m:=re.fullmatch(r'/filters/([^/]+)',path)):return self.filters(m[1])
        if method=='POST' and path=='/flights/search':return self.flight_search(q)
        if method=='GET' and (m:=re.fullmatch(r'/flights/offers/([^/]+)',path)):return self.flight_detail(m[1],params.get('currency','USD'))
        if method=='POST' and path=='/flights/date-prices':return self.date_prices(q)
        if method=='POST' and path=='/explore/search':return self.explore(q)
        if method=='POST' and (m:=re.fullmatch(r'/explore/destinations/([^/]+)/detail',path)):return self.explore(q,m[1])
        if method=='POST' and path=='/stays/search':return self.stays(q)
        if method=='POST' and (m:=re.fullmatch(r'/stays/([^/]+)/detail',path)):return self.stays(q,m[1])
        if method=='GET' and (m:=re.fullmatch(r'/stays/([^/]+)/reviews',path)):
            opts=page_options({k:external_int(params[k],k) for k in ('page','pageSize') if k in params},5)
            if not self.db.execute('SELECT 1 FROM stays WHERE stay_id=?',(m[1],)).fetchone():missing()
            return page([],opts)
        missing()

def serve(port,path,profile):
    class Handler(BaseHTTPRequestHandler):
        def handle_api(self):
            url=urlsplit(self.path)
            try:
                if not url.path.startswith('/api/v1/'):missing()
                data={}
                if self.command=='POST':
                    length=external_int(self.headers.get('Content-Length',0),'query')
                    if not 0<length<=65536:invalid('query')
                    try:data=json.loads(self.rfile.read(length))
                    except (UnicodeError,ValueError):invalid('query')
                params={k:v[-1] for k,v in parse_qs(url.query,keep_blank_values=True).items()}
                with connect(path) as db:
                    result=Store(db,profile).dispatch(unquote(url.path[7:]),self.command,data,params)
                self.respond(200,result)
            except Problem as exc:
                self.respond(exc.status,dict(error=dict(code=exc.code,message=exc.message,field=exc.field)))
            except (KeyError,TypeError,ValueError,OverflowError):
                self.respond(400,dict(error=dict(code='INVALID_QUERY',message='Invalid query.',field=None)))
            except Exception:
                self.respond(500,dict(error=dict(code='INTERNAL_ERROR',message='Unexpected demo server failure.',field=None)))

        def respond(self,status,payload):
            body=json.dumps(payload,ensure_ascii=False,separators=(',',':')).encode()
            self.send_response(status)
            self.send_header('Content-Type','application/json; charset=utf-8')
            self.send_header('Content-Length',str(len(body)))
            self.send_header('Cache-Control','no-store')
            self.end_headers()
            self.wfile.write(body)

        do_GET=handle_api
        do_POST=handle_api
    with ThreadingHTTPServer(('127.0.0.1',port),Handler) as server:
        print(f'{profile} HTTP listening on http://127.0.0.1:{server.server_port}/api/v1',flush=True)
        server.serve_forever()

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--port',type=int,default=5752)
    cli.add_argument('--db',default=DB)
    cli.add_argument('--profile',choices=['fixture','demo'],default='demo')
    a=cli.parse_args()
    serve(a.port,a.db,a.profile)
