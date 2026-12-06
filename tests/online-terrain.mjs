import assert from 'node:assert/strict';
import test from 'node:test';
import {start} from '../scripts/start.mjs';
import {launchBrowser} from './browser-support.mjs';

// Run separately on the demo machine with a working WebGL2 browser and live tile network.
test('Live terrain renders in Explore, hotel and rental maps over TCP',async t=>{
  const web=await start({port:0,source:'sqlite',profile:'demo'});
  let browser;
  t.after(async()=>{try{await browser?.close();}finally{await web.close();}});
  browser=await launchBrowser();
  for(const path of ['/explore','/hotels?cityId=hong-kong','/vacation-rentals?cityId=hong-kong']){
    const page=await browser.newPage();
    await page.goto(web.url+path,{waitUntil:'domcontentloaded'});
    const map=page.locator('.geo-map').first();
    await map.waitFor();
    await page.waitForFunction(()=>document.querySelector('.geo-map')?.dataset.basemap==='terrain',null,{timeout:45000});
    assert.ok(await map.locator('.maplibregl-canvas').isVisible(),path);
    await map.getByAltText('Maptoolkit').waitFor();
    const marker=map.locator('.geo-marker').first();
    const name=await marker.locator('.geo-city').textContent();
    await marker.click();
    if(path==='/explore'){
      await page.getByRole('link',{name:'View flights',exact:true}).waitFor();
      await page.getByRole('heading',{name,exact:true}).waitFor();
    }else{
      await page.getByRole('tablist',{name:'Property sections'}).waitFor();
      await page.getByRole('heading',{name,exact:true}).first().waitFor();
    }
    await page.close();
  }
});
