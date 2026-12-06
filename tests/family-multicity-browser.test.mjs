import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { isolatedDatabase } from './isolated-database.mjs';
import { visit,api,byButton } from './acceptance-support.mjs';

const fields=['children','infantsInSeat','infantsOnLap'];
const usd=amountMinor=>({currency:'USD',amountMinor});
const familyDeparture='2027-06-05';
const familyReturn='2027-06-12';
const familyDates='origin=PVG&destination=HKG&depart='+familyDeparture+'&returnDate='+familyReturn;
function samples(t) {
  const path=isolatedDatabase(t),db=new DatabaseSync(path);
  try {
    const read=(sql,...args)=>JSON.parse(db.prepare('SELECT dto_json FROM v1_offers WHERE profile=\'demo\' AND '+sql).get(...args).dto_json);
    const original=read('id=?','flt-PVG-HKG-06~2a');
    const onward=read("first_origin='PVG' AND first_destination='BKK' AND first_date='2027-02-12' AND adults=1");
    db.exec('PRAGMA foreign_keys=ON; BEGIN');
    function add(id,trip,legs,party,amount,fares=[]) {
      const dto={...original,id,legs,totalPrice:usd(amount),fareOptions:fares};
      const first=legs[0].segments[0];
      db.prepare('INSERT INTO v1_offers VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run('demo',id,trip,'economy',1,...party,first.origin.id,legs[0].segments.at(-1).destination.id,first.departAt.slice(0,10),legs.at(-1).segments[0].departAt.slice(0,10),amount,'USD',JSON.stringify(dto),'isolated course acceptance');
      legs.forEach((l,i)=>db.prepare('INSERT INTO v1_offer_legs VALUES (?,?,?,?)').run('demo',id,i,l.id));
    }
    const dateOffset=Date.parse(familyDeparture)-Date.parse(original.legs[0].segments[0].departAt.slice(0,10));
    const shiftDate=s=>new Date(Date.parse(s.slice(0,10))+dateOffset).toISOString().slice(0,10)+s.slice(10);
    const shifted=original.legs.map((l,i)=>{
      const id='accept-leg-'+i;
      db.prepare('INSERT INTO v1_legs VALUES (?,?,?,?)').run('demo',id,l.durationMinutes,l.stops);
      return {...l,id,segments:l.segments.map((s,j)=>{
        const seg={...s,id:id+'-'+j,departAt:shiftDate(s.departAt),arriveAt:shiftDate(s.arriveAt)};
        db.prepare('INSERT INTO v1_segments VALUES (?,?,?,?,?,?,?,?,?,?)').run('demo',seg.id,id,j,s.origin.id,s.destination.id,seg.departAt,seg.arriveAt,s.marketingAirlineCode,s.flightNumber);
        return seg;
      })};
    });
    const fares=[3,1,2].map(i=>({id:'fare-'+i,label:'Fare '+i,providerLabel:'Air desk '+i,totalPrice:usd(42500+i*100),
      carryOnIncluded:1,checkedBagsIncluded:i,refundable:i===3,changeFee:usd(1200),termsNote:'Test condition '+i}));
    fields.forEach((k,i)=>add('family-'+k,'round_trip',shifted,fields.map(field=>Number(k===field)),42600+i*1000,i===0?fares:[]));
    add('three-cities','multi_city',[original.legs[1],onward.legs[0]],[0,0,0],52000);
    db.exec('COMMIT');
    return path;
  } finally {db.close();}
}
test('A14 extra dates, three family combinations, whole-party fare terms and currency',async t=>{
  const path=samples(t);
  const {page,web}=await visit(t,'demo','/explore?'+familyDates,path);
  for(const [i,k] of fields.entries()) {
    await page.goto(web.url+'/explore?'+familyDates);
    await page.getByRole('button',{name:'1',exact:true}).click();
    const response=page.waitForResponse(r=>r.url().endsWith('/explore/search')&&r.request().postDataJSON().travellers[k]===1);
    const party=page.getByRole('group',{name:'Travellers'});
    await byButton(party,['Add children','Add infants in seat','Add infants on lap'][i]).click();
    await byButton(party,'Done').click();
    const reply=await response;
    assert.equal((await reply.json()).items.find(c=>c.destinationId==='hong-kong').minPrice.amountMinor,42600+i*1000);
    await page.getByRole('region',{name:'Destination results'}).getByRole('button',{name:/Hong Kong/}).waitFor();
  }
  await page.goto(web.url+'/flights?'+familyDates);
  await byButton(page,'Travellers').click();await byButton(page,'Add Children (Aged 2–11)').click();await byButton(page,'Done').click();
  const results=api(page,'/flights/search');await byButton(page,'Search').click();
  assert.equal((await (await results).json()).minPrice.amountMinor,42600);
  await byButton(page,'Flight details').click();await byButton(page,'Select flight').click();
  await byButton(page,'Flight details').click();await byButton(page,'Select flight').click();
  await page.getByText('Test condition 1',{exact:false}).waitFor();
  const provider=page.locator('.booking-provider').filter({has:page.getByText('Air desk 3',{exact:true})});
  const terms=provider.getByText('Test condition 3',{exact:true});
  await terms.waitFor();
  await provider.locator('summary').click();
  assert.equal(await terms.isVisible(),false);
  await provider.locator('summary').click();
  await terms.waitFor();
  await provider.getByText('Refundable',{exact:true}).waitFor();
  await provider.getByText('Change fee US$12',{exact:true}).waitFor();
  await byButton(page,'US$').click();await byButton(page,'Chinese Yuan CNY').click();
  await page.getByText(/Change fee CN¥86.40/).first().waitFor();
  assert.equal(await page.getByTestId('itinerary-total').innerText(),'CN¥3,067.20');
});
test('A15 three cities can be searched, selected, refreshed and edited without splitting the fare',async t=>{
  const path=samples(t);
  const {page}=await visit(t,'demo','/flights?origin=HKG&destination=PVG&depart=2027-01-14&returnDate=2027-02-12',path);
  await byButton(page,'Round trip').click();await byButton(page,'Multi-city').click();
  await page.getByLabel('To 2',{exact:true}).fill('BKK');
  await page.getByRole('option',{name:/\(BKK\)/}).click();
  const results=api(page,'/flights/search');await byButton(page,'Search').click();
  const res=await results,q=res.request().postDataJSON();
  assert.equal(q.tripType,'multi_city');assert.deepEqual(q.legs.map(l=>[l.origin.id,l.destination.id,l.departDate]),[['HKG','PVG','2027-01-14'],['PVG','BKK','2027-02-12']]);
  assert.equal((await res.json()).minPrice.amountMinor,52000);
  await byButton(page,'Select flight').click();await page.reload();
  await page.getByText(/Flight 2 ·/).waitFor();assert.equal(await page.getByTestId('itinerary-total').innerText(),'US$520');
  await page.getByRole('link',{name:'Edit search'}).click();assert.equal(await page.getByLabel('To 2',{exact:true}).inputValue(),'BKK');
});
