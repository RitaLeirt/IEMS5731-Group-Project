import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

const cabinFactor = {economy:1, premium_economy:1.18, business:1.7, first:2.2};
const factors = [0.79, 0.88, 0.95, 1, 1.06, 1.15, 1.29];
const frequency = [43, 113, 222, 310, 224, 154, 67];

function hash(value) {
  let result = 2166136261;
  for (const char of value) result = Math.imul(result ^ char.charCodeAt(0), 16777619);
  return result >>> 0;
}

export function weightedMedian(samples) {
  if (!samples.length) return null;
  let remaining = samples.reduce((sum, row) => sum + row.days, 0) / 2;
  for (const row of [...samples].sort((a,b) => a.kg - b.kg)) {
    remaining -= row.days;
    if (remaining <= 0) return row.kg;
  }
  return null;
}

function marketFor(leg) {
  const first = leg.segments[0], last = leg.segments.at(-1);
  const origin = first.origin.id, destination = last.destination.id;
  const cabin = first.cabin, year = Number(first.departAt.slice(0,4)) - 1;
  return {id:[origin,destination,cabin,year].join(':'),origin,destination,cabin,year};
}

export function seedFlightClimate(db) {
  db.exec(readFileSync(new URL('../data/integration/flight-climate-demo.sql', import.meta.url),'utf8'));
  const airports = new Map(db.prepare("SELECT id,dto_json FROM v1_places WHERE profile='demo' AND kind='airport'").all()
    .map(({id,dto_json}) => [id,JSON.parse(dto_json).location]));
  const distances = new Map();
  function model(from, to, cabin) {
    const key = from + ':' + to;
    if (!distances.has(key)) {
      const a = airports.get(from), b = airports.get(to);
      if (!a || !b) throw new Error('Missing coordinates for climate estimate: ' + key);
      const rad = Math.PI / 180;
      const h = Math.sin((b.lat-a.lat)*rad/2)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2;
      distances.set(key,12742*Math.asin(Math.sqrt(Math.min(1,h))));
    }
    return (40 + 0.073 * distances.get(key)) * (cabinFactor[cabin] ?? 1);
  }

  const batch = db.prepare("SELECT id,dto_json FROM v1_offers WHERE profile='demo' AND id>? ORDER BY id LIMIT 1500");
  const legs = new Map(), markets = new Map(), segmentEstimates = new Map();
  function eachOffer(callback) {
    let after = '';
    for (;;) {
      const rows = batch.all(after);
      if (!rows.length) return;
      for (const row of rows) callback(row, JSON.parse(row.dto_json));
      after = rows.at(-1).id;
    }
  }
  eachOffer((_, offer) => {
    for (const leg of offer.legs) {
      if (!legs.has(leg.id)) {
        const market = marketFor(leg);
        legs.set(leg.id,market.id);
        if (!markets.has(market.id)) markets.set(market.id,{...market,count:0});
        markets.get(market.id).count++;
      }
      for (const segment of leg.segments) {
        if (Number.isFinite(segment.emissionsKg) && !segmentEstimates.has(segment.id)) {
          segmentEstimates.set(segment.id,segment.emissionsKg);
        }
      }
    }
  });

  const history = db.prepare('INSERT OR REPLACE INTO demo_flight_emission_history VALUES (?,?,?,?,?,?,?,?,1)');
  for (const market of markets.values()) {
    const center = model(market.origin,market.destination,market.cabin);
    const adjusted = center * (0.98 + hash(market.id) % 5 / 100);
    const samples = factors.slice(0,Math.min(factors.length,market.count)).map((factor,i) => ({
      kg:Math.round(adjusted * factor), days:frequency[i],
    }));
    market.sampleSize = samples.length;
    market.typical = samples.length >= 3 ? weightedMedian(samples) : null;
    samples.forEach((row,i) => history.run(market.id,market.origin,market.destination,market.cabin,market.year,i,row.kg,row.days));
  }
  const saveLeg = db.prepare("INSERT OR REPLACE INTO demo_flight_leg_climate VALUES ('demo',?,?,?,?,?,?,?,1)");
  const saveOffer = db.prepare("UPDATE v1_offers SET dto_json=? WHERE profile='demo' AND id=?");
  const staged = new Set();
  let changed = 0;
  eachOffer((row, offer) => {
    for (const leg of offer.legs) {
      const market = markets.get(legs.get(leg.id));
      for (const segment of leg.segments) {
        segment.emissionsKg = segmentEstimates.get(segment.id) ?? Math.round(
          model(segment.origin.id,segment.destination.id,segment.cabin) * (0.82 + hash(segment.id) % 39 / 100),
        );
      }
      const scenario = hash('contrail-scenario:' + leg.id) % 10;
      leg.contrailWarmingPotential = scenario < 4 ? 'low' : scenario < 8 ? 'medium' : 'high';
      if(market.typical === null) {
        delete leg.typicalEmissionsKg;
        delete leg.emissionsBaseline;
      } else {
        leg.typicalEmissionsKg = market.typical;
        leg.emissionsBaseline = {referenceYear:market.year,sampleSize:market.sampleSize,source:'simulated_route_history'};
      }
      if (!staged.has(leg.id)) {
        const kg = leg.segments.reduce((sum,s) => sum+s.emissionsKg,0);
        saveLeg.run(leg.id,kg,market.id,market.year,market.sampleSize,market.typical,leg.contrailWarmingPotential);
        staged.add(leg.id);
      }
    }
    offer.emissionsKg = offer.legs.flatMap(leg=>leg.segments).reduce((sum,s)=>sum+s.emissionsKg,0);
    const next = JSON.stringify(offer);
    if (next !== row.dto_json) {saveOffer.run(next,row.id); changed++;}
  });
  return {legs:legs.size,markets:markets.size,changed};
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  if(!process.argv[2])throw new Error('Pass an existing demo SQLite path.');
  const db = new DatabaseSync(process.argv[2]);
  try {
    db.exec('PRAGMA busy_timeout=10000; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
    console.log(seedFlightClimate(db));
    if(db.prepare('PRAGMA foreign_key_check(demo_flight_leg_climate)').get())throw new Error('Broken flight climate link.');
    db.exec('COMMIT');
  } finally { db.close(); }
}
