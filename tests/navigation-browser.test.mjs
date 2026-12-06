import test from 'node:test';
import assert from 'node:assert/strict';
import { start, newPage, upstream } from './web.mjs';
import { launchBrowser, collect } from './browser-support.mjs';
test('An earlier real search cannot replace a later empty result', async t => {
  const web = await start({
    port: 0,
    source: 'sqlite',
    profile: 'fixture'
  });
  t.after(() => web.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await newPage(browser);
  const log = collect(page);
  let held = false,
    release,
    received;
  const oldReady = new Promise(r => received = r),
    gate = new Promise(r => release = r);
  t.after(() => release());
  await page.route('**/api/v1/flights/search', async route => {
    const body = route.request().postDataJSON();
    if (!held && body.legs[0].departDate === '2027-01-07') {
      held = true;
      const response = await upstream(route);
      received(JSON.parse(response.body));
      await gate;
      // Navigation may already have cancelled the old request.
      await route.fulfill(response).catch(() => {});
    } else await route.fallback();
  });
  await page.goto(web.url + '/flights');
  const btn = n => page.getByRole('button', {
    name: n,
    exact: true
  });
  await btn('Search').click();
  const old = await oldReady;
  assert.equal(old.minPrice.amountMinor, 31600);
  await page.getByRole('link', {
    name: 'Edit search'
  }).click();
  await page.getByLabel('Departure', {
    exact: true
  }).fill('2027-01-08');
  await btn('Search').click();
  await page.getByText('No flights match this search.').waitFor();
  release();
  await page.waitForLoadState('networkidle');
  assert.equal(await page.getByRole('button', {
    name: 'Flight details'
  }).count(), 0);
  assert.equal(await page.getByTestId('minimum').innerText(), 'No flights match this search.');
  assert.ok(log.some(r => r.path === '/flights/search' && r.body.legs[0].departDate === '2027-01-08' && r.status === 200));
});
test('Keyboard places, recommendations, and calendar keep party and currency in the submitted query', async t => {
  const web = await start({
    port: 0,
    source: 'sqlite',
    profile: 'demo'
  });
  t.after(() => web.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await newPage(browser);
  const log = collect(page);
  await page.goto(web.url + '/flights?currency=CNY');
  const from = page.getByRole('textbox', {
    name: 'From',
    exact: true
  });
  await from.fill('PVG');
  await page.getByRole('option', {
    name: /Pudong/
  }).waitFor();
  await from.press('ArrowDown');
  await from.press('Enter');
  const btn = n => page.getByRole('button', {
    name: n,
    exact: true
  });
  await btn('Travellers').click();
  const response = page.waitForResponse(r => {
    const u = new URL(r.url());
    return u.pathname.endsWith('/flight-recommendations') && JSON.parse(u.searchParams.get('travellers') ?? '{}').adults === 2;
  });
  await btn('Add Adults').click();
  await btn('Done').click();
  const recommendations = (await (await response).json()).items;
  assert.ok(recommendations.length);
  const first = recommendations[0];
  await page.getByRole('region', {
    name: /Popular routes/
  }).getByRole('button').first().click();
  await page.getByRole('button', {
    name: 'Flight details'
  }).first().waitFor();
  const actual = log.filter(r => r.path === '/flights/search').at(-1).body;
  assert.deepEqual([actual.legs[0].destination.id, actual.legs[0].departDate, actual.travellers.adults, actual.currency], [first.destination.id, first.departDate, 2, 'CNY']);
  assert.equal(await page.getByRole('link',{name:'Change dates'}).count(),0);
  const calendar = new URL(page.url());
  calendar.pathname = '/calendar';
  await page.goto(calendar.href);
  await page.getByRole('heading', {
    name: 'Choose travel dates'
  }).waitFor();
  await btn('Next month').click();
  await btn('Previous month').click();
  await btn('Reset').click();
  await btn('Apply dates').click();
  await page.getByRole('button', {
    name: 'Flight details'
  }).first().waitFor();
  assert.equal(new URL(page.url()).searchParams.get('adults'), '2');
});
