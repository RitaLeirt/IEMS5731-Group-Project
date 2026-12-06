import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { defaultDatabase } from '../backend/prepare-db.mjs';
import {visit,byButton,displayFare} from './acceptance-support.mjs';

const dates='cityId=hong-kong&depart=2027-01-07&returnDate=2027-01-14&source=explore';
for(const route of ['hotels','vacation-rentals']){
  test(route+' map fits its viewport and adjacent price markers open their own IDs',async t=>{
    const {page,web}=await visit(t,'demo','/'+route+'?'+dates);
    for(const width of [390,440,1440]){
      const height=width===1440?900:844;
      await page.setViewportSize({width,height});
      const search=page.waitForResponse(r=>r.url().endsWith('/stays/search'));
      await page.goto(web.url+'/'+route+'?'+dates);
      const {items}=await (await search).json();
      assert.ok(items.length>=2);
      const nearby=items.slice(1).sort((a,b)=>distance(a)-distance(b))[0];
      function distance(item){return Math.hypot(item.location.lat-items[0].location.lat,item.location.lng-items[0].location.lng);}
      for(const [index,item] of [items[0],nearby].entries()){
        const map=page.locator('.stays-layout > .stay-map');
        await map.locator('.geo-marker').first().waitFor();
        if(width<500){
          await page.mouse.move(100,220);
          await page.mouse.wheel(0,9000);
          await page.waitForFunction(()=>{
            const r=document.querySelector('.stays-layout > .stay-map').getBoundingClientRect();
            return r.y>=0 && r.bottom<=innerHeight+1;
          },null,{timeout:4500});
        }
        const rect=await map.boundingBox();
        assert.ok(rect && Math.abs(rect.height-(width===1440?height-64:360))<=1);
        assert.ok(rect.y>=0 && rect.y+rect.height<=height+1);
        if(index===0){
          await byButton(map,'View larger map').click();
          await byButton(map,'View smaller map').waitFor();
          assert.equal(await map.evaluate(e=>document.fullscreenElement===e),true);
          await byButton(map,'View smaller map').click();
          await byButton(map,'Zoom in').click();
          await byButton(map,'Recenter').click();
        }
        // At regional zoom the property's label or pin originally intercepted another property's click.
        await byButton(map,'Zoom out').click();
        const pin=map.getByRole('button',{name:item.name+', '+displayFare(item.nightlyPrice),exact:true});
        const detail=page.waitForResponse(r=>r.url().includes('/stays/'+encodeURIComponent(item.id)+'/detail'));
        await pin.click();
        assert.equal((await (await detail).json()).item.id,item.id);
        await page.getByRole('tablist',{name:'Property sections'}).waitFor();
        assert.equal(new URL(page.url()).pathname,'/'+route+'/'+encodeURIComponent(item.id));
        await page.goBack();
        await page.locator('.stays-layout').waitFor();
      }
    }
  });
}
test('Explore keeps the map switch behind the open mobile filter and restores it on close',async t=>{
  const {page,web}=await visit(t,'demo','/explore?'+dates);
  for(const width of [390,440]){
    await page.setViewportSize({width,height:844});
    await page.goto(web.url+'/explore?'+dates);
    await byButton(page,'All filters').click();
    const panel=page.getByRole('dialog',{name:'Filters'});
    assert.ok(await panel.evaluate((e,x)=>e.contains(document.elementFromPoint(x,805)),width/2));
    await page.mouse.click(width/2,805);
    assert.ok(await panel.isVisible());
    await panel.getByRole('radio',{name:'Nonstop only'}).check();
    await byButton(panel,'Add carry-on bag').click();
    await byButton(panel,'Close filters').click();
    const params=new URL(page.url()).searchParams;
    assert.equal(params.get('maxStops'),'0');
    assert.equal(params.get('minCarryOn'),'1');
    await byButton(page,'Show map').click();
    await byButton(page,'Show destinations').click();
    await page.getByRole('region',{name:'Destination results'}).waitFor();
  }
});

