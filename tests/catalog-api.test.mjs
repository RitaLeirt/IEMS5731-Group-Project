import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createApi } from '../backend/server.mjs';
import { defaultDatabase } from '../backend/prepare-db.mjs';
import { priceHistorySearchKey, historyCriteria } from '../backend/explore-detail-data.mjs';
import { validateQuery } from '../backend/flight-search.mjs';
import { flightFixture } from '../backend/flight-fixture.mjs';
import { isolatedDatabase } from './isolated-database.mjs';
async function client(t, profile = 'demo', dbPath) {
  const socketPath = process.platform === 'win32' ? '\\\\.\\pipe\\travel-' + randomUUID() : join(tmpdir(), randomUUID() + '.sock');
  const server = createServer(createApi({
    source: 'sqlite',
    profile,
    dbPath
  }));
  server.listen(socketPath);
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  return async (path, body) => {
    const req = request({
      socketPath,
      path: '/api/v1' + path,
      method: body === undefined ? 'GET' : 'POST',
      agent: false,
      headers: {
        'Content-Type': 'application/json'
      }
    });
    const received = once(req, 'response');
    req.end(JSON.stringify(body));
    const [res] = await received;
    let text = '';
    for await (const chunk of res) text += chunk;
    return {
      status: res.statusCode,
      data: JSON.parse(text)
    };
  };
}
const q = flightFixture.cases.find(c => c.id === 'S02').body;
const stay = {
  kind: 'hotel',
  cityId: 'hong-kong',
  checkIn: '2027-01-07',
  checkOut: '2027-01-14',
  adults: 1,
  children: 0,
  currency: 'USD'
};
test('SQLite dated prices share filtered minima, range and error semantics', async t => {
  const call = await client(t, 'fixture');
  const range = {
    search: q,
    departFrom: '2027-01-07',
    departTo: '2027-01-08',
    returnFrom: '2027-01-14',
    returnTo: '2027-01-14'
  };
  const reply = await call('/flights/date-prices', range);
  assert.equal(reply.status, 200);
  assert.deepEqual(reply.data.points.map(x => x.minPrice), [{
    currency: 'USD',
    amountMinor: 31600
  }, null]);
  const invalid = await call('/flights/date-prices', {
    ...range,
    departTo: '2027-04-01'
  });
  assert.equal(invalid.status, 400);
  const filtered = await call('/flights/date-prices', {
    ...range,
    search: {
      ...q,
      filters: {
        airlineCodes: ['NO_MATCH']
      }
    }
  });
  assert.ok(filtered.data.points.every(x => x.minPrice === null));
  assert.equal((await call('/flights/offers/flt-PVG-HKG-06')).status, 404);
});
test('Explore destination IDs, compatible offers, filters, bounds and distinct dataset profiles', async t => {
  const call = await client(t);
  const query = {
    origin: q.legs[0].origin,
    destination: q.legs[0].destination,
    travellers: {
      ...q.travellers,
      adults: 2
    },
    cabin: 'economy',
    currency: 'USD',
    dates: {
      mode: 'fixed',
      departDate: '2027-01-07',
      returnDate: '2027-01-14'
    },
    filters: {
      airlineCodes: ['MU'],
      maxStops: 0
    }
  };
  const list = await call('/explore/search', query);
  assert.equal(list.status, 200);
  assert.equal(list.data.total, 1);
  const card = list.data.items[0];
  assert.equal(card.destinationId, 'hong-kong');
  const flights = await call('/flights/search', {...q, travellers:query.travellers, filters:query.filters});
  assert.deepEqual(card.minPrice, flights.data.minPrice);
  const path = '/explore/destinations/' + card.destinationId + '/detail';
  const detail = await call(path, query);
  assert.deepEqual(detail.data.item, card);
  assert.equal(detail.data.flightOffers[0].id, card.bestOfferId);
  const missed = {
    ...query,
    filters: {
      ...query.filters,
      allianceCodes: ['not-a-demo-alliance']
    }
  };
  assert.equal((await call('/explore/search', missed)).data.total, 0);
  assert.equal((await call(path, missed)).status, 409);
  assert.equal((await call('/explore/search', {
    ...query,
    bounds: {
      south: 0,
      north: 5,
      west: 0,
      east: 10
    }
  })).data.total, 0);
  assert.equal((await call('/explore/search', {
    ...query,
    dates: {
      mode: 'flexible',
      startDate: '2027-01-07',
      endDate: '2027-01-14',
      durationNights: 7
    }
  })).data.items[0].bestOfferId, card.bestOfferId);
  const scoped = await call('/filters/flights?search=' + encodeURIComponent(JSON.stringify({
    ...q,
    travellers: query.travellers
  })));
  const carrierCodes = scoped.data.groups.find(g => g.key === 'airlineCodes').options.map(o => o.code);
  assert.ok(carrierCodes.includes('CX') && carrierCodes.includes('MU'));
  assert.equal((await call('/flights/offers/offer-direct-b')).status, 404);
});
test('Stay joins preserve ID, inventory, party totals, currency, pagination and unavailable rows', async t => {
  const call = await client(t);
  const sorted = {
    ...stay,
    filters: {
      sort: 'price_asc'
    }
  };
  const all = await call('/stays/search', sorted);
  assert.equal(all.status, 200);
  assert.ok(all.data.total >= 3);
  const first = all.data.items[0],
    path = '/stays/' + first.id + '/detail';
  const db=new DatabaseSync(defaultDatabase,{readOnly:true});t.after(()=>db.close());
  const stored=db.prepare('SELECT min(nightly_amount_minor) AS n FROM integration_stay_rates WHERE stay_id=? AND check_in=? AND check_out=? AND max_rooms>=? AND max_guests*?>=1');
  assert.equal(first.nightlyPrice.amountMinor,stored.get(first.id,stay.checkIn,stay.checkOut,1,1).n);
  assert.equal((await call('/stays/search', {
    ...sorted,
    pageSize: 1,
    page: 2
  })).data.items[0].id, all.data.items[1].id);
  assert.deepEqual((await call(path, sorted)).data.item, first);
  const cny = (await call(path, {
    ...stay,
    rooms: 2,
    currency: 'CNY'
  })).data;
  assert.equal(cny.item.totalPrice.amountMinor, Math.round(stored.get(first.id,stay.checkIn,stay.checkOut,2,2).n * 7 * 2 * Number(db.prepare("SELECT units_per_usd FROM v1_fx WHERE currency='CNY'").get().units_per_usd)));
  const noRates = {
    ...stay,
    checkOut: '2027-01-22'
  };
  const empty = (await call(path, noRates)).data;
  assert.equal(empty.item.id, first.id);
  assert.equal(empty.item.nightlyPrice, null);
  assert.deepEqual(empty.rates, []);
  const noParty = (await call(path, {
    ...stay,
    adults: 9
  })).data;
  assert.deepEqual(noParty.rates, []);
  assert.equal((await call('/stays/search', {
    ...noRates,
    filters: {
      minNightlyPrice: {
        currency: 'USD',
        amountMinor: 0
      }
    }
  })).data.total, 0);
  assert.equal((await call('/stays/search', {
    ...stay,
    filters: {
      minNightlyPrice: {
        currency: 'CNY',
        amountMinor: 0
      }
    }
  })).status, 400);
  assert.equal((await call('/stays/search', {
    ...stay,
    kind: 'rental',
    rooms: 1
  })).status, 400);
  assert.equal((await call('/stays/missing/detail', stay)).status, 404);
  assert.equal((await call('/stays/' + first.id + '/reviews')).data.total, db.prepare('SELECT count(*) AS n FROM stay_reviews WHERE stay_id=?').get(first.id).n);
});

