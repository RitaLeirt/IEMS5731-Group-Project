import test from 'node:test';
import assert from 'node:assert/strict';
import { start, newContext, newPage } from './web.mjs';
import { launchBrowser, collect } from './browser-support.mjs';
export async function verifyRoundTrip(t, web, browser) {
  const context = await newContext(browser);
  t.after(() => context.close());
  const page = await context.newPage();
  const log = collect(page);
  const button = name => page.getByRole('button', {
    name,
    exact: true
  });
  const visible = async locator => locator.waitFor({
    state: 'visible',
    timeout: 10000
  });
  await page.goto(web.url + '/flights');
  await page.getByRole('textbox', {
    name: 'From',
    exact: true
  }).fill('PVG');
  await page.getByRole('option', {
    name: /Pudong/i
  }).click();
  await button('Search').click();
  await button('Nonstop only').click();
  const outbound = page.getByRole('article', {
    name: 'AB101',
    exact: true
  });
  await visible(outbound);
  await outbound.getByRole('button', {
    name: 'Flight details'
  }).click();
  assert.equal(await outbound.getByRole('list', {
    name: 'Flight segments'
  }).count(), 1);
  await outbound.getByRole('button', {
    name: 'Select flight', exact: true
  }).click();
  const candidates = page.getByRole('button', { name: 'Flight details' });
  await candidates.nth(1).waitFor();
  assert.equal(await candidates.count(), 2);
  await candidates.nth(1).click();
  await button('Select flight').click();
  const price = page.getByTestId('itinerary-total');
  await visible(page.getByText('US$360', {
    exact: true
  }));
  assert.equal(await price.textContent(), 'US$360');
  assert.ok(await page.getByText('No fare options available.').isVisible());
  const selected = page.url();
  await page.reload();
  await visible(price);
  await page.goBack();
  await visible(page.getByRole('heading', {
    name: 'Choose a return flight'
  }));
  const fresh = await newContext(browser);
  t.after(() => fresh.close());
  const direct = await fresh.newPage();
  await direct.goto(selected);
  await visible(direct.getByTestId('itinerary-total'));
  assert.equal(await direct.getByTestId('itinerary-total').textContent(), 'US$360');
  await page.goto(selected);
  await visible(price);
  await button('US$').click();
  await button('Chinese Yuan CNY').click();
  await visible(page.getByText('CN¥2,592', {
    exact: true
  }));
  assert.equal(await price.textContent(), 'CN¥2,592');
  await page.getByRole('link', {
    name: 'Edit search'
  }).click();
  await page.getByLabel('Departure', {
    exact: true
  }).fill('2027-01-08');
  await button('Search').click();
  await visible(page.getByText('No flights match this search.'));
  assert.equal(new URL(page.url()).searchParams.has('out'), false);
  assert.equal(await price.count(), 0);
  const stale = new URL(selected);
  stale.searchParams.set('depart', '2027-01-08');
  await page.goto(stale.href);
  await visible(page.getByRole('alert'));
  assert.match(await page.getByRole('alert').textContent(), /compatible return/i);
  assert.equal(await price.count(), 0);
  await button('Reset selection').click();
  const searches = log.filter(r => r.path === '/flights/search');
  assert.ok(log.some(r => r.path === '/places' && r.query.includes('PVG') && r.status === 200));
  assert.ok(searches.some(r => r.body.travellers.adults === 1 && r.body.filters.maxStops === 0 && r.body.legs[0].origin.id === 'PVG' && r.body.legs[1].departDate === '2027-01-14'));
  assert.ok(searches.some(r => r.body.stage === 'return' && r.body.selectedOutboundId === 'leg-out-a' && r.status === 200));
  assert.ok(searches.some(r => r.status === 409));
  assert.ok(log.some(r => r.path === '/flights/offers/offer-direct-b' && r.query === '?currency=CNY' && r.status === 200));
}
for (const source of ['json', 'sqlite']) test(source + ' fixture: browser selects and restores the complete round-trip offer', async t => {
  const web = await start({
    port: 0,
    source,
    profile: 'fixture'
  });
  t.after(() => web.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  await verifyRoundTrip(t, web, browser);
});
