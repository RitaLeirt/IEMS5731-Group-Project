import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { flightFixture } from './flight-fixture.mjs';
import {createServer} from 'node:http';
import {createApi} from './server.mjs';
const server=createServer(createApi({source:process.env.TEST_FLIGHT_SOURCE??'json',profile:'fixture'}));
import { searchFlights } from './flight-search.mjs';

const { seed, cases } = flightFixture;
const outbound = cases.find(({ id }) => id === 'S02').body;
const returnSearch = cases.find(({ id }) => id === 'S03').body;
let connection;

before(async () => {
  const listening = once(server, 'listening');
  if (process.env.IEMS5731_TEST_IPC === '1') {
    const name = 'iems5731-roundtrip-' + randomUUID();
    const socketPath = process.platform === 'win32' ? '\\\\.\\pipe\\' + name : join(tmpdir(), name + '.sock');
    server.listen(socketPath);
    await listening;
    connection = { socketPath };
  } else {
    server.listen(0, '127.0.0.1');
    await listening;
    connection = { hostname: '127.0.0.1', port: server.address().port };
  }
});

after(async () => {
  if (server.listening) {
    const closed = once(server, 'close');
    server.close();
    await closed;
  }
});

async function callEndpoint(method, path, body) {
  const outboundRequest = request({
    ...connection, path: '/api/v1' + path, method, agent: false,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
  });
  const received = once(outboundRequest, 'response');
  outboundRequest.setTimeout(5000, () => outboundRequest.destroy(new Error('Round-trip request timed out.')));
  outboundRequest.end(JSON.stringify(body));
  const [response] = await received;
  response.setEncoding('utf8');
  let json = '';
  for await (const chunk of response) {
    json += chunk;
  }
  return { status: response.statusCode, data: JSON.parse(json) };
}

function postSearch(body) {
  return callEndpoint('POST', '/flights/search', body);
}

for (const { id, method, path, body, expected } of cases) {
  test(id, async () => {
    const { status, data } = await callEndpoint(method, path, body);
    assert.equal(status, expected.status);
    if (status !== 200) {
      assert.equal(data.error.code, expected.code);
      assert.equal(data.error.field, expected.field);
      assert.equal(typeof data.error.message, 'string');
      return;
    }
    if (expected.firstPlaceId) {
      assert.equal(data.items[0].id, expected.firstPlaceId);
      assert.deepEqual(data.items[0], seed.places.find(place => place.id === expected.firstPlaceId));
      return;
    }
    if (expected.offerId) {
      const offer = seed.flightOffers.find(candidate => candidate.id === expected.offerId);
      assert.deepEqual(data.legs.map(leg => leg.id), expected.legIds);
      assert.deepEqual(data, { ...offer, totalPrice: expected.totalPrice, fareOptions: expected.fareOptions });
      return;
    }
    assert.deepEqual(data, {
      results: {
        items: expected.ids.map(offerId => seed.flightOffers.find(offer => offer.id === offerId)),
        total: expected.total, page: expected.page, pageSize: expected.pageSize,
      },
      minPrice: expected.minPrice,
    });
  });
}

test('offer detail defaults to USD when the currency is omitted', async () => {
  const result = await callEndpoint('GET', '/flights/offers/offer-direct-b');
  const offer = seed.flightOffers.find(candidate => candidate.id === 'offer-direct-b');
  assert.deepEqual(result, { status: 200, data: offer });
});

test('offer detail validates currency before looking up the ID', async () => {
  const result = await callEndpoint('GET', '/flights/offers/offer-missing?currency=EUR');
  assert.equal(result.status, 400);
  assert.equal(result.data.error.code, 'INVALID_QUERY');
  assert.equal(result.data.error.field, 'currency');
});

test('valid unseeded traveller groups do not inherit the single-adult quote', async () => {
  for (const changes of [{ adults: 2 }, { children: 1 }, { infantsInSeat: 1 }, { infantsOnLap: 1 }]) {
    const result = await postSearch({ ...outbound, travellers: { ...outbound.travellers, ...changes } });
    assert.deepEqual(result, { status: 200, data: { results: { items: [], total: 0, page: 1, pageSize: 20 }, minPrice: null } });
  }
});

test('an explicitly seeded two-adult quote keeps its full party total', () => {
  const travellers = { ...outbound.travellers, adults: 2 };
  const totalPrice = { amountMinor: 51000, currency: 'USD' };
  const groupSeed = {
    ...seed,
    availability: { ...seed.availability, travellers },
    flightOffers: [{ ...seed.flightOffers[0], totalPrice }],
  };
  const result = searchFlights({ ...outbound, travellers }, groupSeed);
  assert.deepEqual(result.results.items[0].totalPrice, totalPrice);
  assert.deepEqual(result.minPrice, totalPrice);
});