test('A04 A07 A09 SQLite relational prices, passenger inventory and leg identity agree with HTTP',async t=>{
  const db=new DatabaseSync(defaultDatabase,{readOnly:true});t.after(()=>db.close());
  const sample=db.prepare(`SELECT o.id,o.amount_minor,x.leg_id AS outbound,y.leg_id AS inbound,
    a.flight_number AS depart,b.flight_number AS back FROM v1_offers o
    JOIN v1_offer_legs x ON x.profile=o.profile AND x.offer_id=o.id AND x.position=0
    JOIN v1_offer_legs y ON y.profile=o.profile AND y.offer_id=o.id AND y.position=1
    JOIN v1_legs l ON l.profile=x.profile AND l.id=x.leg_id AND l.stops=0
    JOIN v1_legs r ON r.profile=y.profile AND r.id=y.leg_id AND r.stops=0
    JOIN v1_segments a ON a.profile=x.profile AND a.leg_id=x.leg_id AND a.position=0
    JOIN v1_segments b ON b.profile=y.profile AND b.leg_id=y.leg_id AND b.position=0
    WHERE o.profile=? AND o.trip_type='round_trip' AND o.cabin='economy' AND o.adults=? AND o.children+o.infants_in_seat+o.infants_on_lap=0
      AND a.origin_id='PVG' AND a.destination_id='HKG' AND b.origin_id='HKG' AND b.destination_id='PVG'
      AND substr(a.depart_at,1,10)='2027-01-07' AND substr(b.depart_at,1,10)=?
      AND (a.marketing_airline_code=? OR b.marketing_airline_code=?) ORDER BY o.amount_minor,o.id`);
  const fixture=sample.all('fixture',1,'2027-01-14','AB','AB');
  assert.deepEqual(fixture.map(x=>[x.id,x.outbound,x.inbound,x.depart,x.back,x.amount_minor]),[
    ['offer-direct-a','leg-out-a','leg-back-a','AB101','AB102',31600],['offer-direct-b','leg-out-a','leg-back-c','AB101','AB103',36000]]);
  const fx=Number(db.prepare("SELECT units_per_usd FROM v1_fx WHERE currency='CNY'").get().units_per_usd);
  const fixtureApi=await client(t,'fixture');
  const complete=await fixtureApi('/flights/offers/offer-direct-b/validate',{...q,currency:'CNY'});
  assert.equal(complete.data.totalPrice.amountMinor,Math.round(fixture[1].amount_minor*fx));
  const call=await client(t);
  for(const date of ['2027-01-13','2027-01-14','2027-01-22']) {
    const rows=sample.all('demo',2,date,'MU','MU');
    const reply=await call('/flights/search',{...q,travellers:{...q.travellers,adults:2},filters:{airlineCodes:['MU'],maxStops:0},legs:q.legs.map((l,i)=>i?{...l,departDate:date}:l)});
    assert.equal(reply.data.minPrice?.amountMinor ?? null,rows[0]?.amount_minor ?? null);
    if(date.endsWith('22'))assert.equal(rows.length,0);
    else assert.ok(rows.length>0);
  }
  const item='stay-hong-kong-hotel-1';
  const inventory=db.prepare('SELECT min(nightly_amount_minor)*2*(julianday(?)-julianday(?)) AS total FROM integration_stay_rates WHERE stay_id=? AND check_in=? AND check_out=? AND max_rooms>=2 AND max_guests*2>=1').get(stay.checkOut,stay.checkIn,item,stay.checkIn,stay.checkOut);
  const detail=await call('/stays/'+item+'/detail',{...stay,rooms:2,currency:'CNY'});
  assert.equal(detail.data.item.totalPrice.amountMinor,Math.round(inventory.total*fx));
});

