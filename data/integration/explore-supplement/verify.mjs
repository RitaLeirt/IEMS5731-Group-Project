import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { constants, copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createApi } from '../../../backend/server.mjs';
import { convertMoney } from '../../../backend/flight-search.mjs';
import { httpsUrl } from '../../../backend/explore-supplement.mjs';

const [database,oldDatabase]=process.argv.slice(2);
if (!database || !oldDatabase) throw new Error('Supply the supplemented and clean V5 SQLite databases.');
const db=new DatabaseSync(database,{readOnly:true});
const serverFor=async(dbPath)=>{
  const server=createServer(createApi({source:'sqlite',profile:'demo',dbPath}));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return server;
};
const current=await serverFor(database);
const old=await serverFor(oldDatabase);
const airports=id=>({kind:'airport',id});
const city=id=>({kind:'city',id});
const travellers={adults:2,children:0,infantsInSeat:0,infantsOnLap:0};
const explore={
  origin:airports('PVG'),destination:city('hong-kong'),travellers,cabin:'economy',currency:'USD',
  dates:{mode:'fixed',departDate:'2027-01-07',returnDate:'2027-01-14'}
};
const query={tripType:'round_trip',legs:[
  {origin:airports('PVG'),destination:airports('HKG'),departDate:'2027-01-07'},
  {origin:airports('HKG'),destination:airports('PVG'),departDate:'2027-01-14'}
],cabin:'economy',travellers,pageSize:1};
const dates={observedFrom:'2026-11-22',observedTo:'2026-12-04'};
const stayPath='/explore/destinations/hong-kong/detail';
const historyPath='/flights/price-history';

async function post(path,body,{server=current,status=200}={}) {
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1'+path,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  const output=await response.json();
  assert.equal(response.status,status,JSON.stringify(output));
  return output;
}

function scalar(sql,...args) {
  return Object.values(db.prepare(sql).get(...args))[0];
}

async function testBookingPage(url,expected) {
  const dir=mkdtempSync(join(tmpdir(),'explore-booking-tls-'));
  let child;
  try {
    const cert=join(dir,'cert.pem'), key=join(dir,'key.pem'), config=join(dir,'openssl.cnf');
    writeFileSync(config,`[req]
distinguished_name=dn
x509_extensions=ext
prompt=no
[dn]
CN=127.0.0.1
[ext]
subjectAltName=IP:127.0.0.1
`);
    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1',
      '-config',config,'-keyout',key,'-out',cert],{stdio:'ignore'});
    child=spawn(process.execPath,[fileURLToPath(new URL('./booking-demo.mjs',import.meta.url)),database,cert,key],{
      env:{...process.env,BOOKING_DEMO_PORT:'0'},stdio:['ignore','pipe','inherit']
    });
    const [line]=await Promise.race([once(child.stdout,'data'),once(child,'exit').then(([code])=>{throw new Error('Booking demo exited '+code);})]);
    const port=Number(line.toString().match(/port (\d+)/)?.[1]);
    assert.ok(port>0);
    const local=new URL(url);
    local.port=String(port);
    const html=execFileSync('curl',['--silent','--show-error','--fail','--cacert',cert,local.href],{encoding:'utf8'});
    const property=expected.property_name.replace(/[&<>"']/g,char=>({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[char]));
    for (const value of ['Simulated offer.',property,expected.provider_label,expected.check_in,expected.check_out,expected.id]) {
      assert.ok(html.includes(value),value);
    }
  } finally {
    if (child && child.exitCode===null) {
      child.kill();
      await once(child,'exit');
    }
    rmSync(dir,{recursive:true,force:true});
  }
}