test('a previous outbound selection cannot be reused with an unmatched traveller group', async () => {
  const result = await postSearch({ ...returnSearch, travellers: { ...returnSearch.travellers, adults: 2 } });
  assert.equal(result.status, 409);
  assert.equal(result.data.error.code, 'SELECTION_STALE');
  assert.equal(result.data.error.field, 'selectedOutboundId');
});

test('invalid traveller counts are rejected before availability is checked', async () => {
  for (const [changes, field] of [
    [{ adults: 0 }, 'travellers.adults'],
    [{ children: -1 }, 'travellers.children'],
    [{ infantsInSeat: 0.5 }, 'travellers.infantsInSeat'],
    [{ infantsOnLap: 2 }, 'travellers.infantsOnLap'],
    [{ adults: 9, children: 1 }, 'travellers'],
  ]) {
    const result = await postSearch({ ...outbound, travellers: { ...outbound.travellers, ...changes } });
    assert.equal(result.status, 400);
    assert.equal(result.data.error.code, 'INVALID_QUERY');
    assert.equal(result.data.error.field, field);
  }
});

test('price limits use the converted round-trip total before pagination', async () => {
  const result = await postSearch({
    ...returnSearch, currency: 'CNY', pageSize: 1,
    filters: { maxStops: 0, minPrice: { amountMinor: 250000, currency: 'CNY' } },
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.data.results.items.map(offer => offer.id), ['offer-direct-b']);
  assert.deepEqual(result.data.minPrice, { amountMinor: 259200, currency: 'CNY' });
});

test('same-day dates are accepted and only compatible seeded flights are returned', async () => {
  const legs = [outbound.legs[0], { ...outbound.legs[1], departDate: outbound.legs[0].departDate }];
  const result = await postSearch({ ...outbound, legs });
  assert.deepEqual(result, { status: 200, data: { results: { items: [], total: 0, page: 1, pageSize: 20 }, minPrice: null } });
});

test('flight facets are opt-in and independent of optional filters', async () => {
  const baseline = await postSearch({...outbound, includeFacets: true, pageSize: 1});
  assert.equal(baseline.status, 200);
  assert.ok(baseline.data.facets.airlines.length > 0);
  const filtered = await postSearch({...outbound, includeFacets: true, filters: {minCheckedBags:99}, pageSize: 2});
  assert.equal(filtered.status, 200);
  assert.equal(filtered.data.results.total, 0);
  assert.deepEqual(filtered.data.facets, baseline.data.facets);
  const legacy = await postSearch(outbound);
  assert.equal(Object.hasOwn(legacy.data, 'facets'), false);
});

test('a reversed layover range and non-boolean facet flag are rejected', async () => {
  const range = await postSearch({...outbound, filters:{minLayoverMinutes:90,maxLayoverMinutes:30}});
  assert.equal(range.status, 400);
  const flag = await postSearch({...outbound, includeFacets:'true'});
  assert.equal(flag.status, 400);
});

test('flight order applies to the full result set before pagination', () => {
  const original = seed.flightOffers[0];
  const variants = [
    ['early', '07:00', '11:00', 240, 34000, null],
    ['short', '09:00', '10:00', 60, 36000, 80],
    ['low', '08:00', '10:30', 150, 30000, 100],
  ].map(([id, depart, arrive, durationMinutes, amountMinor, emissionsKg]) => {
    const outboundLeg = {
      ...original.legs[0], id:'leg-' + id, durationMinutes,
      segments:[{...original.legs[0].segments[0],
        departAt:'2027-01-07T' + depart + ':00+08:00',
        arriveAt:'2027-01-07T' + arrive + ':00+08:00'}],
    };
    return {...original,id,emissionsKg,totalPrice:{...original.totalPrice,amountMinor},
      legs:[outboundLeg,original.legs[1]]};
  });
  for (const [sort, first, second] of [
    ['cheapest','low','early'], ['departure_time','early','low'], ['arrival_time','short','low'],
    ['duration','short','low'], ['emissions','short','low'],
  ]) {
    const query={...outbound,sort,pageSize:1};
    const sortSeed={...seed,flightOffers:variants};
    const result=searchFlights(query,sortSeed);
    assert.equal(result.results.items[0].id,first,sort);
    assert.equal(searchFlights({...query,page:2},sortSeed).results.items[0].id,second,sort);
    assert.equal(result.results.total,3);
    assert.equal(result.minPrice.amountMinor,30000);
  }
  const missingLast=searchFlights({...outbound,sort:'emissions'}, {...seed,flightOffers:variants});
  assert.equal(missingLast.results.items.at(-1).id,'early');
});
