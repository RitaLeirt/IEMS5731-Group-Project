import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { FlightSearchError, requireQuery, validateQuery, searchFlights, validateCurrency, convertMoney, isLocalDate } from './flight-search.mjs';

const clock='2026-12-05';
const changeDays=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
const money=x=>x==null?null:{...x,amount:x.amountMinor/100,formatted:new Intl.NumberFormat('en-US',{style:'currency',currency:x.currency,currencyDisplay:'code'}).format(x.amountMinor/100)};
const dictionary={
  locale:['en-US','zh-HK','zh-TW','zh-CN','ja-JP'],currency:['USD','CNY','TWD'],
  region:['US','CN','HK','TW','JP','SG'],theme:['system','light','dark']
};
const notifications={flightAlerts:'flight_alerts',hotelAlerts:'hotel_alerts',travelTips:'travel_tips'};
const personal=/(?:https?:\/\/|[^\s@]+@[a-z0-9.-]+\.[a-z]{2,}|\b\d[\d -]{11,20}\b)/i;
const keys=x=>Object.keys(x??{}).sort();
const allowed=(body,fields)=>requireQuery(body && typeof body==='object' && !Array.isArray(body) &&
   keys(body).every(k=>fields.includes(k)), 'body','Unsupported body fields.');
const sortedJson=x=>Array.isArray(x)?x.map(sortedJson):x && typeof x==='object'?Object.fromEntries(keys(x).map(k=>[k,sortedJson(x[k])])):x;
const success=data=>({success:true,data,meta:{traceId:randomUUID(),generatedAt:new Date().toISOString()}});
const matchesState=path=> path==='/preferences' || path==='/preferences/notifications' || path==='/feedback' || path==='/events' ||
  /^\/flights\/track(?:\/[^/]+)?$/.test(path) || /^\/(?:hotels|vacation-rentals)\/[^/]+\/save$/.test(path);
export {matchesState};

function ref(value,places) {
  if (value && typeof value==='object') return value;
  const p=places.find(p=>p.id===value || p.airportCode===value);
  requireQuery(p,'origin/destination','Select a known city or airport.');
  return {kind:p.kind,id:p.id};
}
function list(v) {return Array.isArray(v)?v:typeof v==='string'?v.split(',').filter(Boolean):[];}
export function flightCriteria(c,places) {
  const tripType=({oneway:'one_way',round:'round_trip',multi:'multi_city'})[String(c.tripType??c.trip??'round').toLowerCase()] ??
    String(c.tripType??c.trip??'round_trip').toLowerCase();
  const p=c.travellers??c.passengers??c;
  const travellers=Object.fromEntries([['adults',1],['children',0],['infantsInSeat',0],['infantsOnLap',0]]
      .map(([key,d])=>[key,Number(p[key]??(key==='infantsInSeat'?p.infantsSeat:key==='infantsOnLap'?p.infantsLap:undefined)??d)]));
  let legs=c.legs;
  if (!legs) {
    const origin=ref(c.origin??c.from,places),destination=ref(c.destination??c.to,places);
    legs=[{origin,destination,departDate:c.departureDate??c.depart}];
    if (tripType==='round_trip') legs.push({origin:destination,destination:origin,departDate:c.returnDate??c.return});
  } else {
    requireQuery(Array.isArray(legs),'legs','Expected a leg list.');
    legs=legs.map(l=>({origin:ref(l.origin??l.from,places),destination:ref(l.destination??l.to,places),
                     departDate:l.departDate??l.departureDate??l.depart}));
  }
  const filters={...(c.filters??{})};
  const currency=c.currency??'USD';
  // Canonical fingerprints keep both old spellings and PRD spellings equivalent.
  for (const k of ['airlineCodes','allianceCodes','connectingAirportIds']) {
    const alias={airlineCodes:'airlines',allianceCodes:'alliances',connectingAirportIds:'connectingAirports'}[k];
    const value=filters[k]??filters[alias]??c[k]??c[alias];
    if (value!==undefined) {
      const values=[...new Set(list(value))].sort();
      if (values.length) filters[k]=values;
      else delete filters[k];
    }
    delete filters[alias];
  }
  if (c.stops!==undefined && filters.stops===undefined) filters.stops=c.stops;
  if (filters.stops!=null)filters.stops=[...new Set(list(filters.stops))].sort();
  if (c.bags!==undefined && filters.bags===undefined) filters.bags=c.bags;
  for (const k of ['maxStops','maxDurationMinutes','minCarryOn']) if(filters[k]==null && c[k]!=null)filters[k]=Number(c[k]);
  const priceRange=filters.priceRange??c.priceRange;
  if(priceRange!=null){
    requireQuery(priceRange&&typeof priceRange==='object'&&!Array.isArray(priceRange),'filters.priceRange','Invalid price range.');
    for(const [key,type] of [['minPrice','min'],['maxPrice','max']]) {
      const value=priceRange[type];
      if(value!=null&&filters[key]==null) {
        requireQuery(typeof value==='number'&&Number.isFinite(value)&&value>=0,'filters.priceRange','Invalid price bound.');
        filters[key]={currency,amountMinor:Math.round(value*100)};
      }
    }
  }
  const times=filters.times??c.times;
  if(times && !filters.timeWindows){
    if(Array.isArray(times)) filters.timeWindows=times;
    else if(typeof times==='object')filters.timeWindows=Object.entries(times)
      .map(([event,window])=>({...window,event,legIndex:window?.legIndex??0}));
  }
  if(filters.timeWindows)filters.timeWindows=[...filters.timeWindows].sort((a,b)=>a.legIndex-b.legIndex||String(a.event).localeCompare(String(b.event)));
  if(c.emissions!==undefined&&filters.emissions===undefined)filters.emissions=c.emissions==='true'||c.emissions===true;
  delete filters.priceRange;delete filters.times;
  for(const k of Object.keys(filters)) if(filters[k]==null) delete filters[k];
  const query={tripType,legs,travellers,cabin:c.cabin??'economy',currency,filters};
  validateQuery(query,places);
  return query;
}

