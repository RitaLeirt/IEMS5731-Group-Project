import test from 'node:test';
import assert from 'node:assert/strict';
import { visit, api, byButton, displayFare } from './acceptance-support.mjs';
import { compareEmissions, legEmissions } from '../shared/flight-emissions.mjs';

test('Returning flights keep the outbound, reveal more fare combinations, and show the final total', async t => {
  const {page} = await visit(t, 'demo', '/flights/results?origin=PVG&destination=HKG&source=explore');
  const outbound = page.getByRole('article', {name:'SIM CX 820', exact:true});
  const header = outbound.locator('.flight-result-main');
  const arrow = byButton(outbound, 'Flight details');
  await header.waitFor();
  const schedule = await header.locator('.flight-result-schedule').boundingBox();
  assert.ok(schedule);
  const rowPoint = {x: schedule.x + schedule.width / 2, y: schedule.y + schedule.height / 2};
  const background = locator => locator.evaluate(element => getComputedStyle(element).backgroundColor);
  await page.mouse.move(rowPoint.x, rowPoint.y);
  assert.equal(await background(header), 'rgb(255, 255, 255)');
  assert.equal(await background(arrow), 'rgba(0, 0, 0, 0)');
  const departureUrl = page.url();
  await arrow.hover();
  assert.equal(await background(arrow), 'rgb(241, 243, 244)');
  assert.equal(await background(header), 'rgb(255, 255, 255)');
  await arrow.click();
  assert.equal(await arrow.getAttribute('aria-expanded'), 'true');
  assert.equal(page.url(), departureUrl);
  await byButton(outbound, 'Select flight').waitFor();
  await arrow.click();
  assert.equal(await arrow.getAttribute('aria-expanded'), 'false');
  const pending = api(page, '/flights/search');
  await page.mouse.click(rowPoint.x, rowPoint.y);
  const response = await pending;
  const query = response.request().postDataJSON();
  assert.equal(query.stage, 'return');
  assert.equal(query.selectedOutboundId, 'sim-leg-HKG-2027-01-07-out');
  const {results,minPrice,facets} = await response.json();
  assert.ok(results.total >= 6);
  assert.equal(minPrice.currency,query.currency);
  assert.equal(minPrice.amountMinor,Math.min(...results.items.map(o=>o.totalPrice.amountMinor)));
  assert.equal(facets.hasEmissionsComparison, true);
  assert.ok(results.items.every(offer => offer.legs[0].id === query.selectedOutboundId));

  await page.getByText(/Choose return to Shanghai/).waitFor();
  const recommended = page.getByRole('region', {name:'Top returning flights'});
  await recommended.getByText('120 kg CO2e').waitFor();
  const topLeg = results.items[0].legs[1];
  const topComparison = compareEmissions(legEmissions(topLeg), topLeg.typicalEmissionsKg);
  assert.ok(topComparison);
  const badge = topComparison.level === 'typical' ? 'Avg emissions'
    : (topComparison.percent > 0 ? '+' : '') + topComparison.percent + '% emissions';
  await recommended.getByText(badge,{exact:true}).waitFor();
  await recommended.locator('[aria-label="0 checked bags included"]').waitFor();
  const others = page.getByRole('region', {name:'Other returning flights'});
  assert.equal(await others.getByRole('article').count(), 4);
  await byButton(page, 'View more flights').click();
  assert.equal(await others.getByRole('article').count(), results.total - 1);
  await others.getByText(/Separate tickets ·/).waitFor();
  await others.getByText(/50 min XMN/).waitFor();
  assert.ok(await others.locator('sup', {hasText:'+1'}).count() > 0);

  await byButton(page, 'Emissions').click();
  await page.getByRole('radio', {name:'Lower emissions only'}).check();
  const filtered = api(page, '/flights/search');
  await byButton(page, 'Apply filters').click();
  const reply = await filtered;
  assert.equal(reply.request().postDataJSON().selectedOutboundId, query.selectedOutboundId);
  const expectedLower = results.items.filter(({legs}) =>
    compareEmissions(legEmissions(legs[1]), legs[1].typicalEmissionsKg)?.level === 'lower');
  assert.equal((await reply.json()).results.total, expectedLower.length);
  await page.reload();
  await byButton(page, 'Change departure').waitFor();
  assert.match(page.url(), /out=sim-leg-HKG-2027-01-07-out/);
  await page.getByText('Sorted by top flights').click();
  const sorted = api(page, '/flights/search');
  await byButton(page, 'Price').last().click();
  const sortedResponse = await sorted;
  assert.equal(sortedResponse.request().postDataJSON().sort, 'cheapest');
  assert.equal(sortedResponse.request().postDataJSON().selectedOutboundId, query.selectedOutboundId);
  const first = page.getByRole('region', {name:'Returning flights'}).getByRole('article').first();
  const selectedId=await first.getAttribute('data-offer-id');
  const quoted=(await sortedResponse.json()).results.items.find(o=>o.id===selectedId);
  assert.ok(quoted);
  await first.getByText(displayFare(quoted.totalPrice),{exact:true}).waitFor();
  await byButton(first, 'Flight details').click();
  await byButton(first, 'Select flight').click();
  assert.equal(await page.getByTestId('itinerary-total').innerText(),displayFare(quoted.totalPrice));
  assert.equal(new URL(page.url()).searchParams.get('offer'),quoted.id);
  await byButton(page, 'Change return').click();
  await byButton(page, 'Change departure').click();
  await outbound.waitFor();
  await page.waitForLoadState('networkidle');
  assert.equal(new URL(page.url()).searchParams.has('out'), false);
});

