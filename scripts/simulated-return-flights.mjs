import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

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

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (!process.argv[2]) throw new Error('Pass the SQLite demo path.');
  const db = new DatabaseSync(process.argv[2]);
  try {
    db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
    console.log('Enriched source quotes:', seedReturnFlightDemo(db));
    if (db.prepare('PRAGMA foreign_key_check').get()) throw new Error('Broken flight references.');
    db.exec('COMMIT');
  } finally {
    db.close();
  }
}