try {
  assert.equal(scalar('PRAGMA integrity_check'),'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  const counts={
    faqs:scalar('SELECT count(*) FROM destination_faqs'),
    faqDestinations:scalar('SELECT count(DISTINCT destination_id) FROM destination_faqs'),
    faqSources:scalar('SELECT count(*) FROM destination_faq_sources'),
    monthly:scalar('SELECT count(*) FROM destination_months'),
    apiTemperature:scalar('SELECT count(*) FROM destination_months WHERE weather_observations IS NOT NULL'),
    simulatedPopularity:scalar('SELECT count(*) FROM destination_months WHERE popularity_is_simulated=1 AND popularity IS NOT NULL'),
    priceHistory:scalar('SELECT count(*) FROM flight_price_history'),
    historyKeys:scalar('SELECT count(*) FROM flight_price_history_queries'),
    bookingHotels:scalar("SELECT count(*) FROM stay_rate_booking_links b JOIN stays s USING(stay_id) WHERE stay_type='hotel'"),
    bookingRentals:scalar("SELECT count(*) FROM stay_rate_booking_links b JOIN stays s USING(stay_id) WHERE stay_type='vacation_rental'")
  };
  for (const key of ['faqs','monthly','simulatedPopularity','priceHistory','bookingHotels','bookingRentals']) {
    assert.ok(counts[key]>=10001,key);
  }
  assert.equal(counts.apiTemperature,counts.monthly);
  assert.equal(counts.monthly,12*scalar('SELECT count(*) FROM destinations'));
  assert.equal(counts.faqs,scalar("SELECT count(*) FROM (SELECT destination_id,position FROM destination_faqs GROUP BY 1,2)"));
  assert.equal(scalar(`SELECT COUNT(*) FROM stay_rate_booking_links b LEFT JOIN integration_stay_rates r
      ON r.id=b.rate_id AND r.stay_id=b.stay_id AND r.provider_label=b.provider_label
      AND r.check_in=b.check_in AND r.check_out=b.check_out WHERE r.id IS NULL`),0);
  assert.equal(scalar("SELECT count(*) FROM destination_months WHERE avg_low_c>avg_high_c OR popularity NOT IN ('low','moderate','high')"),0);
  assert.equal(scalar(`SELECT count(*) FROM flight_price_history h JOIN flight_price_history_queries q USING(search_key)
    WHERE observed_on>=json_extract(criteria_json,'$.legs[0].departDate')`),0);
  console.log('SQLite integrity, references and counts',JSON.stringify(counts));

  const detail=await post(stayPath,explore);
  assert.ok(detail.faqs.length>=11);
  assert.equal(detail.faqs[0].id,'demo-faq:hong-kong:star-ferry');
  assert.ok(detail.faqs.every(f=>f.isSimulated && !/[<>]/.test(f.question+f.answer)));
  assert.ok(detail.faqs.some(f=>f.source?.url.startsWith('https://')));
  assert.ok(detail.faqs.some(f=>!Object.hasOwn(f,'source')));
  for (const variant of [
    {currency:'TWD'},
    {travellers:{...travellers,adults:1}},
    {dates:{mode:'fixed',departDate:'2026-12-11',returnDate:'2026-12-18'}}
  ]) {
    assert.deepEqual((await post(stayPath,{...explore,...variant})).faqs,detail.faqs);
  }
  assert.deepEqual((await post(stayPath,explore,{server:old})).faqs,[]);
  console.log('DB03 passed: stable FAQ order across fixed dates, party and currency; optional sources and old DB.');

  for (const params of [
    {},
    {currency:'CNY',travellers:{...travellers,adults:1},dates:{mode:'fixed',departDate:'2026-12-11',returnDate:'2026-12-18'}}
  ]) {
    const result=await post(stayPath,{...explore,...params});
    for (const kind of ['hotel','rental']) {
      const search={kind,cityId:'hong-kong',checkIn:result.item.departDate,checkOut:result.item.returnDate,
        adults:params.travellers?.adults??travellers.adults,children:0,currency:params.currency??'USD'};
      const preview=result.stays.filter(stay=>stay.kind===kind);
      const [list,page2]=await Promise.all([post('/stays/search',{...search,pageSize:3}),post('/stays/search',{...search,page:2,pageSize:1})]);
      assert.ok(list.total>3,kind);
      assert.equal(result.stayTotals[kind],list.total);
      assert.equal(result.stayTotals[kind],page2.total);
      assert.deepEqual(preview,list.items);
    }
  }
  const one=await post(stayPath,{...explore,tripType:'one_way',dates:{mode:'flexible',startDate:'2026-12-05',endDate:'2027-06-03'}});
  assert.deepEqual(one.stayTotals,{hotel:0,rental:0});
  assert.deepEqual(one.stays,[]);
  console.log('DB04 passed: hotel and rental counts equal unpaginated search, with three matching previews each.');

  const months=db.prepare('SELECT * FROM destination_months WHERE destination_id=? ORDER BY month').all('hong-kong');
  assert.equal(months.length,12);
  for (const [i,record] of months.entries()) {
    const item=detail.visitMonths[i];
    assert.equal(item.month,record.month);
    assert.equal(item.lowC,record.avg_low_c);
    assert.equal(item.highC,record.avg_high_c);
    assert.equal(item.popularity,{low:1,moderate:3,high:5}[record.popularity]??null);
    assert.ok(record.weather_source_url.startsWith('https://'));
  }
  console.log('DB05 passed: twelve stored Celsius values and exact popularity mapping.');

  const load=(search,range=dates,options)=>post(historyPath,{search,...range},options);
  const history=await load(query);
  assert.ok(history.points.length>3);
  assert.ok(!history.points.some(x=>x.observedOn==='2026-12-01'));
  assert.deepEqual(history.points.map(x=>x.observedOn),history.points.map(x=>x.observedOn).sort());
  assert.equal(new Set(history.points.map(x=>x.observedOn)).size,history.points.length);
  assert.ok(history.points.every(x=>x.isSimulated));
  assert.deepEqual(history.points.at(-1).minPrice,(await post('/flights/search',query)).minPrice);
  const filtered={...query,filters:{airlineCodes:['MU','CX']}};
  const filteredHistory=await load(filtered);
  assert.ok(filteredHistory.points.length>0);
  const converted=await load({...filtered,currency:'CNY',sort:'cheapest',page:2,pageSize:2,filters:{airlineCodes:['CX','MU','MU']}});
  assert.deepEqual(converted.points,filteredHistory.points.map(x=>({...x,minPrice:convertMoney(x.minPrice,'CNY')})));
  const direct=await load({...query,filters:{stops:['nonstop']}});
  assert.ok(direct.points.length>0);
  assert.deepEqual(await load({...query,filters:{stops:['0','nonstop']}}),direct);
  assert.deepEqual(await load({...query,filters:{stops:['2+']}}),{points:[]});
  const oneWay=db.prepare(`SELECT criteria_json FROM flight_price_history_queries
    WHERE json_extract(criteria_json,'$.tripType')='one_way' ORDER BY search_key LIMIT 1`).get();
  assert.ok((await load(JSON.parse(oneWay.criteria_json))).points.length>0);
  const capped={...query,filters:{maxPrice:{amountMinor:150000,currency:'USD'}}};
  const amount=await load(capped);
  assert.ok(amount.points.length>0 && amount.points.every(x=>x.minPrice.amountMinor<=150000));
  assert.deepEqual((await load({...capped,currency:'TWD'})).points,amount.points.map(x=>({...x,minPrice:convertMoney(x.minPrice,'TWD')})));
  for (const variant of [
    {...query,filters:{maxPrice:{amountMinor:150001,currency:'USD'}}},
    {...query,legs:query.legs.map((leg,i)=>({...leg,departDate:i?'2029-01-08':'2029-01-01'}))},
    {...query,travellers:{...travellers,adults:8}},
    {...query,cabin:'first'}
  ]) assert.deepEqual(await load(variant),{points:[]});
  assert.deepEqual(await load(query,{observedFrom:'2026-09-06',observedTo:'2026-12-04'}),history);
  await load(query,{observedFrom:'2026-09-05',observedTo:'2026-12-04'},{status:400});
  await load(query,{observedFrom:'2026-02-30',observedTo:'2026-12-04'},{status:400});
  await load({...query,stage:'return',selectedOutboundId:'sample'},dates,{status:400});
  await load({...query,tripType:'multi_city'},dates,{status:400});
  assert.deepEqual(await load(query,dates,{server:old}),{points:[]});
  console.log('DB06 passed: fixed criteria, full-party total, 90-day limits, sparse dates, currency and legacy isolation.');

  for (const kind of ['hotel','vacation_rental']) {
    const match=db.prepare(`SELECT b.*,r.id,COALESCE(p.name,s.demo_name_en,s.stay_id) property_name
      FROM stay_rate_booking_links b JOIN integration_stay_rates r ON r.id=b.rate_id
      JOIN stays s ON s.stay_id=b.stay_id LEFT JOIN open_stay_properties p USING(property_id)
      WHERE s.destination_id='hong-kong' AND s.stay_type=?
      ORDER BY b.check_in,b.rate_id LIMIT 1`).get(kind);
    assert.ok(match);
    const search={kind:kind==='hotel'?'hotel':'rental',cityId:'hong-kong',checkIn:match.check_in,
      checkOut:match.check_out,adults:1,children:0};
    const apiPath='/stays/'+encodeURIComponent(match.stay_id)+'/detail';
    const result=await post(apiPath,search);
    assert.equal(result.rates.find(rate=>rate.id===match.id)?.bookingUrl,match.booking_url);
    assert.ok((await post(apiPath,search,{server:old})).rates.every(r=>!Object.hasOwn(r,'bookingUrl')));
    const changed=await post(apiPath,{...search,checkIn:'2028-01-01',checkOut:'2028-01-03'});
    assert.deepEqual(changed.rates,[]);
    await testBookingPage(match.booking_url,match);
  }
  for (const invalid of ['http://example.com/','https://user:pass@example.com/','javascript:alert(1)','https://example.com/\n']) {
    assert.equal(httpsUrl(invalid),undefined);
  }
  console.log('DB07 passed: exact hotel/rental rate, stale dates, omitted link and local TLS demo receipt.');

  const scratch=mkdtempSync(join(tmpdir(),'explore-optional-sqlite-'));
  let optional;
  try {
    const path=join(scratch,'db.sqlite');
    copyFileSync(database,path,constants.COPYFILE_FICLONE);
    const writer=new DatabaseSync(path);
    let rate;
    try {
      writer.exec('PRAGMA foreign_keys=ON');
      assert.throws(()=>writer.exec(`INSERT INTO flight_price_history
        SELECT * FROM flight_price_history LIMIT 1`),/UNIQUE/);
      rate=writer.prepare(`SELECT b.* FROM stay_rate_booking_links b JOIN stays s USING(stay_id)
        WHERE s.destination_id='hong-kong' AND s.stay_type='hotel' ORDER BY b.rate_id LIMIT 1`).get();
      assert.throws(()=>writer.prepare('UPDATE stay_rate_booking_links SET provider_label=? WHERE rate_id=?')
        .run('Different provider',rate.rate_id),/must match its stay rate/);
      writer.prepare('UPDATE stay_rate_booking_links SET booking_url=? WHERE rate_id=?')
        .run('https://user:pass@127.0.0.1:8443/demo-booking/credential-test',rate.rate_id);
      writer.exec(`UPDATE destination_months SET popularity=NULL,season=NULL
        WHERE destination_id='hong-kong' AND month=1;
        DROP TABLE destination_faq_sources`);
    } finally {
      writer.close();
    }
    optional=await serverFor(path);
    const unknown=await post(stayPath,explore,{server:optional});
    assert.equal(unknown.visitMonths[0].popularity,null);
    assert.deepEqual(unknown.faqs,detail.faqs.map(({source,...item})=>item));
    const property=await post('/stays/'+encodeURIComponent(rate.stay_id)+'/detail',{
      kind:'hotel',cityId:'hong-kong',checkIn:rate.check_in,checkOut:rate.check_out,adults:1,children:0
    },{server:optional});
    const quote=property.rates.find(({id})=>id===rate.rate_id);
    assert.ok(quote && !Object.hasOwn(quote,'bookingUrl'));
    console.log('Negative checks passed: duplicate observation, rate ownership, missing FAQ source table, unknown heat and unsafe URL.');
  } finally {
    if (optional) await new Promise(resolve=>optional.close(resolve));
    rmSync(scratch,{recursive:true,force:true});
  }
} finally {
  db.close();
  await Promise.all([current,old].map(server=>new Promise(resolve=>server.close(resolve))));
}
