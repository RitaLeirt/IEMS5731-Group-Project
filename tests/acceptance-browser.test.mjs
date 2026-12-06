import test from 'node:test';
import assert from 'node:assert/strict';
import { visit,api,byButton,displayFare } from './acceptance-support.mjs';

test('The demo defaults to Hong Kong–Pudong and keeps Hong Kong stays',async t=>{
  const {page,web}=await visit(t,'demo','/');
  const flights=api(page,'/flights/search');
  await byButton(page,'Search').click();
  const flightReply=await flights;
  const flightData=await flightReply.json();
  assert.deepEqual(flightReply.request().postDataJSON().legs.map(leg=>[leg.origin.id,leg.destination.id,leg.departDate]),[
    ['HKG','PVG','2027-01-08'],['PVG','HKG','2027-01-15']
  ]);
  assert.ok(flightData.results.total>0);
  await page.getByText('Lowest '+displayFare(flightData.minPrice),{exact:true}).waitFor();

  const explore=api(page,'/explore/search');
  await page.goto(web.url+'/explore');
  const exploreReply=await explore;
  const request=exploreReply.request().postDataJSON();
  assert.deepEqual([request.origin.id,request.destination.id,request.dates.mode],['HKG','PVG','flexible']);
  assert.equal((await exploreReply.json()).items[0].destinationId,'shanghai');
  await page.getByRole('region',{name:'Destination results'}).getByRole('button',{name:/Shanghai/}).click();
  const link=page.getByRole('link',{name:'View flights',exact:true});
  const deepLink=new URL(await link.getAttribute('href'),web.url);
  assert.deepEqual([deepLink.searchParams.get('origin'),deepLink.searchParams.get('destination')],['HKG','PVG']);
  await page.goBack();
  const expanded=api(page,'/explore/search');
  await page.getByRole('textbox',{name:'Destination',exact:true}).fill('');
  const expandedReply=await expanded;
  assert.equal(expandedReply.request().postDataJSON().destination,undefined);
  assert.ok((await expandedReply.json()).items.length>1);

  for(const [path,kind] of [['/hotels','hotel'],['/vacation-rentals','rental']]){
    const stays=api(page,'/stays/search');
    await page.goto(web.url+path);
    const reply=await stays;
    const {cityId,checkIn,checkOut,kind:actualKind}=reply.request().postDataJSON();
    assert.deepEqual([cityId,checkIn,checkOut,actualKind],['hong-kong','2027-01-07','2027-01-14',kind]);
    assert.ok((await reply.json()).total>0);
  }
});

