import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { seedFlightClimate } from './simulated-flight-climate.mjs';

// Seed only existing bookable round trips. No new date or passenger combination is inferred.
const groups = ['first_origin','first_destination','first_date','last_date','cabin','adults','children','infants_in_seat','infants_on_lap'];
const key = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,20);
const minute = stamp => Number(stamp.slice(11,13))*60+Number(stamp.slice(14,16));
const demoWeek = (start,end) => (start==='2027-01-07' && end==='2027-01-14') || (start==='2026-12-11' && end==='2026-12-18');
function shift(stamp,minutes) {
  return new Date(Date.parse(stamp.slice(0,19)+'Z')+minutes*60000).toISOString().slice(0,19)+stamp.slice(19);
}

function fill(db) {
  const ledger = db.prepare('INSERT INTO v1_offers VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const legRow = db.prepare('INSERT OR IGNORE INTO v1_legs VALUES (?,?,?,?)');
  const segmentRow = db.prepare('INSERT OR IGNORE INTO v1_segments VALUES (?,?,?,?,?,?,?,?,?,?)');
  const link = db.prepare('INSERT INTO v1_offer_legs VALUES (?,?,?,?)');
  const carriers=new Map();
  for(const s of db.prepare("SELECT origin_id,destination_id,marketing_airline_code,count(*) AS n FROM v1_segments WHERE profile='demo' GROUP BY 1,2,3 ORDER BY n DESC,marketing_airline_code").all()){
    const route=s.origin_id+'-'+s.destination_id;
    if(!carriers.has(route))carriers.set(route,[]);
    carriers.get(route).push(s.marketing_airline_code);
  }

  function expand(legs,minimum) {
    const template=legs[0];
    const occupied=new Set(legs.map(leg=>minute(leg.segments[0].departAt)));
    for(let index=0;legs.length<minimum;index++){
      const time=(370+index*137)%1440;
      if(occupied.has(time))continue;
      occupied.add(time);
      const delta=time-minute(template.segments[0].departAt);
      const id='schedule-'+key(template.id,template.segments[0].departAt,template.segments[0].cabin,time);
      const offset=time%7-3;
      const segments=template.segments.map((s,i)=>{
        const available=carriers.get(s.origin.id+'-'+s.destination.id) ?? [s.marketingAirlineCode];
        const carrier=available[index%available.length];
        return {...s,id:id+'-'+i,departAt:shift(s.departAt,delta),arriveAt:shift(s.arriveAt,delta),
          marketingAirlineCode:carrier,operatingAirlineCode:carrier,flightNumber:carrier+' '+(1000+(parseInt(key(id,i).slice(0,7),16)%8000)),
          emissionsKg:Math.max(1,Math.round(s.emissionsKg*(1+offset/30)))};
      });
      legRow.run('demo',id,template.durationMinutes,template.stops);
      for(const [i,s] of segments.entries()) segmentRow.run('demo',s.id,id,i,s.origin.id,s.destination.id,s.departAt,s.arriveAt,s.marketingAirlineCode,s.flightNumber);
      legs.push({...template,id,segments});
    }
  }
  const population=db.prepare("SELECT "+groups+" FROM v1_offers WHERE profile='demo' AND trip_type='round_trip' GROUP BY "+groups).all();
  const rows=db.prepare("SELECT * FROM v1_offers WHERE profile='demo' AND trip_type='round_trip' AND "+groups.map(c=>c+'=?').join(' AND ')+' ORDER BY amount_minor,id');
  let added=0,covered=0;
  for(const g of population){
    const featured=demoWeek(g.first_date,g.last_date);
    if(!featured && !(g.cabin==='economy' && g.adults===1 && !g.children && !g.infants_in_seat && !g.infants_on_lap) && g.first_origin!=='PVG')continue;
    const parts=groups.map(c=>g[c]);
    const existing=rows.all(...parts);
    const row=existing[0], base=JSON.parse(row.dto_json);
    const departures=new Map(),returns=new Map(),pairs=new Map();
    for(const r of existing){
      const [a,b]=JSON.parse(r.dto_json).legs;
      departures.set(a.id,a);returns.set(b.id,b);
      if(!pairs.has(a.id))pairs.set(a.id,new Set());
      pairs.get(a.id).add(b.id);
    }
    const out=[...departures.values()],back=[...returns.values()];
    expand(out,featured?7:4);
    expand(back,featured?5:2);
    const target=featured?5:2;
    for(const [i,a] of out.entries()){
      const selected=pairs.get(a.id) ?? new Set();
      for(const [j,b] of back.entries()){
        if(selected.size>=target)break;
        if(selected.has(b.id)||Date.parse(a.segments.at(-1).arriveAt)>=Date.parse(b.segments[0].departAt))continue;
        const id='demo-pair-'+key(parts,a.id,b.id);
        const extra=(490+185*i+130*j)*(g.adults+g.children+g.infants_in_seat);
        const offer={...base,id,legs:[a,b],bestScore:base.bestScore-2-i-j,
          emissionsKg:[...a.segments,...b.segments].reduce((kg,s)=>kg+s.emissionsKg,0),
          totalPrice:{...base.totalPrice,amountMinor:row.amount_minor+extra},
          fareOptions:base.fareOptions.map((f,k)=>({...f,id:id+'-fare-'+k,totalPrice:{...f.totalPrice,amountMinor:f.totalPrice.amountMinor+extra}}))};
        ledger.run('demo',id,'round_trip',g.cabin,g.adults,g.children,g.infants_in_seat,g.infants_on_lap,g.first_origin,g.first_destination,g.first_date,g.last_date,
          offer.totalPrice.amountMinor,row.currency,JSON.stringify(offer),'Simulated comparison schedules');
        link.run('demo',id,0,a.id);link.run('demo',id,1,b.id);selected.add(b.id);added++;
      }
      if(selected.size<target)throw new Error('Insufficient compatible returns for '+a.id);
    }
    covered++;
  }
  return {covered,added};
}
if (!process.argv[2]) throw new Error('Supply an existing integration SQLite file.');
const db=new DatabaseSync(process.argv[2]);
try {
  db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
  console.log(fill(db));
  console.log(seedFlightClimate(db));
  if(db.prepare('PRAGMA foreign_key_check').get())throw new Error('Broken flight references');
  db.exec('COMMIT');
} finally {db.close();}
