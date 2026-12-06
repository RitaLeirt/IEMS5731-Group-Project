import test from 'node:test';
import assert from 'node:assert/strict';
import {visit,byButton,api,displayFare} from './acceptance-support.mjs';
test('A16 results apply combined fare, time and carrier filters then clear after refresh',async t=>{
  const {page}=await visit(t,'demo','/flights/results?origin=PVG&destination=HKG&adults=2&airlineCodes=MU&maxStops=0');
  const initial=api(page,'/flights/search');
  await page.reload();
  const before=await (await initial).json();
  await page.getByTestId('minimum').getByText('Lowest '+displayFare(before.minPrice),{exact:true}).waitFor();
  const offer=before.results.items[0];
  const card=page.locator('[data-offer-id="'+offer.id+'"]');
  await card.getByText(displayFare(offer.totalPrice),{exact:true}).waitFor();
  const cutoff=before.minPrice.amountMinor-1;
  await page.getByText('More flight filters',{exact:true}).click();
  await page.getByLabel('Maximum total fare').fill(String(cutoff/100));
  await page.getByLabel('Flight 1 departure from').fill('20:00');
  const res=api(page,'/flights/search');await byButton(page,'Apply flight filters').click();
  const r=await res,q=r.request().postDataJSON();assert.equal(q.filters.maxPrice.amountMinor,cutoff);
  assert.deepEqual(q.filters.timeWindows,[{legIndex:0,event:'departure',startMinute:1200,endMinute:1440}]);
  assert.deepEqual(q.filters.airlineCodes,['MU']);assert.equal((await r.json()).minPrice,null);
  await page.reload();await page.getByText('No flights match this search.').waitFor();
  const clear=api(page,'/flights/search');await byButton(page,'Clear filters').click();
  const cleared=await clear;
  assert.deepEqual(cleared.request().postDataJSON().filters,{});
  const after=await cleared.json();
  await page.getByText('Lowest '+displayFare(after.minPrice),{exact:true}).waitFor();
});
test('A09 nightly boundary is inclusive across room count and currency',async t=>{
  const {page}=await visit(t,'demo','/hotels?cityId=hong-kong');
  const card=page.getByRole('article',{name:'GOODRICH HOTEL',exact:true});
  await card.waitFor();assert.equal(await card.getByTestId('nightly-price').innerText(),'US$75');
  for(const [value,count] of [['74.99',0],['75',1]]) {
    const res=api(page,'/stays/search');await page.getByLabel('Maximum nightly price').fill(value);
    const r=await res;assert.equal(r.request().postDataJSON().filters.maxNightlyPrice.amountMinor,Math.round(Number(value)*100));
    assert.equal((await r.json()).items.filter(i=>i.id==='stay-hong-kong-hotel-1').length,count);
    await card.waitFor({state:count?'visible':'hidden'});
  }
  await byButton(page,'US$').click();await byButton(page,'Chinese Yuan CNY').click();
  await card.getByText('CN¥3,780').waitFor();
  await byButton(page,'Clear filters').click();
  await page.getByLabel('Rooms',{exact:true}).fill('2');
  await card.getByText('CN¥7,560').waitFor();
});
