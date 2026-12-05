import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {start} from '../scripts/start.mjs'
import {launchBrowser} from './browser-support.mjs'

const fixture=fileURLToPath(new URL('../data/integration/travel-demo-simulated.sqlite',import.meta.url))
const mapProvider=/^https:\/\/(?:[a-z]+\.maptoolkit\.org|tiles\.mapterhorn\.com)\//
const explore='/explore?origin=PVG'
const live=process.env.TRAVEL_TEST_LIVE_MAP==='1'

async function runMapTest(callback){
  const app=await start({port:0,dbPath:process.env.TRAVEL_MAP_TEST_DB??fixture})
  try{
    const browser=await launchBrowser()
    try{
      await callback(browser,app.url)
    }finally{
      await browser.close()
    }
  }finally{
    await app.close()
  }
}

async function changeZoom(page,name){
  const proxy=page.locator('.geo-map .leaflet-proxy')
  const previous=await proxy.getAttribute('style')
  await page.getByRole('button',{name,exact:true}).click()
  await page.waitForFunction(before=>{
    const current=document.querySelector('.geo-map .leaflet-proxy')
    return current?.getAttribute('style')!==before && !document.querySelector('.geo-map .leaflet-zoom-anim')
  },previous)
}

async function toWorld(page){
  const out=page.getByRole('button',{name:'Zoom out',exact:true})
  for(let step=0;step<16 && await out.isEnabled();step++){
    await changeZoom(page,'Zoom out')
  }
  assert.equal(await out.isDisabled(),true,'world minimum is reachable')
}

async function capture(page,filename,name='Destination map'){
  const folder=process.env.TRAVEL_MAP_SCREENSHOTS
  if(!folder) return
  await mkdir(folder,{recursive:true})
  await page.getByRole('region',{name,exact:true}).screenshot({path:join(folder,filename)})
}

async function verifyFareMarker(marker,variant='flight'){
  await marker.waitFor()
  const layout=await marker.evaluate((pin,variant)=>{
    const label=pin.querySelector('.geo-label')
    const city=label.querySelector('.geo-city')
    const price=label.querySelector('.geo-price')
    const symbol=pin.querySelector('.geo-'+variant+'-pin')
    return {
      children:[...label.children].map(child=>child.className),
      cityBottom:city.getBoundingClientRect().bottom,
      priceTop:price.getBoundingClientRect().top,
      isCompact:pin.classList.contains('geo-marker-compact'),
      icon:getComputedStyle(symbol,'::before').maskImage
    }
  },variant)
  assert.deepEqual(layout.children,['geo-city','geo-price'])
  assert.ok(layout.priceTop>=layout.cityBottom,'price is on the second line')
  assert.ok(layout.icon.includes('svg+xml'),'the map marker has its category icon')
  assert.equal(layout.isCompact,false)
}

test('offline Explore still zooms and resets on a global overview',async()=>{
  await runMapTest(async(browser,url)=>{
    const page=await browser.newPage({viewport:{width:1480,height:850}})
    await page.route(mapProvider,route=>route.abort())
    await page.goto(url+explore)
    const map=page.locator('.geo-map')
    await map.locator('.leaflet-exploreOverview-pane path').first().waitFor({state:'attached'})
    assert.ok(await map.locator('.leaflet-exploreOverview-pane path').count()>=170)
    assert.equal(await map.getAttribute('data-basemap'),'overview')
    await verifyFareMarker(map.locator('.geo-marker:not(.geo-marker-compact)').first())
    const insideCount=()=>map.evaluate(container=>{
      const view=container.getBoundingClientRect()
      return [...container.querySelectorAll('.leaflet-exploreOverview-pane path')].filter(path=>{
        const rect=path.getBoundingClientRect()
        return rect.width>1 && rect.height>1 && rect.left<view.right && rect.right>view.left &&
          rect.top<view.bottom && rect.bottom>view.top
      }).length
    })
    const regional=await insideCount()
    await toWorld(page)
    assert.ok(await insideCount()>Math.max(120,regional))
    await changeZoom(page,'Reset map view')
    assert.equal(await page.getByRole('button',{name:'Zoom out',exact:true}).isEnabled(),true)

    const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    await mobile.route(mapProvider,route=>route.abort())
    await mobile.goto(url+explore)
    await mobile.getByRole('button',{name:'Show map',exact:true}).click()
    await mobile.locator('.geo-map .leaflet-exploreOverview-pane path').first().waitFor({state:'attached'})
    const zoom=mobile.getByRole('button',{name:'Zoom in',exact:true})
    assert.equal(await zoom.isEnabled(),true)
    await changeZoom(mobile,'Zoom in')
    await changeZoom(mobile,'Reset map view')
    await capture(mobile,'Explore-global-map-mobile.png')
  })
})