test('Hotel cards use the assigned cover before a shared illustration and keep the gallery intact',async t=>{
  const db=new DatabaseSync(defaultDatabase,{readOnly:true});
  t.after(()=>db.close());
  const {page}=await visit(t,'demo','/hotels?'+dates);
  const pending=page.waitForResponse(r=>r.url().endsWith('/stays/search'));
  await page.reload();
  const {items}=await (await pending).json();
  assert.ok(items.length>1);
  const mapped=db.prepare('SELECT h.asset_path AS url,h.is_illustrative AS shared FROM explore_stay_photos x JOIN hotel_photo_assets h USING(photo_id) WHERE x.stay_id=?');
  const own=db.prepare('SELECT id,url FROM stay_photos WHERE stay_id=? ORDER BY position,id');
  const covers=new Set();
  for(const item of items){
    const primary=mapped.get(item.id),photos=own.all(item.id);
    const expected=primary && !primary.shared ? primary.url : photos[0]?.url ?? primary?.url;
    assert.equal(item.coverImageUrl,expected,item.id);
    const image=page.getByRole('article',{name:item.name,exact:true}).locator('.stay-card-media img');
    await image.waitFor();
    assert.equal(await image.getAttribute('src'),expected);
    covers.add(expected);
  }
  assert.ok(covers.size>items.length/2);
  const sample=items.find(i=>mapped.get(i.id)?.shared && own.all(i.id).length);
  assert.ok(sample);
  const detail=page.waitForResponse(r=>r.url().includes('/stays/'+sample.id+'/detail'));
  await page.getByRole('article',{name:sample.name,exact:true}).getByRole('heading').getByRole('link').click();
  const result=await (await detail).json();
  const preview=mapped.get(sample.id).url;
  assert.deepEqual(result.photos.map(p=>p.url),[preview,...own.all(sample.id).map(p=>p.url).filter(u=>u!==preview && u.startsWith('/travel-media/stays/'))]);
  await page.getByRole('tab',{name:'Photos'}).click();
  assert.equal(await page.getByRole('tabpanel').first().locator('img').count(),result.photos.length);
});

