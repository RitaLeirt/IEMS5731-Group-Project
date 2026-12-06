import { DatabaseSync } from 'node:sqlite';
import { spawnSync } from 'node:child_process';
import { constants, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { defaultDatabase } from '../backend/prepare-db.mjs';
import { addStayInventory, illustration } from './simulated-demo-stays.mjs';
import { addLegacyFares, asianRoutes, prepareAsia } from './simulated-demo-asia.mjs';

import { seedDepartures } from './simulated-departures.mjs';
import { seedReturnFlightDemo, seedReturnFlightCoverage } from './simulated-return-flights.mjs';
import { seedFlightClimate } from './simulated-flight-climate.mjs';

const profile = 'demo';
const provenance = 'IEMS5731 simulated demo expansion; entire party in USD cents';
const money = amountMinor => ({ amountMinor, currency: 'USD' });
const dateAfter = (date, days) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
const airport = id => ({ kind: 'airport', id });

const routes = [
  { to: 'NRT', via: 'ICN', airline: 'NH', connector: 'KE', minutes: 185, offset: '+09:00', base: 16700 },
  { to: 'HKG', via: 'XMN', airline: 'CX', connector: 'MU', minutes: 175, offset: '+08:00', base: 13200 },
  { to: 'KIX', via: 'ICN', airline: 'MU', connector: 'KE', minutes: 150, offset: '+09:00', base: 13700 },
  { to: 'ICN', via: 'PEK', airline: 'KE', connector: 'CA', minutes: 120, offset: '+09:00', base: 11300 },
  { to: 'TPE', via: 'XMN', airline: 'CI', connector: 'MU', minutes: 115, offset: '+08:00', base: 10100 }
];
const hubOffsets = { ICN: '+09:00', XMN: '+08:00', PEK: '+08:00' };

function timestamp(date, hour, minute, offset) {
  return date + 'T' + String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0') + ':00' + offset;
}
function arriveAt(departAt, duration, offset) {
  const offsetMinutes = (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4))) * (offset[0] === '-' ? -1 : 1);
  return new Date(Date.parse(departAt) + (duration + offsetMinutes) * 60_000).toISOString().slice(0, 19) + offset;
}
function segment(id, from, to, departAt, minutes, offset, airline, number) {
  return {
    id, origin: airport(from), destination: airport(to), departAt,
    arriveAt: arriveAt(departAt, minutes, offset),
    marketingAirlineCode: airline, operatingAirlineCode: airline,
    flightNumber: 'SIM ' + airline + ' ' + number, aircraft: 'Airbus A320 family',
    cabin: 'economy', emissionsKg: null, legroomCm: 76, amenityCodes: ['usb_power']
  };
}
function makeLeg(route, date, service) {
  const { to, via, offset, minutes, airline, connector } = route;
  const id = ['sim-leg', to, date, service].join('-');
  const number = route.flightNumber ?? 810 + routes.indexOf(route) * 10;
  let segments;
  if (service === 'connect') {
    const first = segment(id + '-1', 'PVG', via, timestamp(date, 7, 40, '+08:00'), via === 'ICN' ? 115 : 145, hubOffsets[via], connector, number + 3);
    const connection = new Date(Date.parse(first.arriveAt.slice(0, 19) + 'Z') + 110 * 60_000).toISOString().slice(0, 19) + hubOffsets[via];
    const onward = { NRT: 145, HKG: 100, KIX: 110, ICN: 125, TPE: 100 };
    segments = [first, segment(id + '-2', via, to, connection, onward[to], offset, connector, number + 4)];
  } else if (service === 'out') {
    segments = [segment(id + '-1', 'PVG', to, timestamp(date, 9, 20, '+08:00'), minutes, offset, airline, number)];
  } else {
    const late = service === 'back-late';
    segments = [segment(id + '-1', to, 'PVG', timestamp(date, late ? 18 : 11, late ? 25 : 10, offset), minutes + 5, '+08:00', airline, number + (late ? 2 : 1))];
  }
  const durationMinutes = (Date.parse(segments.at(-1).arriveAt) - Date.parse(segments[0].departAt)) / 60_000;
  return { id, segments, durationMinutes, stops: segments.length - 1 };
}
function fares(id, price, seats, cabin = 'economy') {
  const cabinName = { economy: 'Economy', premium_economy: 'Premium Economy', business: 'Business', first: 'First' }[cabin];
  return [
    { tier: 'light', label: cabinName + ' Light', extra: 0, bags: 0, fee: 5500, note: 'Changes before departure incur a demo fee.' },
    { tier: 'standard', label: cabinName + ' Standard', extra: 2400, bags: 1, fee: 2500, note: 'Includes a standard seat selection in this simulation.' },
    { tier: 'flex', label: cabinName + ' Flex', extra: 5900, bags: 2, fee: 0, note: 'Refundable before departure in this simulation.' }
  ].map(({ tier, label, extra, bags, fee, note }) => ({
    id: id + '-' + tier, label, providerLabel: 'Simulated Air Desk',
    totalPrice: money(price + extra * seats), carryOnIncluded: 1, checkedBagsIncluded: bags,
    baggageNote: 'Allowance per seated traveller.', refundable: tier === 'flex',
    changeFee: money(fee * seats), termsNote: note
  }));
}