test('live Explore draws global vectors, land cover and detailed relief', {skip:!live},async()=>{
  await runMapTest(async(browser,url)=>{
    const page=await browser.newPage({viewport:{width:1480,height:850}})
    const successful=new Set()
    page.on('response',response=>{
      if(response.ok()&&mapProvider.test(response.url())) successful.add(response.url())
    })
    await page.goto(url+explore)
    await page.locator('.geo-map[data-basemap="terrain"]').waitFor({timeout:25000})
    await page.getByRole('link',{name:'Openstreetmap',exact:true}).waitFor()
    await page.getByRole('img',{name:'Maptoolkit',exact:true}).waitFor()
    const logo=await page.getByRole('img',{name:'Maptoolkit',exact:true}).boundingBox()
    assert.ok(logo.height>=24)
    assert.ok([...successful].some(resource=>resource.endsWith('.mvt')))
    assert.ok([...successful].some(resource=>/\/naturalearth\/.+\.webp/.test(resource)))
    await page.waitForLoadState('networkidle')
    await capture(page,'Explore-global-map-asia.png')
    await toWorld(page)
    await page.waitForLoadState('networkidle')
    await capture(page,'Explore-global-map-world.png')
    await changeZoom(page,'Reset map view')
    const detailed=page.waitForResponse(r=>r.ok()&&/^https:\/\/tiles\.mapterhorn\.com\/\d+\/\d+\/\d+\.webp/.test(r.url()),{timeout:25000})
    await changeZoom(page,'Zoom in')
    await changeZoom(page,'Zoom in')
    await detailed
    await page.waitForLoadState('networkidle')
    await capture(page,'Explore-global-map-detail.png')
    const marker=page.locator('.geo-map .geo-marker:not(.geo-marker-compact)').first()
    await verifyFareMarker(marker)
    await marker.locator('.geo-label').click()
    const selected=page.locator('.geo-map .geo-marker[aria-pressed="true"]')
    await verifyFareMarker(selected)
    await capture(page,'Explore-selected-fare.png')
    console.log('Verified live vector tiles and two-row plane markers in browse and selected details.')
  })
})

for(const [path,heading,variant] of [['/hotels','Hotels','hotel'],['/vacation-rentals','Vacation rentals','rental']]){
  test(heading+' share the global map with their listings and property locations',async()=>{
    await runMapTest(async(browser,url)=>{
      const page=await browser.newPage({viewport:{width:1480,height:850}})
      if(!live) await page.route(mapProvider,route=>route.abort())
      const label=heading+' map'
      const listUrl=url+path+'?cityId=hong-kong&depart=2027-01-07&returnDate=2027-01-14&currency=CNY'
      await page.goto(listUrl)
      const map=page.getByRole('region',{name:label,exact:true})
      await map.locator(live?'.geo-map[data-basemap="terrain"]':'.leaflet-exploreOverview-pane path').first().waitFor({state:'attached',timeout:25000})
      if(live) await map.getByRole('img',{name:'Maptoolkit'}).waitFor()
      const marker=map.locator('.geo-marker:not(.geo-marker-compact)').first()
      await verifyFareMarker(marker,variant)
      const property=await marker.locator('.geo-city').textContent()
      const card=page.getByRole('article',{name:property,exact:true})
      const nightly=await card.getByTestId('nightly-price').textContent()
      assert.match(nightly,/^CN¥/)
      assert.equal(await marker.locator('.geo-price').textContent(),nightly)
      await capture(page,variant+'-results.png',label)

      const mapSurface=map.locator('.geo-map')
      const pane=map.locator('.leaflet-map-pane')
      const beforePan=await pane.getAttribute('style')
      await mapSurface.press('ArrowRight')
      await page.waitForFunction(before=>document.querySelector('.geo-map .leaflet-map-pane')?.getAttribute('style')!==before,beforePan)
      await toWorld(page)
      await changeZoom(page,'Reset map view')
      const chosen=map.getByRole('button',{name:property+', '+nightly,exact:true})
      await chosen.locator('.geo-label').click()
      const detail=page.getByRole('article',{name:property,exact:true})
      await detail.getByRole('heading',{name:property,exact:true}).waitFor()
      await map.getByRole('button',{name:property+', '+nightly,exact:true,pressed:true}).waitFor()
      if(variant==='hotel') await page.getByRole('tab',{name:'Location',exact:true}).click()
      const location=page.getByRole('region',{name:'Property location map'})
      await location.locator(live?'.geo-map[data-basemap="terrain"]':'.leaflet-exploreOverview-pane path').first().waitFor({state:'attached',timeout:25000})
      await verifyFareMarker(location.locator('.geo-marker'),variant)
      await location.getByRole('button',{name:'Zoom in',exact:true}).click()
      await capture(page,variant+'-location.png','Property location map')

      const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
      if(!live) await mobile.route(mapProvider,route=>route.abort())
      await mobile.goto(listUrl)
      const mobileMap=mobile.getByRole('region',{name:label,exact:true})
      await mobileMap.locator('.geo-marker').first().waitFor()
      await mobileMap.scrollIntoViewIfNeeded()
      assert.ok((await mobileMap.boundingBox()).width<=390)
      await changeZoom(mobile,'Zoom in')
    })
  })
}
