import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createApi } from '../backend/server.mjs';
import { flightFixture } from '../backend/flight-fixture.mjs';
async function client(t, profile = 'demo') {
  const socketPath = process.platform === 'win32' ? '\\\\.\\pipe\\travel-' + randomUUID() : join(tmpdir(), randomUUID() + '.sock');
  const server = createServer(createApi({
    source: 'sqlite',
    profile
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
  assert.equal(card.minPrice.amountMinor, 35642);
  const path = '/explore/destinations/' + card.destinationId + '/detail';
  const detail = await call(path, query);
  assert.deepEqual(detail.data.item, card);
  assert.equal(detail.data.flightOffers[0].id, card.bestOfferId);
  const missed = {
    ...query,
    filters: {
      ...query.filters,
      allianceCodes: ['oneworld']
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
  assert.deepEqual(scoped.data.groups.find(g => g.key === 'airlineCodes').options.map(o => o.code), ['MU']);
  assert.equal((await call('/flights/offers/offer-direct-b')).status, 404);
});
test('V3 stay joins preserve ID, inventory, party totals, currency, pagination and unavailable rows', async t => {
  const call = await client(t);
  const sorted = {
    ...stay,
    filters: {
      sort: 'price_asc'
    }
  };
  const all = await call('/stays/search', sorted);
  assert.equal(all.status, 200);
  assert.equal(all.data.total, 3);
  const first = all.data.items[0],
    path = '/stays/' + first.id + '/detail';
  assert.equal(first.nightlyPrice.amountMinor, 6987);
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
  assert.equal(cny.item.totalPrice.amountMinor, Math.round(6987 * 7 * 2 * 7.2));
  const noRates = {
    ...stay,
    checkOut: '2027-01-15'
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
  assert.equal((await call('/stays/' + first.id + '/reviews')).data.total, 0);
});

test('A04 A07 A09 SQLite relational prices, passenger inventory and leg identity agree with HTTP',async t=>{
  const {DatabaseSync}=await import('node:sqlite');
  const {archive}=await import('../backend/prepare-db.mjs');
  const db=new DatabaseSync(archive,{readOnly:true});t.after(()=>db.close());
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
      AND a.marketing_airline_code=? AND b.marketing_airline_code=? ORDER BY o.amount_minor,o.id`);
  const fixture=sample.all('fixture',1,'2027-01-14','AB','AB');
  assert.deepEqual(fixture.map(x=>[x.id,x.outbound,x.inbound,x.depart,x.back,x.amount_minor]),[
    ['offer-direct-a','leg-out-a','leg-back-a','AB101','AB102',31600],['offer-direct-b','leg-out-a','leg-back-c','AB101','AB103',36000]]);
  const fx=Number(db.prepare("SELECT units_per_usd FROM v1_fx WHERE currency='CNY'").get().units_per_usd);
  const fixtureApi=await client(t,'fixture');
  const complete=await fixtureApi('/flights/offers/offer-direct-b/validate',{...q,currency:'CNY'});
  assert.equal(complete.data.totalPrice.amountMinor,Math.round(fixture[1].amount_minor*fx));
  const call=await client(t);
  for(const date of ['2027-01-13','2027-01-14']) {
    const rows=sample.all('demo',2,date,'MU','MU');
    const reply=await call('/flights/search',{...q,travellers:{...q.travellers,adults:2},filters:{airlineCodes:['MU'],maxStops:0},legs:q.legs.map((l,i)=>i?{...l,departDate:date}:l)});
    assert.equal(reply.data.minPrice?.amountMinor ?? null,rows[0]?.amount_minor ?? null);
    assert.equal(rows[0]?.amount_minor ?? null,date.endsWith('13') ? null : 35642);
  }
  const item='stay-hong-kong-hotel-1';
  const inventory=db.prepare('SELECT nightly_amount_minor*2*(julianday(check_out)-julianday(check_in)) AS total FROM v1_stay_rates WHERE stay_id=? AND check_in=? AND check_out=? AND max_rooms>=2 AND max_guests*2>=1').get(item,stay.checkIn,stay.checkOut);
  const detail=await call('/stays/'+item+'/detail',{...stay,rooms:2,currency:'CNY'});
  assert.equal(detail.data.item.totalPrice.amountMinor,Math.round(inventory.total*fx));
});
