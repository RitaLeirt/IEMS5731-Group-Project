import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { start } from '../../../scripts/start.mjs';
import { launchBrowser } from '../../../tests/browser-support.mjs';

const database=process.argv[2];
if (!database) throw new Error('Pass the V6 database filename.');
const db=new DatabaseSync(database,{readOnly:true});
const app=await start({port:0,source:'sqlite',profile:'demo',dbPath:database});
let browser;

async function post(path, body) {
  const response=await fetch(app.url+'/api/v1'+path,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  });
  assert.equal(response.status,200,path);
  return response.json();
}

const quote={
  origin:{kind:'airport',id:'PVG'},destination:{kind:'city',id:'hong-kong'},
  dates:{mode:'fixed',departDate:'2027-01-07',returnDate:'2027-01-14'},
  travellers:{adults:2,children:0,infantsInSeat:0,infantsOnLap:0},cabin:'economy'
};
const region='/explore/destinations/hong-kong/detail';
const getCount=sql=>Object.values(db.prepare(sql).get())[0];

try {
  assert.equal(getCount('PRAGMA integrity_check'),'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  const catalogue=db.prepare('SELECT * FROM airline_logo_catalog ORDER BY slot').all();
  const expected=new Map(db.prepare('SELECT carrier_id,asset_path FROM carrier_logos').all().map(
    row=>[row.carrier_id,row.asset_path]
  ));
  const photos=db.prepare('SELECT * FROM hotel_photo_assets ORDER BY photo_id').all();
  assert.equal(catalogue.length,177);
  assert.equal(new Set(catalogue.map(row=>row.name)).size,176);
  assert.equal(catalogue.filter(row=>row.asset_origin==='user_screenshot').length,176);
  assert.equal(catalogue.find(row=>row.slot===59).asset_origin,'official_fallback');
  assert.equal(expected.get('BA'),catalogue.find(row=>row.slot===10).asset_path);
  assert.ok(!expected.has('CO') && !expected.has('AB'));
  assert.equal(photos.length,2);
  const allocation=db.prepare(`SELECT h.photo_id,count(*) AS count
    FROM explore_stay_photos h JOIN stays s USING(stay_id)
    WHERE s.stay_type='hotel' GROUP BY h.photo_id ORDER BY h.photo_id`).all();
  assert.equal(allocation.length,2);
  assert.equal(allocation.reduce((sum,row)=>sum+row.count,0),getCount("SELECT count(*) FROM stays WHERE stay_type='hotel'"));
  assert.equal(getCount('SELECT count(*) FROM explore_stay_photos'),allocation.reduce((sum,row)=>sum+row.count,0));

  const detail=await post(region,quote);
  const codes=[...new Set(detail.flightOffers.map(offer=>offer.legs[0].segments[0].marketingAirlineCode))];
  assert.deepEqual(detail.carriers.map(c=>c.code),codes);
  assert.ok(detail.carriers.some(c=>c.logoUrl));
  for (const carrier of detail.carriers) {
    assert.ok(carrier.name);
    assert.equal(carrier.logoUrl,expected.get(carrier.code)??null);
  }
  const carrierWithoutLogo=await post(region,{...quote,filters:{airlineCodes:['MU']}});
  assert.ok(carrierWithoutLogo.carriers.some(c=>c.code==='MU' && c.logoUrl===null));
  const stayQuery={cityId:'hong-kong',kind:'hotel',checkIn:detail.item.departDate,
    checkOut:detail.item.returnDate,adults:2,children:0,pageSize:3};
  const hotels=await post('/stays/search',stayQuery);
  assert.equal(hotels.total,detail.stayTotals.hotel);
  assert.deepEqual(detail.stays.filter(s=>s.kind==='hotel'),hotels.items);
  assert.ok(detail.stays.filter(s=>s.kind==='rental').every(s=>s.previewPhoto===null));
  const hotel=hotels.items[0];
  assert.equal(hotel.previewPhoto.url,hotel.coverImageUrl);
  assert.equal(hotel.previewPhoto.isIllustrative,true);
  assert.equal((await post('/stays/search',{...stayQuery,currency:'TWD',adults:1})).items[0].coverImageUrl,hotel.coverImageUrl);
  const lodging=await post('/stays/'+encodeURIComponent(hotel.id)+'/detail',stayQuery);
  assert.equal(lodging.item.coverImageUrl,hotel.coverImageUrl);
  assert.equal(lodging.photos[0].url,hotel.coverImageUrl);
  assert.equal(lodging.photos[0].isIllustrative,true);
  for (const link of [hotel.previewPhoto.sourceUrl,hotel.previewPhoto.licenseUrl]) {
    const response=await fetch(new URL(link,app.url));
    assert.equal(response.status,200);
    assert.match(await response.text(),/photo credits/i);
  }
  console.log('SQLite and HTTP:',JSON.stringify({logoFiles:catalogue.length,carrierLookups:expected.size,allocation,preview:hotel.id,
    names:detail.carriers.map(({code,name,logoUrl})=>[code,name,!!logoUrl])}));

  browser=await launchBrowser();
  const page=await browser.newPage();
  await page.goto(app.url+'/explore?mode=fixed&origin=PVG&selected=hong-kong&depart=2027-01-07&returnDate=2027-01-14&adults=2');
  await page.locator('.atlas-airline-logo').first().waitFor();
  const missing=await page.evaluate(async (paths)=>{
    return (await Promise.all(paths.map(async path=>{
      const img=new Image();
      img.src=path;
      try {
        await img.decode();
        return img.naturalWidth ? null : path;
      } catch {
        return path;
      }
    }))).filter(Boolean);
  },[...catalogue.map(row=>row.asset_path),...photos.map(row=>row.asset_path)]);
  assert.deepEqual(missing,[]);
  const preview=page.locator('.atlas-stay-preview').filter({hasText:hotel.name}).first();
  await preview.waitFor();
  assert.equal(await preview.locator('img').getAttribute('src'),hotel.coverImageUrl);
  assert.match(await preview.innerText(),/Demo photo/);
  const hotelList=await page.getByRole('link',{name:'View hotels',exact:true}).getAttribute('href');
  await page.goto(new URL(hotelList,app.url).href);
  const card=page.locator('.stay-card').filter({hasText:hotel.name}).first();
  await card.waitFor();
  assert.equal(await card.locator('img').getAttribute('src'),hotel.coverImageUrl);
  assert.match(await card.innerText(),/Demo photo/);
  await card.getByRole('heading').getByRole('link').click();
  await page.locator('.stay-demo-photo img').waitFor();
  assert.equal(await page.locator('.stay-demo-photo img').getAttribute('src'),hotel.coverImageUrl);
  await page.getByRole('tab',{name:'Photos',exact:true}).click();
  const gallery=page.getByRole('tabpanel').locator('img').first();
  await gallery.waitFor();
  assert.equal(await gallery.getAttribute('src'),hotel.coverImageUrl);
  await gallery.click();
  const dialog=page.getByRole('dialog',{name:'Property photo'});
  await dialog.waitFor();
  assert.equal(await dialog.locator('img').getAttribute('src'),hotel.coverImageUrl);
  console.log('Chrome decoded 177 logos and two photos; Explore → Hotels → detail → gallery matched the same photo.');
} finally {
  await browser?.close();
  await app.close();
  db.close();
}
