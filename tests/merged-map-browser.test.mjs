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
