import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { seedFlightClimate } from './simulated-flight-climate.mjs';

// Fictional January PVG–HKG schedules. Each reuses an eligible, priced return.
export function seedDepartures(db) {
  const sources = db.prepare("SELECT * FROM v1_offers WHERE profile='demo' AND id GLOB 'sim-rt-HKG-2027-01-07-2027-01-14-out-back-am-*'").all();
  const insertLeg = db.prepare('INSERT OR IGNORE INTO v1_legs VALUES (?,?,?,?)');
  const insertSegment = db.prepare('INSERT OR IGNORE INTO v1_segments VALUES (?,?,?,?,?,?,?,?,?,?)');
  const insertOffer = db.prepare('INSERT OR IGNORE INTO v1_offers VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const link = db.prepare('INSERT OR IGNORE INTO v1_offer_legs VALUES (?,?,?,?)');
  for (const row of sources) {
    const base = JSON.parse(row.dto_json);
    for (let slot = 0; slot < 21; slot++) {
      const carrier = ['MU','CX'][slot % 2];
      const legId = 'sim-PVG-HKG-20270107-' + slot;
      const id = row.id.replace('out-back-am', 'departure-' + slot);
      const minutes = 151 + (slot * 7) % 42;
      const localStamp = minute => new Date(Date.UTC(2027,0,7,0,minute)).toISOString().slice(0,19) + '+08:00';
      const depart = 370 + slot * 44;
      const segment = {...base.legs[0].segments[0], id:legId + '-1', marketingAirlineCode:carrier,
        operatingAirlineCode:carrier, flightNumber:'SIM ' + carrier + ' ' + (1120 + slot),
        departAt:localStamp(depart), arriveAt:localStamp(depart + minutes), emissionsKg:110 + slot * 2};
      const leg = {id:legId, segments:[segment], durationMinutes:minutes, stops:0};
      const add = (800 + slot * 190) * (row.adults + row.children + row.infants_in_seat);
      const price = row.amount_minor + add;
      const inbound = base.legs[1];
      const offer = {...base, id, legs:[leg,inbound], totalPrice:{...base.totalPrice,amountMinor:price},
        emissionsKg:inbound.segments.every(s => s.emissionsKg != null) ? inbound.segments.reduce((kg,s)=>kg+s.emissionsKg,segment.emissionsKg) : null,
        bestScore:70-slot, fareOptions:base.fareOptions.map(f => ({...f,id:f.id.replace(row.id,id),totalPrice:{...f.totalPrice,amountMinor:f.totalPrice.amountMinor+add}}))};
      insertLeg.run(row.profile, legId, minutes, 0);
      insertSegment.run(row.profile,segment.id,legId,0,'PVG','HKG',segment.departAt,segment.arriveAt,carrier,segment.flightNumber);
      insertOffer.run(row.profile,id,row.trip_type,row.cabin,row.adults,row.children,row.infants_in_seat,row.infants_on_lap,
        row.first_origin,row.first_destination,row.first_date,row.last_date,price,row.currency,JSON.stringify(offer),'Simulated January departure comparison');
      link.run(row.profile,id,0,legId);
      link.run(row.profile,id,1,inbound.id);
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const db = new DatabaseSync(process.argv[2]);
  try {
    db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
    seedDepartures(db);
    seedFlightClimate(db);
    db.exec('COMMIT');
  }
  finally { db.close(); }
}
