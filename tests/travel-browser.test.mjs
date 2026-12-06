import test from 'node:test';
import assert from 'node:assert/strict';
import { start, newContext, newPage } from './web.mjs';
import { launchBrowser, collect } from './browser-support.mjs';
const ready = async loc => loc.waitFor({
  state: 'visible',
  timeout: 15000
});
async function setup(t) {
  const web = await start({
    port: 0,
    source: 'sqlite',
    profile: 'demo'
  });
  t.after(() => web.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const ctx = await newContext(browser, {
    viewport: {
      width: 1440,
      height: 900
    }
  });
  // The regression only needs the local service; external images and map tiles are optional.
  await ctx.route(/^https?:\/\//, r => r.request().url().startsWith(web.url + '/') ? r.fallback() : r.abort());
  const page = await ctx.newPage(),
    log = collect(page);
  page.setDefaultTimeout(12000);
  return {
    web,
    browser,
    ctx,
    page,
    log,
    btn: n => page.getByRole('button', {
      name: n,
      exact: true
    })
  };
}
test('Filtered list, date grid and graph use the same server minimum; applying an empty date clears prices', async t => {
  const {
    web,
    page,
    btn,
    log
  } = await setup(t);
  await page.goto(web.url + '/flights');
  await btn('Search').click();
  await btn('Nonstop only').click();
  const waitList = page.waitForResponse(r => r.url().endsWith('/flights/search') && r.request().postDataJSON()?.filters.airlineCodes?.includes('MU'));
  await page.getByRole('combobox', {
    name: 'Airline'
  }).selectOption('MU');
  const listReply = await waitList;
  await ready(page.getByRole('button', {
    name: 'Flight details'
  }).first());
  const label = await page.getByTestId('minimum').innerText(),
    price = label.replace('Lowest ', '');
  const pending = page.waitForResponse(r => r.url().endsWith('/flights/date-prices'));
  await btn('Date grid').click();
  const response = await pending,
    points = (await response.json()).points;
  const cell = page.getByRole('button', {
    name: '2027-01-07 to 2027-01-14, ' + price,
    exact: true
  });
  await ready(cell);
  const expected = points.find(p => p.departDate === '2027-01-07' && p.returnDate === '2027-01-14');
  assert.deepEqual(expected.minPrice, (await listReply.json()).minPrice);
  assert.deepEqual(response.request().postDataJSON().search.filters, {
    maxStops: 0,
    airlineCodes: ['MU']
  });
  await page.getByRole('tab', {
    name: 'Price graph'
  }).click();
  await ready(page.getByRole('meter').first());
  assert.ok((await page.getByRole('meter').count()) > 0);
  await page.getByRole('tab', {
    name: 'Date grid'
  }).click();
  await btn('2027-01-08 to 2027-01-14, Unavailable').click();
  await btn('OK').click();
  await ready(page.getByText('No flights match this search.'));
  assert.equal(await page.getByRole('button', {
    name: 'Flight details'
  }).count(), 0);
  assert.ok(log.some(r => r.path === '/flights/search' && r.body.legs[0].departDate === '2027-01-08' && r.body.filters.airlineCodes?.[0] === 'MU'));
});
test('Explore list and map share price; new flight and lodging tabs preserve the search', async t => {
  const {
    web,
    ctx,
    page,
    btn,
    log
  } = await setup(t);
  await page.goto(web.url + '/flights');
  await btn('Travellers').click();
  await btn('Add Adults').click();
  await btn('Done').click();
  await btn('Search').click();
  await btn('US$').click();
  await btn('Chinese Yuan CNY').click();
  await page.getByRole('link', {
    name: 'Explore',
    exact: true
  }).first().click();
  await btn('Stops').click();
  await page.getByRole('radio', {
    name: 'Nonstop only'
  }).check();
  await btn('Close filters').click();
  await btn('Airlines').click();
  await page.getByRole('checkbox', {
    name: 'China Eastern',
    exact: false
  }).check();
  await btn('Close filters').click();
  const card = page.getByRole('region', {
    name: 'Destination results'
  }).getByRole('button', {
    name: /Hong Kong/i
  });
  await ready(card);
  assert.match(await card.innerText(), /CN¥2,566.22/);
  const pin = page.getByRole('button', {
    name: 'Hong Kong · CN¥2,566.22',
    exact: true
  });
  await ready(pin);
  await pin.click();
  const newtab = async link => {
    const pending = ctx.waitForEvent('page');
    await link.click();
    const child = await pending;
    await child.waitForLoadState('domcontentloaded');
    return child;
  };
  const flights = await newtab(page.getByRole('link', {
    name: 'View flights'
  }));
  await ready(flights.getByTestId('minimum'));
  assert.equal(await flights.getByTestId('minimum').innerText(), 'Lowest CN¥2,566.22');
  const p = new URL(flights.url()).searchParams;
  for (const [k, v] of Object.entries({
    origin: 'PVG',
    destination: 'hong-kong',
    depart: '2027-01-07',
    returnDate: '2027-01-14',
    adults: '2',
    currency: 'CNY',
    maxStops: '0',
    airlineCodes: 'MU'
  })) assert.equal(p.get(k), v, k);
  const childLog = collect(flights);
  await flights.reload();
  await ready(flights.getByRole('button', {
    name: 'Flight details'
  }).first());
  assert.ok(childLog.some(r => r.path === '/flights/search' && r.body.travellers.adults === 2 && r.body.filters.maxStops === 0 && r.body.filters.airlineCodes[0] === 'MU'));
  await flights.getByRole('button', {
    name: 'Clear filters',
    exact: true
  }).click();
  await flights.reload();
  await ready(flights.getByRole('button', {
    name: 'Flight details'
  }).first());
  assert.equal(new URL(flights.url()).searchParams.has('airlineCodes'), false);
  for (const [link, kind] of [['View 3 hotels', 'hotel'], ['View 3 vacation rentals', 'rental']]) {
    await page.getByRole('radio', {name:kind === 'hotel' ? 'Hotels' : 'Vacation rentals',exact:true}).check();
    const stays = await newtab(page.getByRole('link', {
      name: link
    }));
    await ready(stays.getByRole('article').first());
    const seen = collect(stays);
    await stays.reload();
    await ready(stays.getByRole('article').first());
    const request = seen.find(r => r.path === '/stays/search');
    assert.ok(request);
    const body = request.body;
    assert.deepEqual([body.kind, body.cityId, body.adults, body.checkIn, body.checkOut, body.currency], [kind, 'hong-kong', 2, '2027-01-07', '2027-01-14', 'CNY']);
    if (kind === 'rental') {
      await stays.getByRole('article').first().getByRole('heading').getByRole('link').click();
      const nearby = stays.locator('.stay-location-map');
      const zoom = nearby.getByRole('button', {name: 'Zoom in', exact: true});
      await zoom.click();
      await nearby.getByRole('button', {name: 'Recenter', exact: true}).click();
    }
  }
  assert.ok(log.some(r => r.path === '/explore/destinations/hong-kong/detail' && r.status === 200));
});
for (const kind of ['hotel', 'rental']) test(kind + ' list and detail use one ID and price; history and no inventory', async t => {
  const {
    web,
    page,
    btn,
    log
  } = await setup(t);
  const base = kind === 'hotel' ? '/hotels' : '/vacation-rentals';
  await page.goto(web.url + base);
  await btn(kind === 'hotel' ? 'Pool' : 'Kitchen').click();
  if (kind === 'rental') await btn('Houses').click();
  const card = page.getByRole('article').first();
  await ready(card);
  const price = await card.getByTestId('stay-total').innerText(),
    name = await card.getByRole('heading').innerText();
  assert.notEqual(price, 'Unavailable');
  const link = card.getByRole('link', {
    name: kind === 'hotel' ? 'View prices' : 'View details'
  });
  const pending = page.waitForResponse(r => /\/stays\/[^/]+\/detail$/.test(r.url()));
  await link.click();
  const response = await pending;
  const data = await response.json();
  assert.equal(data.item.name, name);
  assert.ok(new URL(page.url()).pathname.endsWith('/' + data.item.id));
  const list = log.filter(r => r.path === '/stays/search').at(-1);
  assert.deepEqual(response.request().postDataJSON(), list.body);
  const selected = kind === 'hotel' ? 'Prices' : 'Overview';
  await ready(page.getByRole('tab', {
    name: selected,
    selected: true
  }));
  const detailCount = () => log.filter(r => r.path?.endsWith('/detail')).length,
    count = detailCount();
  if (kind === 'rental') {
    await ready(page.getByRole('heading', {
      name: 'Nearby places'
    }));
    await btn('See rates').click();
  }
  const lowestRate = page.getByTestId('stay-total').first();
  await ready(lowestRate);
  assert.equal(await lowestRate.innerText(), price);
  await page.getByRole('tab', {
    name: 'Photos'
  }).click();
  await ready(page.getByRole('button', {name:data.photos[0].alt,exact:true}));
  await page.getByRole('tab', {
    name: 'Reviews'
  }).click();
  await ready(page.getByText(data.reviews[0].body));
  assert.equal(detailCount(), count);
  await page.getByRole('tab', {
    name: 'Prices'
  }).click();
  await page.reload();
  await ready(lowestRate);
  await page.getByLabel('Check-out', {
    exact: true
  }).fill('2027-01-21');
  await ready(page.getByText('No rates available for these dates and guests.'));
  assert.equal(await page.getByTestId('stay-total').count(), 0);
  await page.getByRole('link', {
    name: 'Back to results',
    exact: true
  }).click();
  await ready(page.getByRole('article').first());
  assert.equal(await btn(kind === 'hotel' ? 'Pool' : 'Kitchen').getAttribute('aria-pressed'), 'true');
  await page.getByLabel('Minimum nightly price').fill('1');
  await ready(page.getByText('No matching properties.'));
  await btn('Clear filters').click();
  await ready(page.getByRole('article').first());
});
