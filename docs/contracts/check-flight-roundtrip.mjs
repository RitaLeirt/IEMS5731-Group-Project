import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const fixture = JSON.parse(await readFile(new URL('./flight-roundtrip.fixture.json', import.meta.url), 'utf8'));
const {seed, cases} = fixture;
const [first, second] = seed.flightOffers;
const byId = Object.fromEntries(cases.map(c => [c.id, c]));
assert.equal(Object.keys(byId).length, 12);
assert.notEqual(first.id, second.id);
assert.deepEqual(first.legs[0], second.legs[0]);
assert.notEqual(first.legs[1].id, second.legs[1].id);
for (const offer of seed.flightOffers) {
  for (const {segments} of offer.legs) for (const segment of segments) {
    assert(seed.places.some(p => p.id === segment.origin.id && p.kind === 'airport'));
    assert(seed.places.some(p => p.id === segment.destination.id && p.kind === 'airport'));
    assert(Date.parse(segment.departAt) < Date.parse(segment.arriveAt));
  }
  assert(Date.parse(offer.legs[0].segments.at(-1).arriveAt) < Date.parse(offer.legs[1].segments[0].departAt));
}
assert.deepEqual(byId.S02.expected.minPrice, first.totalPrice);
assert.deepEqual(byId.S03.expected.ids, [first.id, second.id]);
assert.equal(byId.S03.body.selectedOutboundId, first.legs[0].id);
assert.deepEqual(byId.S04.expected.totalPrice, second.totalPrice);
assert.equal(byId.S04.expected.totalPrice.amountMinor, 36000);
assert.equal(byId.S05.expected.totalPrice.amountMinor, Math.round(second.totalPrice.amountMinor * 7.2));
assert.deepEqual(byId.S10.expected.minPrice, byId.S03.expected.minPrice);
assert.equal(byId.S10.expected.total, 2);

const base = process.argv[2]?.replace(/\/+$/, '');
if (!base) {
  console.log('Fixture verified: 12 case definitions; HTTP not run.');
} else {
  const url = new URL(base);
  assert(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && url.protocol === 'http:' && url.pathname === '/api/v1' && !url.search && !url.hash && !url.username && !url.password, 'Use a local HTTP base ending in /api/v1');
  let failed = 0;
  for (const {id, path, method, body, expected: e} of cases) {
    try {
      const res = await fetch(base + path, {
        method, redirect: 'error', signal: AbortSignal.timeout(10000),
        ...(body ? {headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {})
      });
      assert.equal(res.status, e.status);
      const data = await res.json();
      if (e.status !== 200) {
        assert.equal(data.error.code, e.code);
        assert.equal(data.error.field, e.field);
        assert.equal(typeof data.error.message, 'string');
      } else if (e.ids) {
        const {items, total, page, pageSize} = data.results;
        assert.deepEqual(items.map(x => x.id), e.ids);
        for (const item of items) assert.deepEqual(item, seed.flightOffers.find(x => x.id === item.id));
        assert.deepEqual({total, page, pageSize, minPrice:data.minPrice}, {
          total:e.total, page:e.page, pageSize:e.pageSize, minPrice:e.minPrice
        });
      } else if (e.offerId) {
        assert.equal(data.id, e.offerId);
        assert.deepEqual(data.legs.map(l => l.id), e.legIds);
        assert.deepEqual(data.totalPrice, e.totalPrice);
        assert.deepEqual(data.fareOptions, e.fareOptions);
        assert.deepEqual(data, {...seed.flightOffers.find(x => x.id === e.offerId), totalPrice:e.totalPrice});
      } else {
        assert.equal(data.items[0].id, e.firstPlaceId);
        assert.deepEqual(data.items[0], seed.places.find(x => x.id === e.firstPlaceId));
      }
      console.log('PASS', id);
    } catch (error) {
      failed++;
      console.error('FAIL', id, error.message);
    }
  }
  console.log(`${cases.length-failed}/${cases.length} HTTP cases passed.`);
  if (failed) process.exitCode = 1;
}