function addFlights(db) {
  const offers = db.prepare('INSERT INTO v1_offers VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const legs = db.prepare('INSERT INTO v1_legs VALUES (?,?,?,?)');
  const segments = db.prepare('INSERT INTO v1_segments VALUES (?,?,?,?,?,?,?,?,?,?)');
  const links = db.prepare('INSERT INTO v1_offer_legs VALUES (?,?,?,?)');
  const findPlace = db.prepare('SELECT 1 FROM v1_places WHERE profile=? AND kind=? AND id=?');
  const findCarrier = db.prepare('SELECT 1 FROM carriers WHERE carrier_id=?');
  const legIds = new Set();
  const businessKeys = new Set();
  function addOffer(id, tripType, itinerary, adults, children, price) {
    const first = itinerary[0].segments[0];
    const firstDate = first.departAt.slice(0, 10);
    const lastDate = itinerary.at(-1).segments[0].departAt.slice(0, 10);
    const key = JSON.stringify([tripType, adults, children, itinerary.map(leg => leg.id)]);
    assert.ok(!businessKeys.has(key), 'Repeated itinerary and party: ' + id);
    businessKeys.add(key);
    const dto = {
      id, legs: itinerary, totalPrice: money(price), bestScore: itinerary.some(l => l.stops) ? 82 : 98,
      carryOnIncluded: 1, checkedBagsIncluded: 0, emissionsKg: null,
      availableSeats: 5, fareOptions: fares(id, price, adults + children)
    };
    offers.run(profile, id, tripType, 'economy', adults, children, 0, 0, first.origin.id,
      itinerary[0].segments.at(-1).destination.id, firstDate, lastDate, price, 'USD', JSON.stringify(dto), provenance);
    itinerary.forEach((leg, position) => {
      if (!legIds.has(leg.id)) {
        legs.run(profile, leg.id, leg.durationMinutes, leg.stops);
        leg.segments.forEach((s, index) => {
          assert.ok(findPlace.get(profile, 'airport', s.origin.id) && findPlace.get(profile, 'airport', s.destination.id));
          assert.ok(findCarrier.get(s.marketingAirlineCode), 'Missing carrier ' + s.marketingAirlineCode);
          const previous = leg.segments[index - 1];
          assert.ok(!previous || previous.destination.id === s.origin.id && Date.parse(previous.arriveAt) < Date.parse(s.departAt));
          assert.ok(Date.parse(s.departAt) < Date.parse(s.arriveAt));
          segments.run(profile, s.id, leg.id, index, s.origin.id, s.destination.id, s.departAt, s.arriveAt, s.marketingAirlineCode, s.flightNumber);
        });
        legIds.add(leg.id);
      }
      if (position) assert.ok(Date.parse(itinerary[position - 1].segments.at(-1).arriveAt) < Date.parse(leg.segments[0].departAt));
      links.run(profile, id, position, leg.id);
    });
  }

  const parties = [[1, 0, 100], [2, 0, 200], [2, 1, 265], [1, 1, 165]];
  const datePairs = new Set();
  function addRoundTrip(route, depart, back, price, alternatives, prefix='sim-rt') {
    datePairs.add([route.to,depart,back].join('/'));
    const services = [['out', 'back-am', 0]];
    if (alternatives) {
      services.push(['out', 'back-late', 1800]);
      if (route.via) services.push(['connect', 'back-am', -900]);
    }
    for (const [outService, returnService, delta] of services) {
      const outbound = makeLeg(route, depart, outService);
      const inbound = makeLeg(route, back, returnService);
      for (const [adults, children, multiplier] of parties) {
        const id = [prefix, route.to, depart, back, outService, returnService, adults + 'a' + children + 'c'].join('-');
        addOffer(id, 'round_trip', [outbound, inbound], adults, children, Math.round((price + delta) * multiplier / 100));
      }
    }
  }

  const isMainRoute = route => ['NRT', 'HKG', 'ICN'].includes(route.to);
  const december = '2026-12-11';
  const january = '2027-01-07';
  for (const route of routes) {
    addRoundTrip(route, december, dateAfter(december, 7), route.base, true);
    if (!isMainRoute(route)) continue;
    for (const anchor of route.to === 'HKG' ? [december, january] : [december]) {
      const base = route.base + (anchor === january ? 2400 : 0);
      if (anchor === january) addRoundTrip(route, anchor, dateAfter(anchor, 7), base, true);
      // Leave day +2 paired with day +9 empty for the seven-night negative case.
      for (const [outDay, backDay, extra] of [[-2, 5, 4600], [-1, 6, 2800], [-1, 7, 2100], [0, 6, 900],
        [0, 8, 1200], [0, 9, 3500], [1, 7, 2500], [1, 8, 1500], [1, 9, 2300], [2, 8, 3900]]) {
        addRoundTrip(route, dateAfter(anchor, outDay), dateAfter(anchor, backDay), base + extra, false);
      }
    }
  }

  const hongKong = routes.find(route => route.to === 'HKG');
  const tokyo = routes.find(route => route.to === 'NRT');
  const multiLegs = [makeLeg(hongKong, '2027-01-14', 'back-am'), makeLeg(tokyo, '2027-01-16', 'out')];
  addOffer('sim-multi-HKG-PVG-NRT-2027-01', 'multi_city', multiLegs, 1, 0, 29800);

  const months = [december, '2027-01-08', '2027-02-12', '2027-03-12', '2027-04-09', '2027-05-07'];
  for (const route of [...routes, ...asianRoutes]) {
    for (const [month, anchor] of months.entries()) {
      const base = route.base + month * 600;
      const legacyAnchor = month === 0 && routes.includes(route);
      const hongKongJanuary = route.to === 'HKG' && month === 1;
      if (!legacyAnchor && !hongKongJanuary) addRoundTrip(route, anchor, dateAfter(anchor, 7), base, true);
      addRoundTrip(route, anchor, dateAfter(anchor, 14), base + 3300, true);
      // Reuse the surrounding dates already introduced by the richer matrices.
      if ((legacyAnchor && isMainRoute(route)) || hongKongJanuary) continue;
      addRoundTrip(route, anchor, dateAfter(anchor, 6), base + 1000, false);
      addRoundTrip(route, anchor, dateAfter(anchor, 8), base + 2100, false);
      addRoundTrip(route, dateAfter(anchor, 1), dateAfter(anchor, 8), base + 1400, true);
    }
  }

  // Densify the comparison windows for the five primary routes. Seed only
  // missing pairs, retaining the existing anchor prices and negative sample.
  for (const route of routes) for (const anchor of [december, route.to==='HKG'?january:months[1]]) {
    for (let offset=-4;offset<=10;offset++) {
      const depart=dateAfter(anchor,offset);
      for (let nights=4;nights<=10;nights++) {
        const back=dateAfter(depart,nights);
        if (datePairs.has([route.to,depart,back].join('/')) ||
            (depart==='2026-12-13' && back==='2026-12-20')) continue;
        const weekday=new Date(depart+'T00:00:00Z').getUTCDay();
        const price=route.base+6400+((offset+4)%5)*280+Math.abs(nights-7)*360+(weekday===0||weekday===5?1800:0);
        addRoundTrip(route,depart,back,price,false,'sim-grid');
      }
    }
  }
}

const baseline = 'c0041fcf3651f098bd9cf44f9bfd876e168b3a7f:data/explore/v3/data/explore.sqlite';
const destination = resolve(process.argv[2] ?? defaultDatabase);
if (existsSync(destination)) throw new Error('Output already exists. Choose a fresh destination: ' + destination);
mkdirSync(dirname(destination), { recursive: true });
const staging = mkdtempSync(join(dirname(destination), '.generate-demo-'));
const path = join(staging, 'rebuilt.sqlite');
const archivedInput = join(staging, 'v3-source.sqlite');
try {
  const suppliedSource = process.argv[3];
  if (!suppliedSource) {
    const result = spawnSync('git', ['show', baseline], {
      cwd: fileURLToPath(new URL('../', import.meta.url)),
      maxBuffer: 32 * 1024 * 1024,
    });
    if (result.status !== 0) throw new Error('V3 baseline is unavailable. Pass the original V3 SQLite path after the output path.', { cause: result.error });
    writeFileSync(archivedInput, result.stdout, { flag: 'wx' });
  }
  const original = new DatabaseSync(suppliedSource ? resolve(suppliedSource) : archivedInput, { readOnly: true });
  try {
    original.prepare('VACUUM INTO ?').run(path);
  } finally {
    original.close();
  }
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
    prepareAsia(db, illustration);
    db.exec(readFileSync(new URL('../data/integration/stay-inventory.sql', import.meta.url), 'utf8'));
    db.exec(readFileSync(new URL('../data/integration/carrier-logos.sql', import.meta.url), 'utf8'));
    db.prepare('INSERT INTO dataset_metadata VALUES (?,?)')
      .run('integration_demo_extension', 'IEMS5731 simulated flights, fares, stay inventory, reviews and original illustrative artwork; Asia-only demo profile');
    addFlights(db);
    seedReturnFlightDemo(db);
    seedDepartures(db);
    addLegacyFares(db, fares);
    seedReturnFlightCoverage(db);
    seedFlightClimate(db);
    addStayInventory(db);
    db.exec(readFileSync(new URL('../data/integration/flight-booking-demo.sql', import.meta.url), 'utf8'));
    db.exec(readFileSync(new URL('../data/integration/refine-demo-hotel-names.sql', import.meta.url), 'utf8'));
    db.exec(readFileSync(new URL('../data/integration/explore-stay-photos.sql', import.meta.url), 'utf8'));
    db.exec(readFileSync(new URL('../data/integration/explore-detail-supplement.sql', import.meta.url), 'utf8'));
    db.exec(readFileSync(new URL('../data/integration/explore-destination-faqs.sql', import.meta.url), 'utf8'));
    db.exec('CREATE INDEX IF NOT EXISTS v1_offer_origin_dates ON v1_offers(profile,trip_type,cabin,adults,children,infants_in_seat,infants_on_lap,first_origin,first_date,last_date)');
    db.exec('CREATE INDEX IF NOT EXISTS v1_offer_route_dates ON v1_offers(profile,trip_type,cabin,adults,children,infants_in_seat,infants_on_lap,first_origin,first_destination,first_date,last_date)');
    assert.deepEqual(db.prepare('PRAGMA integrity_check').all().map(r => r.integrity_check), ['ok']);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    db.exec('COMMIT');
  } finally {
    db.close();
  }
  copyFileSync(path, destination, constants.COPYFILE_EXCL);
  console.log('Generated simulated SQLite demo: ' + destination);
} finally {
  rmSync(path, { force: true });
  rmSync(archivedInput, { force: true });
  rmdirSync(staging);
}
