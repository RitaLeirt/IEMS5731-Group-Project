import { createHash } from 'node:crypto';
import { convertMoney, isLocalDate, requireQuery, validateCurrency, validateQuery } from './flight-search.mjs';

export function hasTable(db, name) {
  return Boolean(db?.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name));
}

export function httpsUrl(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value) || /[\x00-\x20\x7f\\]/u.test(value)) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {
    return undefined;
  }
}

export function destinationFaqs(db, destinationId) {
  if (!hasTable(db, 'destination_faqs')) return [];
  const sources = hasTable(db, 'destination_faq_sources');
  const select = sources ? ',s.label,s.url' : '';
  const join = sources ? 'LEFT JOIN destination_faq_sources s ON s.faq_id=f.id' : '';
  return db.prepare(`SELECT f.id,f.category_code AS categoryCode,f.question,f.answer ${select}
    FROM destination_faqs f ${join} WHERE f.destination_id=? ORDER BY f.position,f.id`).all(destinationId)
    .map(({label,url,...faq}) => {
      const link = httpsUrl(url);
      return {...faq,isSimulated:true,...(label?.trim() && link ? {source:{label,url:link}} : {})};
    });
}

export function priceHistoryCriteria(query) {
  const filters = {};
  for (const key of ['maxStops','maxDurationMinutes','minCarryOn']) {
    if (query.filters[key] !== undefined && !(key==='minCarryOn' && query.filters[key]===0)) filters[key]=query.filters[key];
  }
  for (const key of ['airlineCodes','allianceCodes','connectingAirportIds']) {
    if (query.filters[key]?.length) filters[key]=[...new Set(query.filters[key])].sort();
  }
  if (query.filters.stops?.length) {
    const stops=new Set(query.filters.stops.map(value=>value==='nonstop' ? '0' : value));
    if (stops.has('2+')) stops.delete('2');
    filters.stops=[...stops].sort();
  }
  if (query.filters.bags && query.filters.bags!=='any') filters.bags=query.filters.bags;
  if (query.filters.emissions) filters.emissions=true;
  for (const key of ['minPrice','maxPrice']) {
    const price=query.filters[key];
    if (price) filters[key]={currency:price.currency,amountMinor:price.amountMinor};
  }
  if (query.filters.timeWindows?.length) filters.timeWindows=query.filters.timeWindows
    .map(({legIndex,event,startMinute,endMinute})=>({legIndex,event,startMinute,endMinute}))
    .sort((a,b)=>a.legIndex-b.legIndex || a.event.localeCompare(b.event));
  const ref = ({ref:{kind,id}}) => ({kind,id});
  const {adults,children,infantsInSeat,infantsOnLap}=query.travellers;
  return {
    tripType:query.tripType,
    legs:query.searchLegs.map(({origin,destination,departDate})=>({origin:ref(origin),destination:ref(destination),departDate})),
    travellers:{adults,children,infantsInSeat,infantsOnLap},cabin:query.cabin,filters
  };
}

export function priceHistorySearchKey(query) {
  return createHash('sha256').update(JSON.stringify(priceHistoryCriteria(query))).digest('hex');
}

export function fixedPriceHistory({search,observedFrom,observedTo}, store) {
  const currency=search?.currency ?? 'USD';
  validateCurrency(currency);
  const filterCurrency=search?.filters?.minPrice?.currency ?? search?.filters?.maxPrice?.currency;
  const input=filterCurrency && search && typeof search==='object' && !Array.isArray(search)
    ? {...search,currency:filterCurrency} : search;
  const query=validateQuery(input,store.places);
  requireQuery(['one_way','round_trip'].includes(query.tripType), 'search.tripType', 'Price history requires one way or round trip.');
  requireQuery(query.stage==='outbound','search.stage','Price history requires an outbound search.');
  requireQuery(isLocalDate(observedFrom),'observedFrom','Expected a valid UTC date in YYYY-MM-DD format.');
  requireQuery(isLocalDate(observedTo) && observedTo>=observedFrom &&
    Date.parse(observedTo)-Date.parse(observedFrom)<90*86400000,'observedTo','Observation range must cover one to 90 days.');
  const db=store.profile==='demo' ? store.db : null;
  if (!hasTable(db,'flight_price_history')) return {points:[]};
  const rows=db.prepare(`SELECT observed_on,amount_minor,currency FROM flight_price_history
    WHERE search_key=? AND observed_on BETWEEN ? AND ? ORDER BY observed_on`)
    .all(priceHistorySearchKey(query),observedFrom,observedTo);
  return {points:rows.map(r=>({observedOn:r.observed_on,minPrice:convertMoney({amountMinor:r.amount_minor,currency:r.currency},currency),isSimulated:true}))};
}


export function exploreCarriers(flightOffers, store) {
  const codes=[...new Set(flightOffers.map(offer=>offer.legs[0].segments[0].marketingAirlineCode))];
  const db=store.profile==='demo' ? store.db : null;
  const logos=new Map();
  if (codes.length && hasTable(db,'carrier_logos')) {
    const rows=db.prepare(`SELECT carrier_id,asset_path FROM carrier_logos
      WHERE carrier_id IN (${codes.map(()=>'?').join(',')})`).all(...codes);
    for (const row of rows) logos.set(row.carrier_id,row.asset_path);
  }
  const names=new Map((store.airlines ?? []).map(airline=>[airline.code,airline.name]));
  return codes.map(code=>({code,name:names.get(code) ?? code,logoUrl:logos.get(code) ?? null}));
}