function preference(db,sid) {
  const row=db.prepare('SELECT * FROM prd_sessions WHERE id=?').get(sid);
  return {locale:row?.locale??'en-US',currency:row?.currency??'USD',region:row?.region??'US',theme:row?.theme??'system',
          ...Object.fromEntries(Object.entries(notifications).map(([key,column])=>[key,Boolean(row?.[column])]))};
}

function writeState(db,sid,method,path,body,places,trace) {
  if (method==='PATCH' && ['/preferences','/preferences/notifications'].includes(path)) {
    const notify=path.endsWith('/notifications');
    const spec=notify?notifications:dictionary;
    allowed(body,keys(spec));
    const cols=keys(body);
    requireQuery(cols.length>0,'body','At least one preference is required.');
    for (const k of cols) requireQuery(notify?typeof body[k]==='boolean':spec[k].includes(body[k]),k,'Invalid preference.');
    db.prepare('UPDATE prd_sessions SET '+cols.map(x=>(notify?spec[x]:x)+'=?').join(',')+' WHERE id=?')
      .run(...cols.map(x=>notify?Number(body[x]):body[x]),sid);
    return preference(db,sid);
  }
  if (path==='/flights/track' && method==='POST') {
    allowed(body,['criteria']);
    requireQuery(body.criteria && typeof body.criteria==='object','criteria','A flight query is required.');
    const value=flightCriteria(body.criteria,places);
    // The full query, including filter arrays, dates, party, and currency, defines a track.
    const criteria=JSON.stringify(sortedJson(value));
    const id='v5-track-'+createHash('sha256').update(sid+'\n'+criteria).digest('hex').slice(0,28);
    db.prepare(`INSERT INTO prd_tracks(id,session_id,type,criteria_json,created_at) VALUES (?,?,'flight',?,?)
               ON CONFLICT(id) DO UPDATE SET active=1`).run(id,sid,criteria,new Date().toISOString());
    return {id,type:'flight',criteria:JSON.parse(criteria),active:true};
  }
  if (path.startsWith('/flights/track/') && method==='DELETE') {
    const id=path.split('/').at(-1);
    const result=db.prepare("UPDATE prd_tracks SET active=0 WHERE id=? AND session_id=? AND type='flight'").run(id,sid);
    if (!result.changes) throw new FlightSearchError(null,'Track not found.',404);
    return {id,active:false};
  }
  const stay=/^\/(hotels|vacation-rentals)\/([^/]+)\/save$/.exec(path);
  if (stay && method==='POST') {
    allowed(body,['saved']); const id=stay[2];
    requireQuery(typeof body.saved==='boolean','saved','Provide an explicit saved state.');
    if (!db.prepare('SELECT 1 FROM stays WHERE stay_id=? AND stay_type=?').get(id,stay[1]==='hotels'?'hotel':'vacation_rental'))
       throw new FlightSearchError(null,'Property not found.',404);
    if(body.saved) db.prepare('INSERT OR IGNORE INTO prd_saved VALUES (?,?,?)').run(sid,id,new Date().toISOString());
    else db.prepare('DELETE FROM prd_saved WHERE session_id=? AND property_id=?').run(sid,id);
    return {id,saved:body.saved};
  }
  if (path==='/feedback' && method==='POST') {
    allowed(body,['type','message','page']);
    const {type,message,page}=body;
    requireQuery(['bug','suggestion','other'].includes(type),'type','Unknown feedback type.');
    requireQuery(typeof message==='string' && message.trim().length && message.length<=1200 && !personal.test(message),'message','Provide a short non-personal demo message.');
    requireQuery(typeof page==='string' && /^\/[a-z0-9/-]{0,100}$/.test(page),'page','Invalid page path.');
    const id=randomUUID();
    db.prepare('INSERT INTO prd_feedback VALUES (?,?,?,?,?,?)').run(id,sid,type,message,page,new Date().toISOString());
    return {id,accepted:true};
  }
  if (path==='/events' && method==='POST') {
    allowed(body,['name','payload','timestamp']);
    const {name,payload,timestamp}=body;
    const eventFields={
      'search.submitted':['tripType','origin','destination','departureDate','returnDate','cabin','passengers'],
      'filter.changed':['filterKey','oldValue','newValue'], 'offer.expanded':['offerId','expanded'],
      'offer.selected':['offerId','direction'], 'map.marker.clicked':['entityType','entityId'],
      'date.applied':['startDate','endDate','mode'], 'preferences.changed':['key','value'],
      'dialog.opened':['dialogId','trigger'],'dialog.closed':['dialogId','trigger'],'api.error':['endpoint','code','status']
    };
    requireQuery(Object.hasOwn(eventFields,name),'name','Unknown event.');
    allowed(payload,eventFields[name]);
    const encoded=JSON.stringify(payload);
    requireQuery(encoded.length<=3000&&!personal.test(encoded),'payload','Invalid event payload.');
    requireQuery(typeof timestamp==='string' && /(?:Z|[+-]\d\d:\d\d)$/.test(timestamp) && Number.isFinite(Date.parse(timestamp)),'timestamp','A zoned timestamp is required.');
    const id=randomUUID();
    db.prepare('INSERT INTO prd_events VALUES (?,?,?,?,?,?)').run(id,sid,name,encoded,trace,timestamp);
    return {id,accepted:true};
  }
  throw new FlightSearchError(null,'Endpoint not found.',404);
}