test('Returning flight search and cards fit a 390px viewport', async t => {
  const {page} = await visit(t, 'demo', '/flights/results?origin=PVG&destination=HKG&source=explore&out=sim-leg-HKG-2027-01-07-out');
  await page.setViewportSize({width:390,height:844});
  const recommendation = page.getByRole('region', {name:'Top returning flights'});
  const card = recommendation.getByRole('article');
  await byButton(card, 'Flight details').click();
  await byButton(card, 'Select flight').waitFor();
  assert.equal(await card.evaluate(element => element.scrollWidth - element.clientWidth), 0);
  await page.waitForLoadState('networkidle');
  const bounds = await card.boundingBox();
  assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 391);
  const selectRow = card.getByRole('button', {name:'Select flight SIM CX 821', exact:true});
  const id=await card.getAttribute('data-offer-id');
  const total=await card.locator('.flight-result-price strong').innerText();
  const offer=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/offers/'+encodeURIComponent(id)));
  await selectRow.focus();
  await selectRow.press('Enter');
  const selected=await (await offer).json();
  assert.equal(selected.id,id);
  assert.equal(total,displayFare(selected.totalPrice));
  assert.equal(await page.getByTestId('itinerary-total').innerText(),total);
  await page.waitForLoadState('networkidle');
});

test('A supplemental departure has diverse returns and only supported emissions comparisons', async t => {
  const path = '/flights/results?origin=PVG&destination=HKG&source=explore&out=sim-PVG-HKG-20270107-0';
  const {page} = await visit(t, 'demo', path);
  const recommended = page.getByRole('region', {name:'Top returning flights'});
  const others = page.getByRole('region', {name:'Other returning flights'});
  await recommended.getByRole('article').waitFor();
  await others.getByRole('article').first().waitFor();
  if (await byButton(others, 'View more flights').count()) await byButton(others, 'View more flights').click();
  const cards = page.getByRole('article').filter({has:page.getByRole('button',{name:'Flight details',exact:true})});
  assert.ok(await cards.count() >= 6);
  const emissions = await cards.locator('.flight-result-emissions').allTextContents();
  assert.equal(emissions.length, await cards.count());
  assert.ok(emissions.every(label => label.includes('kg CO2e')));
  assert.ok(emissions.some(label => label.includes('% emissions')));
  assert.ok(emissions.some(label => !label.includes('% emissions')));
  const airlines = await cards.locator('.flight-result-schedule small').allTextContents();
  assert.ok(new Set(airlines.map(label => label.trim())).size >= 2);
  await page.waitForLoadState('networkidle');
});

test('Climate details show computed comparisons, stored history and contrail levels', async t => {
  const {page} = await visit(t, 'demo', '/flights/results?origin=PVG&destination=HKG&source=explore&out=sim-leg-HKG-2027-01-07-out');
  const initialSearch = api(page, '/flights/search');
  await page.reload();
  const {results} = await (await initialSearch).json();
  const other = page.getByRole('region', {name:'Other returning flights'});
  await byButton(other, 'View more flights').click();
  const initialUrl = page.url();
  const states = new Set();
  const levels = {low:1,medium:2,high:3};
  for (const {legs} of results.items) {
    const leg = legs[1];
    const comparison = compareEmissions(legEmissions(leg), leg.typicalEmissionsKg);
    const card = page.getByRole('article',{name:leg.segments[0].flightNumber,exact:true});
    const button = byButton(card, 'Climate impact factors');
    await button.click();
    const panel = page.getByRole('dialog',{name:'Climate impact factors'});
    await panel.waitFor();
    assert.equal(page.url(), initialUrl);
    const potential = leg.contrailWarmingPotential;
    assert.ok(potential);
    await panel.getByText(potential[0].toUpperCase() + potential.slice(1),{exact:true}).waitFor();
    assert.equal(await panel.locator('.flight-climate-dots [data-active=true]').count(), levels[potential]);
    if (comparison) {
      states.add(comparison.level);
      await card.locator('.flight-emissions-comparison[data-level="'+comparison.level+'"]').waitFor();
      await panel.getByText(/2026 simulated route history/).waitFor();
      if (comparison.level !== 'typical') await panel.getByText(
        Math.abs(comparison.percent) + '% ' + comparison.level + ' than typical',{exact:true}).waitFor();
      else assert.equal(await panel.getByText(/than typical/).count(), 0);
    } else {
      assert.equal(await card.locator('.flight-emissions-comparison').count(), 0);
    }
    if (leg.segments[0].flightNumber === 'SIM CX 821') await page.keyboard.press('Escape');
    else await byButton(panel,'Close climate impact factors').click();
    await panel.waitFor({state:'hidden'});
    assert.equal(await button.evaluate(element => element === document.activeElement), true);
  }
  assert.deepEqual([...states].sort(),['higher','lower','typical']);
  await page.setViewportSize({width:390,height:844});
  const trigger = byButton(page.getByRole('article',{name:'SIM CX 821',exact:true}), 'Climate impact factors');
  await trigger.click();
  const panel = page.getByRole('dialog',{name:'Climate impact factors'});
  await panel.waitFor();
  const bounds = await panel.boundingBox();
  assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 390);
  await page.mouse.click(3, 3);
  await panel.waitFor({state:'hidden'});
  assert.equal(page.url(), initialUrl);
  await page.waitForLoadState('networkidle');
});