test('A07 graph fixes duration, rejects empty selection, applies the priced pair only',async t=>{
  const {page}=await visit(t,'demo','/flights/results?origin=PVG&destination=HKG&adults=2&maxStops=0&airlineCodes=JL&returnDate=2027-01-13');
  await page.getByText('No flights match this search.').waitFor();
  const six=api(page,'/date-prices');
  await byButton(page,'Price graph').click();
  const response=await six;
  assert.equal(response.request().postDataJSON().durationNights,6);
  const sixPoints=(await response.json()).points;
  assert.equal(sixPoints.find(p=>p.departDate==='2027-01-07').minPrice,null);
  const priced=sixPoints.filter(p=>p.minPrice);
  if(priced.length) {
    const graph=page.getByRole('group',{name:'Fares by departure date'});
    await graph.getByRole('button').first().waitFor();
    assert.equal(await graph.getByRole('button').count(),priced.length);
  } else await page.getByText('No fare quotes for this date range.').waitFor();
  assert.ok(await byButton(page,'OK').isDisabled());
  const seven=api(page,'/date-prices');
  await byButton(page,'Extend stay by one day').click();
  const points=(await (await seven).json()).points;
  const fare=points.find(p=>p.departDate==='2027-01-07'&&p.returnDate==='2027-01-14').minPrice;
  const formatted=displayFare(fare);
  await byButton(page,'2027-01-07 '+formatted).click();
  const result=api(page,'/flights/search');
  await byButton(page,'OK').click();
  const reply=await result;
  assert.deepEqual(reply.request().postDataJSON().legs.map(l=>l.departDate),['2027-01-07','2027-01-14']);
  assert.deepEqual((await reply.json()).minPrice,fare);
  await page.getByText('Lowest '+formatted).waitFor();
  await byButton(page,'Date grid').click();
  await byButton(page,'2027-01-07 to 2027-01-14, '+formatted).waitFor();
  assert.equal(await page.getByRole('table',{name:'Fares by departure and return date'}).getByRole('button',{name:/Unavailable/}).count(),0);
  await byButton(page,'Cancel').click();
  await page.getByText('Lowest '+formatted).waitFor();
});
async function explore(t,specific) {
  const {page,ctx}=await visit(t,'fixture','/explore?origin=PVG');
  const response=api(page,'/detail');
  await page.getByRole('region',{name:'Destination results'}).getByRole('button',{name:/Hong Kong/i}).click();
  const detail=await (await response).json();
  const preview=detail.flightOffers.at(0);
  const link=specific?page.locator('.atlas-offer-link').first():page.getByRole('link',{name:'View flights'});
  if(specific) assert.equal(await link.locator('.atlas-offer-price b').innerText(),displayFare(preview.totalPrice).replace(/^US/,''));
  const [result]=await Promise.all([ctx.waitForEvent('page'),link.click()]);
  await result.waitForLoadState('domcontentloaded');
  return {result,detail,preview};
}
test('A02 generic Explore entry keeps the cheapest outbound',async t=>{
  const {result,detail}=await explore(t,false);
  const reply=api(result,'/flights/search');await result.reload();
  assert.deepEqual((await (await reply).json()).minPrice,detail.item.minPrice);
  assert.equal(await result.getByTestId('minimum').innerText(),'Lowest '+displayFare(detail.item.minPrice));
});
test('A03 preview opens departures; a saved quote validates its price and passenger group',async t=>{
  const {result,detail,preview}=await explore(t,true);
  await result.getByTestId('minimum').waitFor();
  const url=new URL(result.url());
  assert.equal(url.searchParams.has('quote'),false);
  assert.equal(url.searchParams.get('depart'),detail.item.departDate);
  url.searchParams.set('quote',preview.id);
  const validate=()=>api(result,'/offers/'+encodeURIComponent(preview.id)+'/validate');
  const reply=validate();await result.goto(url.href);
  const saved=await (await reply).json();
  assert.deepEqual(saved.legs.map(leg=>leg.id),preview.legs.map(leg=>leg.id));
  assert.deepEqual(saved.totalPrice,preview.totalPrice);
  assert.equal(await result.getByTestId('itinerary-total').innerText(),displayFare(preview.totalPrice));
  url.searchParams.set('adults','2');
  const expired=validate();await result.goto(url.href);
  assert.equal((await expired).status(),409);
  await result.getByRole('alert').waitFor();
  assert.equal(await result.getByTestId('itinerary-total').count(),0);
});
test('A12 invalid city and property finish with an error and a recovery link',async t=>{
  const {web,page}=await visit(t,'demo','/hotels/missing?destination=unknown-town');
  await page.getByRole('alert').waitFor();
  await page.getByRole('link',{name:'Back to results'}).click();
  await page.getByRole('textbox',{name:'Destination'}).waitFor();
  const response=api(page,'/missing/detail');
  await page.goto(web.url+'/hotels/missing?cityId=hong-kong');
  assert.equal((await response).status(),404);await page.getByText(/Property not found/).waitFor();
});
test('A15 multi-city search exposes editable subsequent legs',async t=>{
  const {page}=await visit(t,'demo','/flights');
  await byButton(page,'Round trip').click();await byButton(page,'Multi-city').click();
  await page.getByRole('textbox',{name:'To 2',exact:true}).waitFor();
  for(let i=3;i<=5;i++) await byButton(page,'Add flight').click();
  assert.ok(await byButton(page,'Add flight').isDisabled());
  await byButton(page,'Remove flight 5').click();
  assert.ok(await byButton(page,'Add flight').isEnabled());
});
test('A01 A05 city and airport resolve differently, and a single flight selects the one-way total',async t=>{
  const {page,web}=await visit(t,'demo','/flights?origin=PVG&destination=HKG');
  const origin=page.getByRole('textbox',{name:'From',exact:true});
  await origin.fill('Shanghai');
  await page.getByRole('option',{name:/\(shanghai\)/i}).click();
  const city=api(page,'/flights/search');await byButton(page,'Search').click();
  const reply=await city;assert.equal(reply.request().postDataJSON().legs[0].origin.kind,'city');
  const cityData=await reply.json();
  const cityResults=cityData.results.items;
  assert.ok(cityResults.some(offer=>offer.legs[0].segments[0].origin.id==='SHA'));
  await page.getByText('Lowest '+displayFare(cityData.minPrice),{exact:true}).waitFor();
  await page.goto(web.url+'/flights?origin=PVG');
  const airport=api(page,'/flights/search');await byButton(page,'Search').click();
  const airportReply=await airport;
  assert.equal(airportReply.request().postDataJSON().legs[0].origin.kind,'airport');
  const airportData=await airportReply.json();
  const airportResults=airportData.results.items;
  assert.ok(airportResults.length>0 && airportResults.every(offer=>offer.legs[0].segments[0].origin.id==='PVG'));
  await page.getByText('Lowest '+displayFare(airportData.minPrice),{exact:true}).waitFor();
  await page.getByRole('link',{name:'Edit search'}).click();
  await byButton(page,'Round trip').click();await byButton(page,'One way').click();
  await page.getByLabel('Departure',{exact:true}).fill('2027-01-08');
  const single=api(page,'/flights/search');await byButton(page,'Search').click();
  const one=await single;assert.equal(one.request().postDataJSON().legs.length,1);
  const singleData=await one.json();
  const card=page.locator('article[data-offer-id]').first();
  await card.waitFor();
  const id=await card.getAttribute('data-offer-id');
  const offer=singleData.results.items.find(item=>item.id===id);
  assert.ok(offer);
  assert.equal(offer.legs.length,1);
  await page.getByText('Lowest '+displayFare(singleData.minPrice),{exact:true}).waitFor();
  await card.getByText(displayFare(offer.totalPrice),{exact:true}).waitFor();
  await byButton(card,'Flight details').click();
  await byButton(card,'Select flight').click();
  assert.equal(await page.getByTestId('itinerary-total').innerText(),displayFare(offer.totalPrice));
  assert.equal(new URL(page.url()).searchParams.get('offer'),id);
});
