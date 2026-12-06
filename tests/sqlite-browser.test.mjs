import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start, newPage } from './web.mjs';
import { defaultDatabase,prepareDatabase } from '../backend/prepare-db.mjs';
import { launchBrowser, collect } from './browser-support.mjs';
test('SQLite demo: two adults, empty dates, unavailable database, and retry', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'travel-db-'));
  t.after(() => rm(temp, {
    recursive: true,
    force: true
  }));
  const dbPath = join(temp, 'travel.sqlite');
  prepareDatabase(defaultDatabase, dbPath);
  const web = await start({
    source: 'sqlite',
    profile: 'demo',
    dbPath,
    port: 0
  });
  t.after(() => web.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await newPage(browser);
  const log = collect(page);
  const btn = name => page.getByRole('button', {
    name,
    exact: true
  });
  await page.goto(web.url);
  await btn('Travellers').click();
  await btn('Add Adults').click();
  await btn('Done').click();
  await btn('Search').click();
  await btn('Flight details').first().click();
  await btn('Select flight').first().click();
  await btn('Flight details').first().click();
  await btn('Select flight').first().click();
  const total = page.getByTestId('itinerary-total');
  await total.waitFor();
  assert.equal(await total.textContent(), 'US$312');
  const saved = page.url();
  await page.getByRole('link', {
    name: 'Edit search'
  }).click();
  await page.getByLabel('Departure', {
    exact: true
  }).fill('2027-01-11');
  await btn('Search').click();
  await page.getByText('No flights match this search.').waitFor();
  assert.ok(log.some(r => r.path === '/flights/search' && r.body.travellers.adults === 2));
  await page.goto(saved);
  await total.waitFor();
  await rename(dbPath, dbPath + '.away');
  await btn('US$').click();
  await btn('Chinese Yuan CNY').click();
  await page.getByRole('alert').waitFor();
  assert.match(await page.getByRole('alert').innerText(), /data could not be read/i);
  assert.equal(await total.count(), 0);
  assert.ok(log.some(r => r.path === '/flights/search' && r.status === 500));
  await rename(dbPath + '.away', dbPath);
  await btn('Retry').click();
  await total.waitFor();
  assert.equal(await total.textContent(), 'CN¥2,246.40');
});