test('The release serves Vientiane questions, stored Hong Kong booking links and price history', async t => {
  const call = await client(t);
  const explore = await call('/explore/destinations/vientiane/detail', {
    origin: q.legs[0].origin, travellers: q.travellers, cabin: 'economy',
    dates: { mode: 'fixed', departDate: '2026-12-11', returnDate: '2026-12-18' },
  });
  assert.equal(explore.status, 200);
  assert.equal(explore.data.item.minPrice.amountMinor, 22700);
  assert.ok(explore.data.stays.length >= 6);
  assert.ok(explore.data.faqs.length >= 3);
  assert.ok(explore.data.faqs.every(faq => faq.question && faq.answer));

  const lodging = await call('/stays/stay-hong-kong-hotel-1/detail', stay);
  assert.equal(lodging.status, 200);
  assert.ok(lodging.data.rates.length > 0);
  assert.ok(lodging.data.rates.some(rate => rate.bookingUrl?.startsWith('https://')));

  const history = await call('/flights/price-history', {
    search: q, observedFrom: '2026-11-28', observedTo: '2026-12-05',
  });
  assert.equal(history.status,200);
  assert.ok(history.data.points.length>0);
});

test('Explore supplement returns only the stored matching snapshots, questions and usable rate links', async t => {
  const dbPath = isolatedDatabase(t);
  const db = new DatabaseSync(dbPath);
  const flight = { ...q, filters: { maxStops: 0, airlineCodes: ['MU', 'CX'] } };
  const historyQuery = { search: flight, observedFrom: '2026-12-01', observedTo: '2026-12-05' };
  const propertyId = 'stay-hong-kong-hotel-1';
  const validLink = 'https://example.test/demo-property';
  try {
    db.exec('PRAGMA foreign_keys=ON');
    db.exec(readFileSync(new URL('../data/integration/explore-detail-supplement.sql', import.meta.url), 'utf8'));
    const places = db.prepare('SELECT dto_json FROM v1_places WHERE profile=?').all('demo').map(r => JSON.parse(r.dto_json));
    const query=validateQuery(flight,places);
    const key=priceHistorySearchKey(query);
    db.prepare('INSERT OR IGNORE INTO flight_price_history_queries(search_key,criteria_json) VALUES (?,?)').run(key,historyCriteria(query));
    db.prepare('DELETE FROM flight_price_history WHERE search_key=?').run(key);
    const observation = db.prepare('INSERT INTO flight_price_history VALUES (?,?,?,?)');
    observation.run(key, '2026-12-05', 28900, 'USD');
    observation.run(key, '2026-12-01', 32000, 'USD');
    observation.run(key, '2026-11-30', 31500, 'USD');
    const faq = db.prepare('INSERT INTO destination_faqs VALUES (?,?,?,?,?,?)');
    faq.run('later', 'hong-kong', 2, 'getting_around', 'Second sample question?', 'Second sample answer.');
    faq.run('first', 'hong-kong', 1, 'getting_around', 'First sample question?', 'First sample answer.');
    const rate = db.prepare(`INSERT INTO stay_provider_rates
      (id,stay_id,check_in,check_out,max_rooms,max_guests,nightly_amount_minor,currency,provider_label)
      VALUES (?,?,?,?,1,2,?,'USD',?)`);
    const booking = db.prepare('INSERT INTO stay_rate_booking_links(rate_id,booking_url,stay_id,provider_label,check_in,check_out,is_simulated) VALUES (?,?,?,?,?,?,1)');
    db.prepare('DELETE FROM stay_provider_rates WHERE stay_id=? AND check_in=? AND check_out=?')
      .run(propertyId, stay.checkIn, stay.checkOut);
    for (const [id, minor, url] of [
      ['test-valid-link', 5100, validLink],
      ['test-other-link', 5200, 'javascript:alert(1)'],
      ['test-credential-link', 5300, 'https://user@example.test/demo-property'],
      ['test-no-link', 5400, null],
    ]) {
      rate.run(id, propertyId, stay.checkIn, stay.checkOut, minor, id);
      if(id==='test-other-link')assert.throws(()=>booking.run(id,url,propertyId,id,stay.checkIn,stay.checkOut),/CHECK/);
      else if(url) booking.run(id,url,propertyId,id,stay.checkIn,stay.checkOut);
    }
  } finally {
    db.close();
  }

  const call = await client(t, 'demo', dbPath);
  const response = await call('/flights/price-history', {
    ...historyQuery,
    search: { ...flight, currency: 'CNY', sort: 'cheapest', page: 2,
      filters: { airlineCodes: ['CX', 'MU', 'CX'], maxStops: 0 } },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.data.points, [
    { observedOn: '2026-12-01', minPrice: { currency: 'CNY', amountMinor: 230400 }, isSimulated: true },
    { observedOn: '2026-12-05', minPrice: { currency: 'CNY', amountMinor: 208080 }, isSimulated: true },
  ]);
  const filtered = await call('/flights/price-history', {
    ...historyQuery, search: { ...flight, filters: { ...flight.filters, airlineCodes: ['CX'] } },
  });
  assert.deepEqual(filtered, { status: 200, data: { points: [] } });
  const changedTravelDate = await call('/flights/price-history', {
    ...historyQuery, search: { ...flight, legs: [flight.legs[0], { ...flight.legs[1], departDate: '2027-01-15' }] },
  });
  assert.deepEqual(changedTravelDate.data.points, []);
  for (const date of ['2026-11-30', '2027-03-01', '2026-12-32']) {
    const invalid = await call('/flights/price-history', { ...historyQuery, observedTo: date });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.data.error.field, 'observedTo');
  }

  const detail = await call('/explore/destinations/hong-kong/detail', {
    origin: q.legs[0].origin, destination: q.legs[0].destination,
    travellers: { ...q.travellers, adults: 2 }, cabin: 'economy', filters: { airlineCodes: ['MU'], maxStops: 0 },
    dates: { mode: 'fixed', departDate: stay.checkIn, returnDate: stay.checkOut },
  });
  assert.equal(detail.status, 200);
  assert.ok(['CX','MU'].every(code=>detail.data.carriers.some(row=>row.code===code && row.name && row.logoUrl)));
  const fixtureFaqs = detail.data.faqs.filter(row => ['first','later'].includes(row.id));
  assert.deepEqual(fixtureFaqs.map(row => row.id), ['first', 'later']);
  assert.match(detail.data.faqs.find(row => row.id === 'demo-faq:hong-kong:airport').source.url, /^https:\/\/www\.discoverhongkong\.com\//);
  assert.deepEqual(fixtureFaqs[0], {
    id: 'first', categoryCode: 'getting_around', question: 'First sample question?',
    answer: 'First sample answer.', isSimulated: true,
  });

  const path = '/stays/' + propertyId + '/detail';
  const lodging = await call(path, stay);
  assert.equal(lodging.status, 200);
  assert.deepEqual(lodging.data.rates.map(rate => [rate.id, rate.nightlyPrice.amountMinor, rate.bookingUrl ?? null]), [
    ['test-valid-link', 5100, validLink],
    ['test-other-link', 5200, null],
    ['test-credential-link', 5300, null],
    ['test-no-link', 5400, null],
  ]);
  assert.deepEqual((await call(path, { ...stay, checkOut: '2027-01-22' })).data.rates, []);
});

test('SQLite exchange rate updates reach both flight and stay prices',async t=>{
  const path=isolatedDatabase(t);
  const db=new DatabaseSync(path);
  const call=await client(t,'fixture',path);
  const stays=await client(t,'demo',path);
  try {
    const usd=await call('/flights/search',{...q,currency:'USD'});
    const room=await stays('/stays/search',{...stay,currency:'USD'});
    assert.equal(usd.status,200);
    assert.ok(room.data.items[0].totalPrice.amountMinor>0);
    for(const rate of [8.125,6.75]) {
      db.prepare("UPDATE v1_fx SET units_per_usd=? WHERE currency='CNY'").run(String(rate));
      const exchange=await call('/exchange-rates');
      assert.equal(exchange.status,200);
      assert.equal(Number(exchange.data.rates.CNY)/Number(exchange.data.rates.USD),rate);
      const ticket=await call('/flights/search',{...q,currency:'CNY'});
      assert.deepEqual(ticket.data.minPrice,{amountMinor:Math.round(usd.data.minPrice.amountMinor*rate),currency:'CNY'});
      const hotel=await stays('/stays/search',{...stay,currency:'CNY'});
      const item=hotel.data.items.find(row=>row.id===room.data.items[0].id);
      assert.equal(item.totalPrice.amountMinor,Math.round(room.data.items[0].totalPrice.amountMinor*rate));
    }
  } finally {db.close();}
});

test('Demo routes have distinct departures and selectable round trips on the presentation dates',async t=>{
  const call=await client(t);
  for(const destination of ['HKG','NRT','BKK']){
    const from={kind:'airport',id:'PVG'},to={kind:'airport',id:destination};
    const query={...q,legs:[{origin:from,destination:to,departDate:'2027-01-07'},{origin:to,destination:from,departDate:'2027-01-14'}]};
    const departure=await call('/flights/search',query);
    assert.equal(departure.status,200);
    const options=departure.data.results.items;
    assert.ok(new Set(options.map(o=>o.legs[0].segments[0].departAt)).size>=7);
    const selectedOutboundId=options.at(-1).legs[0].id;
    const reply=await call('/flights/search',{...query,stage:'return',selectedOutboundId});
    assert.equal(reply.status,200);
    const returns=reply.data.results.items;
    const services=returns.map(o=>o.legs[1].segments[0]);
    assert.ok(new Set(services.map(s=>s.departAt+' '+s.flightNumber)).size>=5);
    assert.ok(new Set(services.map(s=>s.departAt)).size>=3);
    const offer=returns.at(-1);
    const detail=await call('/flights/offers/'+encodeURIComponent(offer.id)+'/validate',query);
    assert.equal(detail.status,200);
    assert.deepEqual(detail.data.totalPrice,offer.totalPrice);
    assert.deepEqual(detail.data.legs.map(leg=>leg.id),offer.legs.map(leg=>leg.id));
    const booking=await call('/flights/offers/'+encodeURIComponent(offer.id)+'/booking-options');
    assert.ok(booking.data.sellers.length && booking.data.observations.length);
  }
});
