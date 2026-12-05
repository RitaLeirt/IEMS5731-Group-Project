import { DatabaseSync } from 'node:sqlite';
import { defaultDatabase, defaultSnapshot, ensureDefaultDatabase } from './prepare-db.mjs';
import { flightFixture } from './flight-fixture.mjs';
export { defaultDatabase };
export function openSource({
  source,
  profile,
  dbPath = defaultDatabase
}) {
  if (!['json', 'sqlite'].includes(source) || !['fixture', 'demo'].includes(profile) || source === 'json' && profile !== 'fixture') throw new Error('Select json/fixture, sqlite/fixture or sqlite/demo.');
  if (source === 'json') return {
    ...flightFixture.seed,
    profile,
    db: null,
    close() {}
  };
  if (dbPath === defaultDatabase) ensureDefaultDatabase();
  let db = new DatabaseSync(dbPath, {
    readOnly: true
  });
  try {
    if (profile === 'demo' && !db.prepare("SELECT 1 FROM sqlite_master WHERE name='integration_stay_rates'").get()) {
      db.close();
      db = new DatabaseSync(defaultSnapshot(dbPath),{readOnly:true});
    }
    db.exec('PRAGMA query_only=ON; BEGIN');
    const places = db.prepare('SELECT dto_json FROM v1_places WHERE profile=? ORDER BY kind,id').all(profile).map(r => JSON.parse(r.dto_json));
    if (!places.length) throw new Error('Missing SQLite profile.');
    const hasCarrierLogos = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='carrier_logos'").get();
    const supplementalLogos = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='supplemental_carrier_logos'").get()
      ? new Map(db.prepare('SELECT carrier_id,asset_path FROM supplemental_carrier_logos').all().map(row=>[row.carrier_id,row.asset_path]))
      : new Map();
    const carrierQuery = hasCarrierLogos
      ? 'SELECT c.carrier_id AS code,c.name_en AS name,c.alliance,l.asset_path AS logoUrl FROM carriers c LEFT JOIN carrier_logos l ON l.carrier_id=c.carrier_id ORDER BY c.carrier_id'
      : 'SELECT carrier_id AS code,name_en AS name,alliance FROM carriers ORDER BY carrier_id';
    const airlines = db.prepare(carrierQuery).all().map(r => ({
      code: r.code,
      name: r.name,
      allianceCodes: r.alliance ? [r.alliance.replaceAll('_', '-')] : [],
      logoUrl: r.logoUrl ?? supplementalLogos.get(r.code) ?? null
    }));
    const select = db.prepare(`SELECT dto_json FROM v1_offers WHERE profile=? AND trip_type=? AND cabin=?
      AND adults=? AND children=? AND infants_in_seat=? AND infants_on_lap=? AND first_date BETWEEN ? AND ? AND last_date<=?`);
    const selectFrom = db.prepare(`SELECT dto_json FROM v1_offers WHERE profile=? AND trip_type=? AND cabin=?
      AND adults=? AND children=? AND infants_in_seat=? AND infants_on_lap=? AND first_origin=?
      AND first_date BETWEEN ? AND ? AND last_date<=?`);
    const selectRoute = db.prepare(`SELECT dto_json FROM v1_offers WHERE profile=? AND trip_type=? AND cabin=?
      AND adults=? AND children=? AND infants_in_seat=? AND infants_on_lap=? AND first_origin=? AND first_destination=?
      AND first_date BETWEEN ? AND ? AND last_date<=?`);
    function available(tripType, cabin, t, from, to, last) {
      return select.all(profile, tripType, cabin, t.adults, t.children, t.infantsInSeat, t.infantsOnLap, from, to, last).map(r => JSON.parse(r.dto_json));
    }
    return {
      db,
      profile,
      places,
      airlines,
      available,
      availableFrom(airports,tripType,cabin,t,from,to,last,destinations) {
        const args=[profile,tripType,cabin,t.adults,t.children,t.infantsInSeat,t.infantsOnLap];
        return airports.flatMap(id=>destinations
          ? destinations.flatMap(target=>selectRoute.all(...args,id,target,from,to,last))
          : selectFrom.all(...args,id,from,to,last)).map(r=>JSON.parse(r.dto_json));
      },
      offersFor(q) {
        const first = q.searchLegs[0].departDate;
        return available(q.tripType, q.cabin, q.travellers, first, first, q.searchLegs.at(-1).departDate);
      },
      findOffer(id) {
        const r = db.prepare('SELECT dto_json FROM v1_offers WHERE profile=? AND id=?').get(profile, id);
        return r && JSON.parse(r.dto_json);
      },
      close() {
        db.close();
      }
    };
  } catch (e) {
    if (db.isOpen) db.close();
    throw e;
  }
}