test('Hotel Overview shows stored prices, location, reviews and property details in both views',async t=>{
  const {page,web}=await visit(t,'demo','/hotels');
  const name='GOODRICH HOTEL';
  const card=page.getByRole('article',{name,exact:true});
  const detailPath='/stays/stay-hong-kong-hotel-1/detail';
  const reply=page.waitForResponse(r=>r.url().endsWith(detailPath));
  await card.getByRole('heading').getByRole('link').click();
  const detail=await (await reply).json();
  assert.equal(new URL(page.url()).searchParams.get('view'),'property');
  const summary=page.getByRole('region',{name:'At a glance'});
  const photos=page.getByRole('region',{name:'Hotel photos'});
  const prices=page.getByRole('region',{name:'Check availability'});
  const location=page.getByRole('region',{name:'Location',exact:true});
  const reviews=page.getByRole('region',{name:'Guest reviews'});
  const about=page.getByRole('region',{name:'About this property'});

  await summary.getByText(displayFare(detail.item.nightlyPrice),{exact:true}).waitFor();
  await summary.getByText('3-star hotel').waitFor();
  const rating=summary.locator('.hotel-overview-rating');
  assert.deepEqual(await rating.locator('.hotel-star-fill').evaluateAll(stars=>stars.map(star=>star.style.width)),
    Array.from({length:5},(_,index)=>Math.max(0,Math.min(1,detail.item.rating-index))*100+'%'));
  assert.equal(await rating.getByRole('button',{name:'3 reviews'}).textContent().then(text=>text.trim()),'(3)');
  assert.equal(detail.contact.address,'2/F - 12/F, 92-94 Woosung Street, Jordan, Kowloon.');
  await summary.getByText(detail.contact.address,{exact:false}).waitFor();
  assert.equal(await summary.getByRole('link',{name:detail.contact.phone}).getAttribute('href'),'tel:+85223322020');
  assert.equal(await summary.getByRole('link',{name:'Directions'}).getAttribute('href'),detail.directionsUrl);
  assert.equal(new URL(detail.directionsUrl).searchParams.get('destination'),detail.item.location.lat+','+detail.item.location.lng);
  assert.equal(await byButton(summary,'Book a room').locator('svg').count(),0);
  assert.equal(await byButton(summary,'View prices').locator('button,svg').count(),0);
  await byButton(summary,'Save').click();
  assert.equal(await byButton(summary,'Save').getAttribute('aria-pressed'),'true');
  await byButton(summary,'Share').click();
  const share=page.getByRole('dialog',{name:'Share property'});
  assert.equal(await share.getByRole('textbox',{name:'Property link'}).inputValue(),page.url());
  await byButton(share,'Close').click();
  await photos.getByRole('button',{name:'View all photos'}).waitFor();
  const categories=page.getByRole('region',{name:'Photo categories'});
  const tops=await Promise.all([summary,photos,prices,location,reviews,categories,about].map(async region=>(await region.boundingBox()).y));
  assert.ok(tops.every((top,index)=>!index||top>tops[index-1]));
  await reviews.getByText('Breakdown of 3 demo reviews').waitFor();
  assert.equal(await prices.locator('.stay-offer').count(),2);
  for(const rate of detail.rates){
    const row=prices.locator('.stay-offer').filter({hasText:rate.providerLabel});
    await row.getByText(displayFare(rate.nightlyPrice)+' per night',{exact:true}).waitFor();
    assert.equal(await row.getByRole('link',{name:'Visit site'}).getAttribute('href'),rate.bookingUrl);
  }
  await location.getByRole('region',{name:'Property location map'}).waitFor();
  await location.locator('.stay-nearby-list').getByText(detail.locationInfo.nearby[0].name,{exact:true}).waitFor();
  assert.equal(await reviews.locator('article').count(),detail.reviews.length);
  await about.getByText(detail.description,{exact:true}).waitFor();
  await about.getByText('Wi-Fi',{exact:true}).waitFor();

  await prices.getByRole('combobox',{name:'Show prices'}).selectOption('total');
  assert.equal(await prices.locator('.stay-offer-total-first').count(),2);
  await prices.getByRole('checkbox',{name:'Flexible cancellation'}).check();
  assert.equal(await prices.locator('.stay-offer').count(),1);
  await byButton(summary,'View prices').click();
  await page.getByRole('tab',{name:'Prices',selected:true}).waitFor();
  assert.equal(await page.locator('.stay-offer').count(),1);
  assert.equal(await page.locator('.stay-offer-total-first').count(),1);

  const tabs=page.getByRole('tablist',{name:'Property sections'});
  for(const [target,button,region] of [['Photos','View all photos',photos],['Reviews','View reviews',reviews],['Location','View location details',location],['About','View details',about]]){
    await tabs.getByRole('tab',{name:'Overview'}).click();
    await byButton(region,button).click();
    await tabs.getByRole('tab',{name:target,selected:true,exact:true}).waitFor();
  }

  await tabs.getByRole('tab',{name:'Overview'}).click();
  await categories.getByRole('button',{name:'Exterior',exact:true}).click();
  await tabs.getByRole('tab',{name:'Photos',selected:true}).waitFor();
  assert.equal(await page.locator('.hotel-photos img').count(),detail.photos.filter(photo=>photo.category==='exterior').length);
  await byButton(page.locator('.hotel-photos'),'All photos').click();
  assert.equal(await page.locator('.hotel-photos img').count(),detail.photos.length);

  await tabs.getByRole('tab',{name:'Overview'}).click();
  await prices.locator('.hotel-guests summary').click();
  await prices.getByRole('spinbutton',{name:'Rooms'}).waitFor();
  await prices.locator('.hotel-guests summary').click();
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.locator('.hotel-overview').evaluate(element=>element.scrollWidth<=element.clientWidth+1),true);
  const updated=page.waitForResponse(r=>r.url().endsWith(detailPath)&&r.request().postDataJSON().checkOut==='2027-01-15');
  await byButton(prices,'Next check-out day').click();
  const updatedDetail=await (await updated).json();
  assert.notDeepEqual(updatedDetail.item.nightlyPrice,detail.item.nightlyPrice);
  await summary.getByText(displayFare(updatedDetail.item.nightlyPrice),{exact:true}).waitFor();
  await prices.locator('.stay-offer').getByText(displayFare(updatedDetail.rates.find(rate=>rate.cancellable).totalPrice),{exact:true}).waitFor();
  await prices.getByLabel('Check-out',{exact:true}).fill('2027-01-20');
  await prices.getByText('No rates available for these dates and guests.').waitFor();
  assert.equal(await summary.locator('.hotel-overview-rate strong').count(),0);

  await page.goto(web.url+'/hotels');
  await card.getByRole('link',{name:'View prices'}).click();
  await tabs.getByRole('tab',{name:'Overview'}).click();
  await summary.getByText(displayFare(detail.item.nightlyPrice),{exact:true}).waitFor();
  const splitMap=page.locator('.stay-split-map');
  await splitMap.waitFor({state:'hidden'});
  await page.setViewportSize({width:1440,height:900});
  await splitMap.locator('.geo-label.chosen').filter({hasText:name}).waitFor({state:'visible'});
  await page.getByRole('complementary',{name:/Hotels in Hong Kong/}).waitFor();
  assert.notEqual(new URL(page.url()).searchParams.get('view'),'property');

  await page.goto(web.url+'/hotels/v5-hotel-hong-kong-003?tab=Overview&view=property');
  await byButton(summary,'View location').waitFor();
  assert.equal(await summary.getByRole('link',{name:'Directions'}).count(),0);
  assert.equal(await summary.locator('.hotel-rating-number').textContent(),'4.0');
  assert.deepEqual(await summary.locator('.hotel-star-fill').evaluateAll(stars=>stars.map(star=>star.style.width)),
    ['100%','100%','100%','100%','0%']);
});
