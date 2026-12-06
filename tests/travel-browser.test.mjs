import {displayFare} from './acceptance-support.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, newContext, newPage } from './web.mjs';
import { collect } from './browser-support.mjs';
const ready = async loc => loc.waitFor({
  state: 'visible',
  timeout: 15000
});
async function setup(t) {
  const {web,browser} = await startBrowser(t,{
    port: 0,
    source: 'sqlite',
    profile: 'demo'
  });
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
  const graphReply=page.waitForResponse(r=>r.url().endsWith('/flights/date-prices'));
  await page.getByRole('tab',{name:'Price graph'}).click();
  const graphData=await (await graphReply).json();
  const quoted=graphData.points.filter(p=>p.minPrice);
  const bars=page.getByRole('group',{name:'Fares by departure date'}).getByRole('button');
  await bars.first().waitFor();
  assert.equal(await bars.count(),quoted.length);
  const sameDay=quoted.find(p=>p.departDate==='2027-01-07');
  assert.deepEqual(sameDay.minPrice,expected.minPrice);
  await btn(sameDay.departDate+' '+displayFare(sameDay.minPrice)).click();
  await page.getByRole('tab',{name:'Dates',exact:true}).click();
  await cell.waitFor();
  assert.equal(await page.locator('.flight-fare-missing button').count(),0);
  await btn('Cancel').click();
  // A manual date search may be outside inventory even though the comparison only enables quoted dates.
  await page.getByRole('link',{name:'Edit search'}).click();
  await page.getByLabel('Return',{exact:true}).fill('2030-01-14');
  const empty=page.waitForResponse(r=>r.url().endsWith('/flights/search'));
  await btn('Search').click();
  const noFare=await empty;
  assert.equal(noFare.request().postDataJSON().legs[1].departDate,'2030-01-14');
  assert.deepEqual(noFare.request().postDataJSON().filters,listReply.request().postDataJSON().filters);
  assert.equal((await noFare.json()).minPrice,null);
  await ready(page.getByText('No flights match this search.'));
  assert.equal(await page.getByRole('button',{name:'Flight details'}).count(),0);
  assert.equal(await page.getByText(label,{exact:true}).count(),0);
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
  const exploreReply=page.waitForResponse(r=>r.url().endsWith('/explore/search') && r.request().postDataJSON()?.filters?.airlineCodes?.includes('MU'));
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
  const payload=await (await exploreReply).json();
  const choice=payload.items.find(item=>item.place.name==='Hong Kong');
  const price=displayFare(choice.minPrice);
  assert.equal(await card.locator('.atlas-fare strong').innerText(),price);
  // Overview zoom suppresses overlapping labels. Check a visible marker against its own API row.
  const pin=page.locator('.geo-marker').first();
  await ready(pin);
  const city=await pin.locator('.geo-city').innerText();
  const plotted=payload.mapItems.find(row=>row.place.name===city);
  assert.ok(plotted);
  assert.equal(await pin.locator('.geo-price').innerText(),displayFare(plotted.minPrice));
  const pinDetail=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/detail'));
  await pin.click();
  assert.equal((await (await pinDetail).json()).item.destinationId,plotted.destinationId);
  await page.goBack();
  const response=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/detail'));
  await card.click();
  const destination=await (await response).json();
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
  assert.equal(await flights.getByTestId('minimum').innerText(), 'Lowest '+price);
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
  await flights.getByRole('button',{name:'All filters',exact:true}).click();
  await flights.getByRole('button',{name:'Clear all',exact:true}).click();
  await flights.getByRole('button',{name:'Apply filters',exact:true}).click();
  await flights.waitForURL(u=>!u.searchParams.has('airlineCodes'));
  await flights.reload();
  await ready(flights.getByRole('button', {
    name: 'Flight details'
  }).first());
  assert.equal(new URL(flights.url()).searchParams.has('airlineCodes'), false);
  for (const [suffix,kind] of [['hotels','hotel'],['vacation rentals','rental']]) {
    await page.getByRole('radio', {name:kind === 'hotel' ? 'Hotels' : 'Vacation rentals',exact:true}).check();
    const stays = await newtab(page.getByRole('link', {
      name: 'View '+destination.stayTotals[kind]+' '+suffix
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
  if (kind === 'rental') {
    await btn('All filters').click();
    await page.getByLabel('Kitchen',{exact:true}).check();
    await page.getByLabel('Houses',{exact:true}).check();
    await btn('Done').click();
  } else await btn('Pool').click();
  const card = page.getByRole('article').first();
  await ready(card);
  const price = await card.getByTestId(kind === 'rental' ? 'nightly-price' : 'stay-total').innerText(),
    name = await card.getByRole('heading').innerText();
  assert.notEqual(price, 'Unavailable');
  const link = card.getByRole('link', {
    name: kind === 'hotel' ? 'View prices' : 'View details'
  });
  const listingPath = new URL(await link.getAttribute('href'), web.url).pathname;
  const listingId = listingPath.split('/').pop();
  const pending = page.waitForResponse(r => r.url().endsWith('/stays/' + listingId + '/detail'));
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
  if (kind === 'rental') await ready(page.getByText(price + ' per night', {exact:true}).first());
  else assert.equal(await lowestRate.innerText(), price);
  await page.getByRole('tab', {
    name: 'Photos'
  }).click();
  await ready(page.getByRole('tabpanel').getByRole('button', {name:'Open '+data.photos[0].alt,exact:true}).first());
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
  }).fill('2027-01-22');
  await ready(page.getByText('No rates available for these dates and guests.'));
  assert.equal(await page.getByTestId('stay-total').count(), 0);
  await page.getByRole('link', {
    name: 'Back to results',
    exact: true
  }).click();
  await ready(page.getByRole('article').first());
  if (kind === 'rental') {
    await btn('All filters').click();
    assert.equal(await page.getByLabel('Kitchen',{exact:true}).isChecked(),true);
  } else assert.equal(await btn('Pool').getAttribute('aria-pressed'), 'true');
  if(kind==='rental'){
    await page.getByRole('slider',{name:'Minimum nightly price'}).press('ArrowRight');
    await btn('Done').click();
  } else await page.getByLabel('Minimum nightly price').fill('1');
  await ready(page.getByText('No matching properties.'));
  await btn('Clear filters').click();
  await ready(page.getByRole('article').first());
});
