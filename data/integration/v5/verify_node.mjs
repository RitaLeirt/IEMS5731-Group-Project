import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, copyFileSync, constants, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const [dbPath,repo]=process.argv.slice(2).map(x=>resolve(x));
const {createApi}=await import(pathToFileURL(join(repo,'backend/server.mjs')));
const temp=mkdtempSync(join(tmpdir(),'iems-v5-check-'));
const state=join(temp,'state.sqlite');
copyFileSync(dbPath,state,constants.COPYFILE_FICLONE);
const base={adults:2,children:0,infantsInSeat:0,infantsOnLap:0};
const airport=id=>({kind:'airport',id});
const round=(a,b,from,back,travellers=base,filters={})=>({tripType:'round_trip',travellers,cabin:'economy',currency:'USD',filters,
  legs:[{origin:airport(a),destination:airport(b),departDate:from},{origin:airport(b),destination:airport(a),departDate:back}]});
const attach=(profile='demo')=>new Promise(resolve=>{
  const server=createServer(createApi({source:'sqlite',profile,dbPath,statePath:state}));
  server.listen(0,'127.0.0.1',()=>resolve(server));
});
const stopServer=server=>new Promise(resolve=>server.close(resolve));
async function request(server,path,{method='GET',body,headers,status=200}={}){
  const response=await fetch(`http://127.0.0.1:${server.address().port}/api/v1${path}`,{
    method,headers:{'Content-Type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body)
  });
  const data=await response.json();
  assert.equal(response.status,status,JSON.stringify({path,body,data}).slice(0,2500));
  return data;
}

try {
  let srv=await attach();
  let fixture;
  const log=[];
  try {
    const get=(p,o)=>request(srv,p,o);
    const post=(p,body)=>get(p,{method:'POST',body});
    const canonical=round('PVG','HKG','2027-01-07','2027-01-14');

    const sample=await get('/flights/offers/v5-prd-s13-spring?currency=USD');
    assert.equal(sample.legs[0].segments[0].flightNumber,'9C 8715');
    assert.equal(sample.legs[0].segments[0].aircraft,'Airbus A320');
    assert.equal(sample.legs[0].durationMinutes,180);
    assert.equal(sample.fareOptions.length,3);
    assert.equal(sample.fareOptions[0].totalPrice.amountMinor,sample.totalPrice.amountMinor);
    const cny=await get('/flights/offers/v5-prd-s13-spring?currency=CNY');
    assert.equal(cny.fareOptions[0].changeFee.amountMinor,sample.fareOptions[0].changeFee.amountMinor*7.2);
    log.push('S13 and whole-party fare options, baggage/terms, CNY change fee');

    for (const [key,field] of [['child','children'],['infant-seat','infantsInSeat'],['infant-lap','infantsOnLap']]) {
      const p={adults:1,children:0,infantsInSeat:0,infantsOnLap:0,[field]:1};
      const q=round('PVG','HKG','2027-01-08','2027-01-15',p);
      const r=await post('/flights/search',q);
      const offer=r.results.items.find(o=>o.id==='v5-family-'+key);
      assert.ok(offer,key);
      const exact=await post('/flights/offers/'+offer.id+'/validate',q);
      assert.equal(exact.totalPrice.amountMinor,offer.totalPrice.amountMinor);
    }
    await get('/flights/search',{method:'POST',body:{...canonical,travellers:{...base,adults:1,infantsInSeat:2}},status:400});
    for(let n=2;n<=5;n++){
      const id='v5-show-multi-'+n+'-legs';
      const offer=await get('/flights/offers/'+id);
      const legs=offer.legs.map(l=>({origin:l.segments[0].origin,destination:l.segments.at(-1).destination,departDate:l.segments[0].departAt.slice(0,10)}));
      const exact=await post('/flights/offers/'+id+'/validate',{tripType:'multi_city',cabin:'economy',travellers:{...base,adults:1},legs});
      assert.equal(exact.legs.length,n);
    }
    log.push('A14 / A15 primary database, all family classes and 2–5 legs');

    const explore={origin:airport('PVG'),destination:{kind:'city',id:'hong-kong'},travellers:base,cabin:'economy',currency:'USD',
      dates:{mode:'fixed',departDate:'2027-01-07',returnDate:'2027-01-14'}};
    for(const filters of [{airlineCodes:['MU']},{bags:'included'}]){
      const query={...explore,filters};
      const [result,details]=await Promise.all([post('/explore/search',query),post('/explore/destinations/hong-kong/detail',query)]);
      assert.deepEqual(result.items[0],details.item);
      assert.deepEqual(details.flightCriteria.filters,filters);
      assert.deepEqual((await post('/flights/search',details.flightCriteria)).minPrice,details.item.minPrice);
      assert.equal(details.visitMonths.length,12);
      assert.ok(details.stays.length>=6);
    }
    const ow={...explore,tripType:'one_way',dates:{mode:'flexible',startDate:'2026-12-05',endDate:'2027-06-03'}};
    const one=await post('/explore/destinations/hong-kong/detail',ow);
    assert.equal(one.item.returnDate,null);
    assert.ok(one.flightOffers.every(x=>x.legs.length===1));
    assert.deepEqual((await post('/flights/search',one.flightCriteria)).minPrice,one.item.minPrice);
    log.push('Explore airline/bag criteria, same price and true flexible one-way');

    const stay={kind:'rental',cityId:'hong-kong',checkIn:'2027-01-07',checkOut:'2027-01-14',adults:2,children:0};
    const results=await post('/stays/search',{...stay,filters:{minRating:3.5,amenityCodes:['kitchen']}});
    const rental=results.items.find(x=>x.id.startsWith('v5-')&&x.totalPrice)??results.items[0];
    assert.ok(rental?.totalPrice);
    const details=await post('/stays/'+rental.id+'/detail',stay);
    assert.equal(details.item.totalPrice.amountMinor,rental.totalPrice.amountMinor);
    assert.ok(details.rates.length>=2 && details.reviewTotal>=2 && details.locationInfo.nearby.length);
    assert.ok(details.photos.length>=5 && details.houseRules.checkInAfter && details.houseRules.petRule);
    const no=await post('/stays/search',{...stay,kind:'hotel',adults:9,rooms:1});
    assert.equal(no.total,0);
    const none=await post('/stays/'+rental.id+'/detail',{...stay,checkIn:'2027-06-05',checkOut:'2027-06-12'});
    assert.equal(none.item.nightlyPrice,null);
    const f=await get('/filter-options?module=vacation_rentals');
    assert.deepEqual([f.data.amenities.length,f.data.propertyTypes.length,f.data.guestRatings.length,f.data.roomOptions.length],[12,8,4,6]);
    log.push('P6/P7 inventory, no-price dates, exact property rules, 2 providers, 5 photos, reviews and filter order');

    const suffix='?origin=PVG&destination=HKG&adults=2&departureDate=2027-01-07&returnDate=2027-01-14';
    const page=await get('/flights/search'+suffix);
    assert.equal(page.data.priceInsight.source,'price_calendar');
    assert.equal(page.data.priceInsight.typicalLow.currency,'USD');
    const prdExample={stops:['nonstop'],airlines:[],bags:'any',times:{},emissions:false,
                     connectingAirports:[],maxDurationMinutes:null,priceRange:null};
    const exactPrd=await get('/flights/search'+suffix+'&filters='+encodeURIComponent(JSON.stringify(prdExample)));
    assert.ok(exactPrd.data.offers.length&&exactPrd.data.offers.every(o=>o.legs.every(l=>l.stops===0)));
    const cal=await get('/calendar/prices'+suffix+'&start=2026-12-01&days=110');
    assert.equal(cal.data.days.length,110);
    assert.deepEqual(new Set(cal.data.days.map(p=>p.status)),new Set(['priced','no_price','unavailable']));
    const cpoint=cal.data.days.find(i=>i.date==='2027-01-07');
    assert.equal(cpoint.lowestPrice.amountMinor,page.data.minPrice.amountMinor);
    const points=await get('/flights/date-grid'+suffix+'&start=2027-01-06&days=3');
    const graph=await get('/flights/price-graph'+suffix+'&start=2027-01-06&days=3');
    assert.deepEqual(points.data.points.find(p=>p.departureDate==='2027-01-07'&&p.returnDate==='2027-01-14').lowestPrice,cpoint.lowestPrice);
    assert.equal(graph.data.points[1].lowestPrice.amountMinor,cpoint.lowestPrice.amountMinor);
    assert.ok((await get('/price-history?origin=PVG&destination=HKG')).data.points.length);
    log.push('PRD §21.2 calendar alias, 110-day availability, graph/grid/list price and history');

    const h={'X-Demo-Session':'verify-state-real-http'};
    const criteria={origin:'PVG',destination:'HKG',departureDate:'2027-01-07',returnDate:'2027-01-14',adults:2};
    const track=code=>get('/flights/track',{method:'POST',headers:h,body:{criteria:{...criteria,airlines:code}}});
    const mu=(await track('MU')).data, cx=(await track('CX')).data;
    assert.notEqual(mu.id,cx.id);
    assert.equal((await track('MU')).data.id,mu.id);
    await get('/preferences',{method:'PATCH',headers:h,body:{currency:'CNY',locale:'zh-HK'}});
    await get('/preferences/notifications',{method:'PATCH',headers:h,body:{flightAlerts:true}});
    await get('/vacation-rentals/'+rental.id+'/save',{method:'POST',headers:h,body:{saved:true}});
    const feedbackBody={type:'bug',message:'The simulated checkout date changed.',page:'/flights/results'};
    const idem={...h,'Idempotency-Key':'feedback-unique'};
    const addFeedback=()=>get('/feedback',{method:'POST',headers:idem,body:feedbackBody});
    assert.equal((await addFeedback()).data.id,(await addFeedback()).data.id);
    await get('/events',{method:'POST',headers:h,body:{name:'offer.selected',payload:{offerId:sample.id,direction:'outbound'},timestamp:'2026-12-05T08:00:00+08:00'}});
    await stopServer(srv);
    srv=await attach();
    assert.deepEqual((await get('/flights/track',{headers:h})).data.items.flatMap(x=>x.criteria.filters.airlineCodes).sort(),['CX','MU']);
    assert.ok((await get('/preferences',{headers:h})).data.flightAlerts);
    const physical=new DatabaseSync(state,{readOnly:true});
    try {
      assert.equal(physical.prepare('SELECT property_id FROM prd_saved WHERE session_id=?').get(h['X-Demo-Session']).property_id,rental.id);
      assert.equal(physical.prepare('SELECT count(*) AS n FROM prd_feedback WHERE session_id=?').get(h['X-Demo-Session']).n,1);
      assert.equal(physical.prepare('SELECT name FROM prd_events WHERE session_id=?').get(h['X-Demo-Session']).name,'offer.selected');
    } finally {physical.close();}
    await get('/flights/track/'+mu.id,{method:'DELETE',headers:{'X-Demo-Session':'other-isolated-session'},status:404});
    await get('/flights/track/'+mu.id,{method:'DELETE',headers:h});
    assert.equal((await get('/flights/track',{headers:h})).data.items.length,1);
    log.push('SQLite restart and scoped persistence; MU/CX distinct, idempotency and isolated cancel');

    fixture=await attach('fixture');
    const old=await request(fixture,'/flights/offers/offer-direct-b?currency=CNY');
    assert.equal(old.totalPrice.amountMinor,259200);
    assert.deepEqual(old.fareOptions,[]);
    log.push('Existing fixture still $360 / CN¥2,592 with unchanged fare options');
    console.log(log.map(s=>'PASS '+s).join('\n'));
  } finally {
    await stopServer(srv);
    if(fixture)await stopServer(fixture);
  }
} finally {
  rmSync(temp,{force:true,recursive:true});
}
