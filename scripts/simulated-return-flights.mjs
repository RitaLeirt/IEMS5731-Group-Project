import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { seedFlightClimate } from './simulated-flight-climate.mjs';

// These values are fictional and only for the January Hong Kong demo.
const alternatives = [
  { key: 'early', depart: '06:35', minutes: 175, kg: 125, delta: 750, score: 94 },
  { key: 'overnight', depart: '23:45', minutes: 180, kg: 135, delta: 1100, score: 93 },
  { key: 'connection', depart: '14:25', minutes: 280, kg: 164, delta: 1450, score: 90, wait: 50 },
  { key: 'split', depart: '21:30', minutes: 655, kg: 225, delta: 500, score: 91, wait: 425, separate: true },
];
const stamp = time => '2027-01-14T' + time + ':00+08:00';
const after = (time, minutes) =>
  new Date(Date.parse(time) + (minutes + 480) * 60000).toISOString().slice(0, 19) + '+08:00';

export function seedReturnFlightDemo(db) {
  const rows = db.prepare(`SELECT * FROM v1_offers WHERE profile='demo'
    AND id GLOB 'sim-rt-HKG-2027-01-07-2027-01-14-out-back-*'`).all();
  const save = db.prepare('UPDATE v1_offers SET dto_json=? WHERE profile=? AND id=?');
  const addOffer = db.prepare('INSERT OR IGNORE INTO v1_offers VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const addLeg = db.prepare('INSERT OR IGNORE INTO v1_legs VALUES (?,?,?,?)');
  const addSegment = db.prepare('INSERT OR IGNORE INTO v1_segments VALUES (?,?,?,?,?,?,?,?,?,?)');
  const addLink = db.prepare('INSERT OR IGNORE INTO v1_offer_legs VALUES (?,?,?,?)');
  for (const row of rows) {
    const dto = JSON.parse(row.dto_json);
    const [outbound, inbound] = dto.legs;
    outbound.typicalEmissionsKg = 160;
    outbound.segments[0].emissionsKg = 122;
    inbound.typicalEmissionsKg = 160;
    inbound.segments[0].emissionsKg = row.id.includes('back-late') ? 134 : 120;
    dto.emissionsKg = outbound.segments[0].emissionsKg + inbound.segments[0].emissionsKg;
    dto.separateTickets = false;
    save.run(JSON.stringify(dto), row.profile, row.id);
    if (!row.id.includes('back-am')) continue;
    alternatives.forEach((sample, index) => {
      const id = row.id.replace('back-am', 'return-demo-' + sample.key);
      const legId = 'return-demo-HKG-PVG-2027-01-14-' + sample.key;
      const segment = (position, from, to, departAt, minutes, kg, airline) => ({
        ...inbound.segments[0], id: legId + '-' + position,
        origin: {kind: 'airport', id: from}, destination: {kind: 'airport', id: to},
        departAt, arriveAt: after(departAt, minutes), emissionsKg: kg,
        flightNumber: 'SIM ' + airline + ' ' + (890 + index * 2 + position),
        marketingAirlineCode: airline, operatingAirlineCode: airline,
      });
      const start = stamp(sample.depart);
      const segments = sample.wait
        ? [segment(0, 'HKG', 'XMN', start, 95, 70, 'CX'),
          segment(1, 'XMN', 'PVG', after(start, 95 + sample.wait), sample.minutes - 95 - sample.wait, sample.kg - 70, 'MU')]
        : [segment(0, 'HKG', 'PVG', start, sample.minutes, sample.kg, 'CX')];
      const add = sample.delta * (row.adults + row.children);
      const price = row.amount_minor + add;
      const offer = {
        ...dto, id, legs: [outbound, {id: legId, segments, stops: segments.length - 1,
          durationMinutes: sample.minutes, typicalEmissionsKg: 160}],
        totalPrice: {...dto.totalPrice, amountMinor: price}, bestScore: sample.score,
        emissionsKg: outbound.segments[0].emissionsKg + sample.kg, separateTickets: !!sample.separate,
        ...(sample.separate ? {carryOnIncluded: null, checkedBagsIncluded: null} : {}),
        fareOptions: dto.fareOptions.map(fare => ({
          ...fare, id: fare.id.replace(row.id, id),
          totalPrice: {...fare.totalPrice, amountMinor: fare.totalPrice.amountMinor + add},
          ...(sample.separate ? {carryOnIncluded: null, checkedBagsIncluded: null, baggageNote: 'Allowance varies by ticket in this simulation.'} : {}),
        })),
      };
      addLeg.run(row.profile, legId, sample.minutes, segments.length - 1);
      segments.forEach((s, pos) => addSegment.run(row.profile, s.id, legId, pos, s.origin.id, s.destination.id,
        s.departAt, s.arriveAt, s.marketingAirlineCode, s.flightNumber));
      addOffer.run(row.profile, id, row.trip_type, row.cabin, row.adults, row.children, row.infants_in_seat,
        row.infants_on_lap, row.first_origin, row.first_destination, row.first_date, row.last_date, price,
        row.currency, JSON.stringify(offer), 'IEMS5731 simulated return-flight comparison');
      addLink.run(row.profile, id, 0, outbound.id);
      addLink.run(row.profile, id, 1, legId);
    });
  }
  return rows.length;
}


function simulationHash(value) {
  let hash = 2166136261;
  for (const char of value) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function shiftLocalTimestamp(value, minutes) {
  const local = new Date(Date.parse(value.slice(0, 19) + 'Z') + minutes * 60000);
  return local.toISOString().slice(0, 19) + value.slice(19);
}

export function seedReturnFlightCoverage(db) {
  const rows = db.prepare("SELECT * FROM v1_offers WHERE profile='demo' ORDER BY id").all();
  const places = new Map(db.prepare("SELECT id,dto_json FROM v1_places WHERE profile='demo' AND kind='airport'").all()
    .map(({id,dto_json}) => [id,JSON.parse(dto_json).location]));
  const carrierCatalog = new Set(db.prepare('SELECT carrier_id FROM carriers').all().map(row => row.carrier_id));
  const corridor = (from, to) => from + '>' + to;
  const carriers = new Map();
  for (const row of db.prepare(`SELECT origin_id, destination_id, marketing_airline_code, count(*) AS uses
    FROM v1_segments WHERE profile='demo' AND id NOT GLOB 'coverage-return-*'
    GROUP BY 1,2,3 ORDER BY uses DESC, marketing_airline_code`).all()) {
    if (!carrierCatalog.has(row.marketing_airline_code)) continue;
    const key = corridor(row.origin_id, row.destination_id);
    if (!carriers.has(key)) carriers.set(key, []);
    carriers.get(key).push(row.marketing_airline_code);
  }
  const offers = rows.map(row => ({row, dto:JSON.parse(row.dto_json)}));
  const knownEstimates = new Map();
  const knownTypical = new Map();
  for (const {dto} of offers) {
    for (const leg of dto.legs) {
      if (leg.typicalEmissionsKg > 0) knownTypical.set(leg.id, leg.typicalEmissionsKg);
      for (const segment of leg.segments) {
        if (Number.isFinite(segment.emissionsKg)) knownEstimates.set(segment.id, segment.emissionsKg);
      }
    }
  }
  function distance(from, to) {
    const start = places.get(from), end = places.get(to);
    if (!start || !end) throw new Error('Unknown airport in demo emissions: ' + corridor(from, to));
    const rad = Math.PI / 180;
    const h = Math.sin((end.lat - start.lat) * rad / 2) ** 2 +
      Math.cos(start.lat * rad) * Math.cos(end.lat * rad) * Math.sin((end.lng - start.lng) * rad / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
  }
  const cabinFactor = {economy:1, premium_economy:1.18, business:1.7, first:2.2};
  const estimate = (from, to, cabin) => (48 + distance(from, to) * 0.079) * (cabinFactor[cabin] ?? 1);
  const save = db.prepare('UPDATE v1_offers SET dto_json=? WHERE profile=? AND id=?');
  function enrich(dto) {
    for (const leg of dto.legs) {
      for (const segment of leg.segments) {
        const variation = 0.83 + (simulationHash(segment.id) % 36) / 100;
        segment.emissionsKg = knownEstimates.get(segment.id) ??
          Math.round(estimate(segment.origin.id, segment.destination.id, segment.cabin) * variation);
      }
      if (leg.id === 'return-demo-HKG-PVG-2027-01-14-early') {
        delete leg.typicalEmissionsKg;
      } else if (leg.id === 'return-demo-HKG-PVG-2027-01-14-connection' || leg.id === 'return-demo-HKG-PVG-2027-01-14-split') {
        leg.typicalEmissionsKg = 160;
      } else if (knownTypical.has(leg.id) || simulationHash(leg.id) % 5 < 2) {
        const first = leg.segments[0], last = leg.segments.at(-1);
        leg.typicalEmissionsKg = knownTypical.get(leg.id) ??
          Math.round(estimate(first.origin.id, last.destination.id, first.cabin));
      } else {
        delete leg.typicalEmissionsKg;
      }
    }
    for (const leg of dto.legs) {
      const sample = simulationHash('contrail:' + leg.id) % 10;
      // Keep the demonstration route populated with one example of each level.
      const showcase = {
        'sim-leg-HKG-2027-01-14-back-am': 'low',
        'return-demo-HKG-PVG-2027-01-14-connection': 'medium',
        'return-demo-HKG-PVG-2027-01-14-split': 'high',
      };
      if (Object.hasOwn(showcase, leg.id)) leg.contrailWarmingPotential = showcase[leg.id];
      else if (sample === 9) delete leg.contrailWarmingPotential;
      else leg.contrailWarmingPotential = sample < 4 ? 'low' : sample < 7 ? 'medium' : 'high';
    }
    dto.emissionsKg = dto.legs.flatMap(leg => leg.segments).reduce((sum, s) => sum + s.emissionsKg, 0);
  }
  const groups = new Map();
  for (const item of offers) {
    const {row, dto} = item;
    const original = row.dto_json;
    enrich(dto);
    const updated = JSON.stringify(dto);
    if (updated !== original) save.run(updated, row.profile, row.id);
    if (row.trip_type !== 'round_trip') continue;
    const key = JSON.stringify([row.first_origin, row.first_destination, row.first_date, row.last_date,
      row.cabin, row.adults, row.children, row.infants_in_seat, row.infants_on_lap, dto.legs[0].id]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const addOffer = db.prepare('INSERT INTO v1_offers VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const addLeg = db.prepare('INSERT OR IGNORE INTO v1_legs VALUES (?,?,?,?)');
  const addSegment = db.prepare('INSERT OR IGNORE INTO v1_segments VALUES (?,?,?,?,?,?,?,?,?,?)');
  const addLink = db.prepare('INSERT INTO v1_offer_legs VALUES (?,?,?,?)');
  let added = 0;
  for (const group of groups.values()) {
    const {row, dto} = group.reduce((best, item) => item.row.amount_minor < best.row.amount_minor ? item : best);
    const [outbound] = dto.legs;
    const inbounds = group.map(({dto}) => dto.legs[1]);
    const template = inbounds.find(leg => leg.stops === 0) ?? dto.legs[1];
    const original = template.segments[0];
    // Keep the documented MU blackout on the comparison grid's January 13 return.
    const isBlackout = row.first_origin === 'PVG' && row.first_destination === 'HKG' &&
      row.first_date === '2027-01-07' && row.last_date === '2027-01-13';
    const catalog = (carriers.get(corridor(original.origin.id, original.destination.id)) ?? [])
      .filter(code => !isBlackout || code !== 'MU');
    const existing = new Set(inbounds.map(leg => leg.id));
    const carrierCodes = new Set(inbounds.map(leg => leg.segments[0].marketingAirlineCode));
    const primary = row.first_origin === 'PVG' && row.first_destination === 'HKG' &&
      row.first_date === '2027-01-07' && row.last_date === '2027-01-14';
    const minimum = primary ? 6 : 3;
    const diversifies = () => carrierCodes.size < 2 && catalog.some(code => !carrierCodes.has(code));
    if (existing.size >= minimum && !diversifies()) continue;
    const latestOutboundArrival = Date.parse(outbound.segments.at(-1).arriveAt);
    const schedule = new Set(inbounds.map(leg => {
      const s = leg.segments[0];
      return s.departAt + ':' + s.marketingAirlineCode;
    }));
    for (let index = 0; index < 1440 && (existing.size < minimum || diversifies()); index++) {
      const localMinute = (360 + index * 137) % 1440;
      const baseMinute = Number(original.departAt.slice(11, 13)) * 60 + Number(original.departAt.slice(14, 16));
      const offset = localMinute - baseMinute;
      const departAt = shiftLocalTimestamp(original.departAt, offset);
      if (Date.parse(departAt) <= latestOutboundArrival || departAt.slice(0, 10) !== row.last_date) continue;
      const carrier = catalog.find(code => !carrierCodes.has(code)) ??
        (catalog.length ? catalog[index % catalog.length] : original.marketingAirlineCode);
      const scheduleKey = departAt + ':' + carrier;
      if (schedule.has(scheduleKey)) continue;
      const legId = ['coverage-return', template.id, localMinute, carrier].join('-');
      if (existing.has(legId)) continue;
      const segments = template.segments.map((s, position) => {
        const next = {...s, id:legId + '-' + position,
          departAt:shiftLocalTimestamp(s.departAt, offset), arriveAt:shiftLocalTimestamp(s.arriveAt, offset),
          flightNumber:'SIM ' + (position === 0 ? carrier : s.marketingAirlineCode) + ' ' +
            (1200 + simulationHash(legId + ':' + position) % 7900)};
        if (position === 0 && carrier !== s.marketingAirlineCode) {
          next.marketingAirlineCode = next.operatingAirlineCode = carrier;
          next.aircraft = null;
          delete next.legroomCm;
          delete next.amenityCodes;
        }
        return next;
      });
      const inbound = {id:legId, segments, stops:template.stops, durationMinutes:template.durationMinutes};
      const id = row.id + ':return:' + legId;
      const delta = (700 + index % 7 * 190) * (row.adults + row.children + row.infants_in_seat);
      const amount = row.amount_minor + delta;
      const offer = {...dto, id, legs:[outbound,inbound], totalPrice:{...dto.totalPrice,amountMinor:amount},
        bestScore:Math.min(...group.map(({dto}) => dto.bestScore)) - 1 - index,
        fareOptions:dto.fareOptions.map((fare, i) => ({...fare, id:id + ':fare:' + i, providerLabel:'Simulated Air Desk',
          totalPrice:{...fare.totalPrice,amountMinor:fare.totalPrice.amountMinor + delta}}))};
      enrich(offer);
      addLeg.run(row.profile, legId, inbound.durationMinutes, inbound.stops);
      segments.forEach((s, i) => addSegment.run(row.profile,s.id,legId,i,s.origin.id,s.destination.id,s.departAt,s.arriveAt,
        s.marketingAirlineCode,s.flightNumber));
      addOffer.run(row.profile,id,row.trip_type,row.cabin,row.adults,row.children,row.infants_in_seat,row.infants_on_lap,
        row.first_origin,row.first_destination,row.first_date,row.last_date,amount,row.currency,JSON.stringify(offer),
        'IEMS5731 simulated return-flight coverage');
      addLink.run(row.profile,id,0,outbound.id);
      addLink.run(row.profile,id,1,legId);
      existing.add(legId);
      schedule.add(scheduleKey);
      carrierCodes.add(carrier);
      added++;
    }
    if (existing.size < minimum) throw new Error('Not enough compatible returns for ' + row.id);
  }
  return {groups:groups.size, added};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (!process.argv[2]) throw new Error('Pass the SQLite demo path.');
  const db = new DatabaseSync(process.argv[2]);
  try {
    db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
    console.log(seedReturnFlightCoverage(db));
    console.log(seedFlightClimate(db));
    if (db.prepare('PRAGMA foreign_key_check').get()) throw new Error('Broken flight references.');
    db.exec('COMMIT');
  } finally {
    db.close();
  }
}