export function stateRequest(options,req,path,body,places) {
  if (!options.statePath) throw new FlightSearchError(null,'Configure a writable V5 copy as TRAVEL_STATE_DB.',404);
  const origin=req.headers.origin;
  if (origin && !/^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin))
    throw new FlightSearchError(null,'Only a local origin is permitted.',403);
  const sid=req.headers['x-demo-session'];
  if (typeof sid!=='string'|| !/^[A-Za-z0-9_-]{16,64}$/.test(sid) || sid.startsWith('v5-course-synthetic-'))
    throw new FlightSearchError('X-Demo-Session','A local demo session is required.',403);
  const db=new DatabaseSync(options.statePath);
  try {
    db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
    if (req.method==='GET' && path==='/preferences')return success(preference(db,sid));
    if (req.method==='GET' && path==='/flights/track')return success({items:
      db.prepare('SELECT id,criteria_json FROM prd_tracks WHERE session_id=? AND active=1 ORDER BY id').all(sid)
        .map(r=>({id:r.id,criteria:JSON.parse(r.criteria_json),active:true}))});
    const token=req.headers['idempotency-key'];
    if (token!==undefined)requireQuery(typeof token==='string' && /^[\w.-]{1,80}$/.test(token),'Idempotency-Key','Invalid idempotency key.');
    const signature=createHash('sha256').update(JSON.stringify(sortedJson(body??{}))).digest('hex');
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('INSERT OR IGNORE INTO prd_sessions(id) VALUES (?)').run(sid);
      const key=[sid,req.method,path,token];
      const old=token?db.prepare('SELECT request_hash,response_json FROM prd_idempotency WHERE session_id=? AND method=? AND path=? AND key=?').get(...key):null;
      if(old)requireQuery(old.request_hash===signature,'Idempotency-Key','This key was used with different data.');
      const data=old?JSON.parse(old.response_json):writeState(db,sid,req.method,path,body??{},places,randomUUID());
      if(token&&!old)db.prepare('INSERT INTO prd_idempotency VALUES (?,?,?,?,?,?)').run(...key,signature,JSON.stringify(data));
      db.exec('COMMIT');
      return success(data);
    } catch (e) {db.exec('ROLLBACK');throw e;}
  } finally {db.close();}
}

