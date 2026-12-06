import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {isolatedDatabase as copy} from './isolated-database.mjs';
import { visit,api,byButton } from './acceptance-support.mjs';
const id='stay-hong-kong-hotel-1', from='2027-01-07',to='2027-01-14';
function lodging(path) {
  const db=new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys=ON; BEGIN');
    db.prepare('DELETE FROM stay_review_topics WHERE review_id IN (SELECT id FROM stay_reviews WHERE stay_id=?)').run(id);
    db.prepare('DELETE FROM stay_reviews WHERE stay_id=?').run(id);
    db.prepare('DELETE FROM stay_photos WHERE stay_id=?').run(id);
    db.prepare('DELETE FROM stay_provider_rates WHERE stay_id=? AND check_in=? AND check_out=?').run(id,from,to);
    db.prepare('INSERT INTO stay_amenities VALUES (?,?)').run(id,'pool');
    db.prepare('INSERT INTO stay_amenities VALUES (?,?)').run(id,'sauna');
    db.prepare('UPDATE stay_profiles SET hotel_class=2,description=? WHERE stay_id=?').run('Courtyard property',id);
    for(let i=1;i<=6;i++) {
      db.prepare('INSERT INTO stay_reviews(id,stay_id,position,score,body,source_label) VALUES (?,?,?,?,?,?)').run('r'+i,id,i,4,'Guest narrative '+i,'Course guest');
      db.prepare('INSERT INTO stay_review_topics VALUES (?,?)').run('r'+i,i===6?'transport':'comfort');
    }
    const image='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="green"/></svg>');
    db.prepare('INSERT INTO stay_photos VALUES (?,?,?,?,?,?)').run('p1',id,1,image,'Courtyard entrance','exterior');
    for(const [provider,minor] of [['Provider A',5100],['Provider B',4800]]) db.prepare('INSERT INTO stay_provider_rates(id,stay_id,check_in,check_out,max_rooms,max_guests,nightly_amount_minor,currency,provider_label,cancellable) VALUES (?,?,?,?,?,?,?,?,?,?)').run(provider,id,from,to,2,2,minor,'USD',provider,1);
    db.exec('COMMIT');
    return db.prepare('SELECT min(nightly_amount_minor)*7 AS amount FROM stay_provider_rates WHERE stay_id=? AND check_in=? AND check_out=? AND max_guests>=1 AND max_rooms>=1').get(id,from,to).amount;
  } finally {db.close();}
}
test('A10 A11 stored amenities, reviews, photos, same-date providers and inventory removal',async t=>{
  const path=copy(t), expected=lodging(path);
  const {page}=await visit(t,'demo','/hotels?cityId=hong-kong',path);
  const filtered=page.waitForResponse(r=>r.url().endsWith('/stays/search')&&r.request().postDataJSON().filters.amenityCodes?.includes('pool'));
  await byButton(page,'Pool').click();
  const res=await filtered;
  assert.deepEqual(res.request().postDataJSON().filters.amenityCodes,['pool']);
  const item=(await res.json()).items.find(x=>x.id===id);
  assert.ok(item,'stored pool amenity must make hotel 1 visible');
  assert.equal(item.totalPrice.amountMinor,expected);assert.equal(item.hotelClass,2);
  const detail=api(page,'/'+id+'/detail');
  await page.getByRole('article',{name:item.name,exact:true}).getByRole('link',{name:'View prices'}).click();
  const payload=await (await detail).json();
  assert.equal(payload.reviewTotal,6);assert.notEqual(payload.item.reviewCount,6);
  assert.equal(payload.reviews.length,5);assert.deepEqual(payload.rates.map(r=>r.totalPrice.amountMinor),[expected,35700]);
  await page.getByText('Provider B',{exact:true}).waitFor();
  await page.getByRole('tab',{name:'Reviews'}).click();
  await page.getByText(/Guest narrative 1/).waitFor();
  const more=page.waitForResponse(r=>r.url().includes('/reviews?')&&r.url().includes('page=2'));
  await byButton(page,'More reviews').click();assert.equal((await (await more).json()).items[0].id,'r6');
  await page.getByLabel('Review topic').fill('transport');await page.getByText(/Guest narrative 6/).waitFor();
  assert.equal(await page.getByText(/Guest narrative 1/).count(),0);
  await page.getByRole('tab',{name:'Photos'}).click();
  await byButton(page,'Open Courtyard entrance').click();
  const img=page.getByRole('dialog').getByRole('img',{name:'Courtyard entrance'});
  assert.ok(await img.evaluate(async e=>{await e.decode();return e.naturalWidth>0;}));
  await page.keyboard.press('Escape');
  await page.getByRole('tab',{name:'Prices'}).click();
  const empty=api(page,'/'+id+'/detail');await page.getByLabel('Check-out',{exact:true}).fill('2027-01-22');
  assert.deepEqual((await (await empty).json()).rates,[]);
  await page.getByText('No rates available for these dates and guests.').waitFor();
  assert.equal(await page.getByText('Provider B',{exact:true}).count(),0);
  assert.equal(await page.getByTestId('stay-total').count(),0);
});
test('A10 supplied detail rows reach the property page independently of amenity filtering',async t=>{
  const path=copy(t);lodging(path);
  const {web,page}=await visit(t,'demo','/hotels',path);
  const detail=api(page,'/'+id+'/detail');
  await page.goto(web.url+'/hotels/'+id+'?cityId=hong-kong&tab=Prices');
  const data=await (await detail).json();
  assert.deepEqual([data.reviewTotal,data.rates.length],[6,2]);
  assert.deepEqual(data.photos.map(p=>p.id),['preview:'+id,'p1']);
  assert.equal(data.photos[0].url,data.item.previewPhoto.url);
  assert.equal(data.photos[1].alt,'Courtyard entrance');
  await page.getByText('Provider A',{exact:true}).waitFor();
});

test('A11 newly delivered amenity and class become selectable from the hotel filters',async t=>{
  const path=copy(t);lodging(path);
  const {page}=await visit(t,'demo','/hotels?cityId=hong-kong',path);
  await byButton(page,'Sauna').click();
  const filtered=page.waitForResponse(r=>r.url().endsWith('/stays/search')&&r.request().postDataJSON().filters.hotelClasses?.includes(2));
  await byButton(page,'2 stars').click();
  const res=await filtered;
  assert.deepEqual(res.request().postDataJSON().filters.amenityCodes,['sauna']);
  assert.deepEqual((await res.json()).items.map(x=>x.id),[id]);
  await page.getByRole('article',{name:'GOODRICH HOTEL',exact:true}).waitFor();
});
