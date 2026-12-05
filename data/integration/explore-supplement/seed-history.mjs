import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { openSource } from '../../../backend/source.mjs';
import { searchFlights, validateQuery } from '../../../backend/flight-search.mjs';
import { priceHistoryCriteria, priceHistorySearchKey } from '../../../backend/explore-supplement.mjs';

const database = process.argv[2];
if (!database) throw new Error('Supply a writable copy of the V5 SQLite database.');
const observedTo='2026-12-04';
const days=13;
const sample=(text)=>createHash('sha256').update(text).digest().readUInt32BE();
const airport=(id)=>({kind:'airport',id});
const city=(id)=>({kind:'city',id});
const party=(adults=1)=>({adults,children:0,infantsInSeat:0,infantsOnLap:0});
const store = openSource({source:'sqlite',profile:'demo',dbPath:database});
const keys = new Map();
const points = [];

function addHistory(input, candidates) {
  const query = validateQuery(input, store.places);
  const criteria = priceHistoryCriteria(query);
  const key = priceHistorySearchKey(query);
  if (keys.has(key) || !candidates.length) return;
  const seed = {...store,offersFor:()=>candidates};
  const anchor = searchFlights(input,seed).minPrice;
  if (!anchor) return;
  keys.set(key,JSON.stringify(criteria));

  for (let offset=days-1; offset>=0; offset--) {
    const date=new Date(Date.parse(observedTo)-offset*86400000).toISOString().slice(0,10);
    const observation = sample(key+date);
    // Sparse observation days and supplier availability are deterministic.
    if (offset>0 && (offset===3 || observation%7===0)) continue;
    const observedOffers = offset===0 ? candidates : candidates.flatMap(offer=>{
      const variant=sample(offer.id+date);
      if (variant%13===0) return [];
      const shift=92+(variant%23);
      return [{...offer,totalPrice:{...offer.totalPrice,amountMinor:Math.round(offer.totalPrice.amountMinor*shift/100)}}];
    });
    const minimum = offset===0 ? anchor : searchFlights(input,{...seed,offersFor:()=>observedOffers}).minPrice;
    if (minimum) points.push([key,date,minimum.amountMinor,minimum.currency]);
  }
}

const read=store.db.prepare(`SELECT dto_json FROM v1_offers WHERE profile='demo' AND trip_type=?
  AND cabin=? AND adults=? AND children=? AND infants_in_seat=? AND infants_on_lap=?
  AND first_date=? AND last_date=? AND first_origin=? AND first_destination=? ORDER BY id`);

function searchOf(row) {
  const from=airport(row.first_origin);
  const to=airport(row.first_destination);
  return {
    tripType:row.trip_type,cabin:row.cabin,currency:'USD',pageSize:1,
    travellers:{adults:row.adults,children:row.children,infantsInSeat:row.infants_in_seat,infantsOnLap:row.infants_on_lap},
    legs:[
      {origin:from,destination:to,departDate:row.first_date},
      ...(row.trip_type==='round_trip' ? [{origin:to,destination:from,departDate:row.last_date}] : [])
    ]
  };
}
try {
  const rows=store.db.prepare(`WITH journeys AS (
    SELECT DISTINCT first_origin,first_destination,first_date,last_date,trip_type,cabin,adults,children,infants_in_seat,infants_on_lap
    FROM v1_offers WHERE profile='demo' AND trip_type IN ('one_way','round_trip') AND first_date>?
  ), ranked AS (
    SELECT *,ROW_NUMBER() OVER(PARTITION BY first_origin,first_destination,trip_type ORDER BY
      first_date,last_date,cabin,adults,children,infants_in_seat,infants_on_lap) rank
    FROM journeys
  )
  SELECT * FROM ranked WHERE rank<=2 OR
    (first_origin IN ('PVG','HKG','SZX','CAN','SHA') AND first_destination IN ('HKG','NRT','HND','KIX','SIN','ICN','PVG')
     AND first_date BETWEEN '2026-12-09' AND '2027-01-10')
  ORDER BY first_origin,first_destination,trip_type,rank`).all(observedTo);
  for (const row of rows) {
    const input = searchOf(row);
    const offers=read.all(row.trip_type,row.cabin,row.adults,row.children,row.infants_in_seat,row.infants_on_lap,
      row.first_date,row.last_date,row.first_origin,row.first_destination).map(({dto_json})=>JSON.parse(dto_json));
    addHistory(input,offers);
    if (offers.length && row.rank===1) {
      const offer=offers[0];
      const codes=[...new Set(offer.legs.flatMap(leg=>leg.segments.map(seg=>seg.marketingAirlineCode)))];
      addHistory({...input,filters:{maxStops:Math.max(...offer.legs.map(leg=>leg.stops)),airlineCodes:codes}},offers);
    }
  }

  // Stable examples for Explore hand-off, including city scopes and amount filters.
  for (const [depart,back] of [['2026-12-11','2026-12-18'],['2027-01-07','2027-01-14']]) {
    for (const to of [airport('HKG'),city('hong-kong')]) for (const t of [party(),party(2),{...party(2),children:1}]) {
      const query={tripType:'round_trip',cabin:'economy',travellers:t,legs:[
        {origin:airport('PVG'),destination:to,departDate:depart},
        {origin:to,destination:airport('PVG'),departDate:back}
      ]};
      const matching = store.offersFor(validateQuery(query,store.places)).filter(o=>
        o.legs[0].segments[0].origin.id==='PVG' && o.legs[0].segments.at(-1).destination.id==='HKG');
      for (const filters of [
        {},{maxStops:0},{airlineCodes:['CX','MU']},{maxPrice:{amountMinor:150000,currency:'USD'}},
        {stops:['nonstop']},{bags:'included'},{bags:'not_included'},{emissions:true},
        {maxDurationMinutes:210},{minCarryOn:1},{allianceCodes:['oneworld','skyteam']},
        {timeWindows:[{legIndex:0,event:'departure',startMinute:360,endMinute:720}]}
      ]) {
        addHistory({...query,filters},matching);
      }
    }
  }
} finally {
  store.close();
}
if (points.length<10001) throw new Error('Fixed-query historical observation coverage is below 10,001.');
const db=new DatabaseSync(database);
try {
  db.exec('PRAGMA foreign_keys=ON; BEGIN');
  const insertKey=db.prepare('INSERT INTO flight_price_history_queries VALUES(?,?)');
  for (const [key,criteria] of keys) insertKey.run(key,criteria);
  const insertPoint=db.prepare('INSERT INTO flight_price_history VALUES(?,?,?,?)');
  for (const point of points) insertPoint.run(...point);
  db.exec('COMMIT');
} finally {
  db.close();
}
console.log('Fixed-query history:',keys.size,'queries and',points.length,'observations.');