export function prdReads(path,params,store) {
  const q=Object.fromEntries(params);
  for(const k of ['passengers','filters','legs']) if(q[k]!==undefined) {
    try { q[k]=JSON.parse(q[k]); }catch {throw new FlightSearchError(k,'Expected JSON.');}
  }
  if (path==='/price-history') {
    const origin=ref(q.origin??q.from,store.places).id, destination=ref(q.destination??q.to,store.places).id;
    const days=Number(String(q.range??'60').replace(/d$/,''));
    requireQuery(Number.isInteger(days)&&days>0&&days<=365,'range','Use a range of 1–365 days.');
    const currency=q.currency??'USD';validateCurrency(currency);
    return success({isDemoData:true,currency,points:store.db.prepare('SELECT * FROM prd_price_history WHERE origin=? AND destination=? AND observed_on>=? ORDER BY observed_on')
      .all(origin,destination,changeDays(clock,-days)).map(x=>({date:x.observed_on,price:money(convertMoney({amountMinor:x.amount_minor,currency:x.currency},currency))}))});
  }
  if (path==='/flights/search') {
    const search=flightCriteria(q,store.places);
    const result=searchFlights({...search,page:Number(q.page??1),pageSize:Number(q.pageSize??20),sort:q.sort??'best'},store);
    const p=result.results;
    const nearby=[];
    if (result.minPrice && search.tripType!=='multi_city') {
      for (let offset=-30;offset<=30;offset++) {
        const legs=search.legs.map(l=>({...l,departDate:changeDays(l.departDate,offset)}));
        const priced=searchFlights({...search,legs,pageSize:1},store).minPrice;
        if (priced)nearby.push(priced.amountMinor);
      }
    }
    nearby.sort((a,b)=>a-b);
    const at=fraction=>nearby[Math.floor((nearby.length-1)*fraction)];
    const amount=result.minPrice?.amountMinor;
    const priced=n=>money({amountMinor:n,currency:search.currency});
    const status=amount<at(.25)?'low':amount>at(.75)?'high':'typical';
    const priceInsight=nearby.length?{
      status,difference:priced(Math.abs(amount-at(.5))),typicalLow:priced(at(.25)),typicalMedian:priced(at(.5)),typicalHigh:priced(at(.75)),
      sampleCount:nearby.length,source:'price_calendar',isDemoData:true
    }:null;
    return success({offers:p.items.map(o=>({...o,price:money(o.totalPrice),totalPrice:money(o.totalPrice)})),
      minPrice:money(result.minPrice),priceInsight,bestSortRule:'Branch best-score order with price ties.',
      total:p.total,page:p.page,pageSize:p.pageSize,hasMore:p.page*p.pageSize<p.total,currency:search.currency,isDemoData:true});
  }
  const first=q.start??(q.month?q.month+'-01':clock);
  const days=Number(q.days??90),duration=Number(q.durationNights??7);
  requireQuery(isLocalDate(first)&&Number.isInteger(days)&&days>=1&&days<=180,'days','Use a valid start date and 1–180 days.');
  requireQuery(Number.isInteger(duration)&&duration>=0&&duration<=60,'durationNights','Invalid trip duration.');
  const search=flightCriteria({...q,depart:first,departureDate:first,return:changeDays(first,duration),returnDate:changeDays(first,duration)},store.places);
  const round=search.tripType==='round_trip';
  requireQuery(round||search.tripType==='one_way','tripType','Choose a one-way or round trip calendar.');
  const route=store.db.prepare(`SELECT 1 FROM prd_daily_prices WHERE trip_type=? AND cabin=? AND state='priced'
    AND origin IN (SELECT iata_code FROM airports WHERE iata_code=? OR destination_id=?)
    AND destination IN (SELECT iata_code FROM airports WHERE iata_code=? OR destination_id=?) LIMIT 1`);
  const [a,b]=[search.legs[0].origin.id,search.legs[0].destination.id];
  const supported=!!route.get(search.tripType,search.cabin,a,a,b,b);
  function point(depart,n) {
    const ret=round?changeDays(depart,n):null;
    const legs=search.legs.map((l,i)=>({...l,departDate:i?ret:depart}));
    const result=searchFlights({...search,legs,pageSize:1},store);
    const price=money(result.minPrice);
    return {date:depart,departureDate:depart,returnDate:ret,lowestPrice:price,available:price!==null,
            status:price?'priced':supported&&depart>=clock&&depart<=changeDays(clock,180)?'no_price':'unavailable'};
  }
  const dates=Array.from({length:days},(_,i)=>changeDays(first,i));
  const daily=dates.map(d=>point(d,duration));
  const values=daily.flatMap(d=>d.lowestPrice?[d.lowestPrice.amount]:[]).sort((a,b)=>a-b);
  const low=values[Math.floor(values.length/4)];
  daily.forEach(d=>{d.isLowPrice=d.lowestPrice!==null&&d.lowestPrice.amount<=low;});
  const points=path==='/flights/date-grid'&&round?dates.flatMap(d=>[-1,0,1].filter(v=>duration+v>=0)
    .map(v=>v===0?daily.find(x=>x.date===d):point(d,duration+v))):daily;
  return success({days:daily,points,currency:search.currency,routeSupported:supported,isDemoData:true});
}
