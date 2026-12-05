import L from 'leaflet'
import {exploreTerrainStyle,landColor,worldOverviewUrl} from './exploreTerrainStyle'

const naturalEarth='<a href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</a>'
const onlineCredits='© <a href="https://www.maptoolkit.com/copyright/">Maptoolkit</a> © <a href="https://www.openstreetmap.org/copyright">Openstreetmap</a> · <a href="https://mapterhorn.com/attribution/">Elevation sources</a>'

function providerLogo(){
  const logo=new L.Control({position:'topleft'})
  logo.onAdd=()=>{
    const link=L.DomUtil.create('a','geo-provider-mark')
    link.href='https://www.maptoolkit.org/'
    link.target='_blank'
    link.rel='noopener noreferrer'
    const img=L.DomUtil.create('img','',link)
    img.src='/travel-map/maptoolkit-attribution.png'
    img.alt='Maptoolkit'
    L.DomEvent.disableClickPropagation(link)
    return link
  }
  return logo
}

export function mountExploreBasemap(map:L.Map){
  const abort=new AbortController()
  const container=map.getContainer()
  container.dataset.basemap='overview'
  const overviewPane=map.createPane('exploreOverview')
  overviewPane.style.zIndex='190'
  overviewPane.style.pointerEvents='none'
  const fallback=L.geoJSON(undefined,{
    pane:'exploreOverview',interactive:false,attribution:naturalEarth,
    style:{color:'#65776e',weight:0.65,opacity:0.74,fillColor:landColor,fillOpacity:1}
  }).addTo(map)
  map.attributionControl.setPrefix(false)
  void fetch(worldOverviewUrl,{signal:abort.signal})
    .then(response=>{
      if(!response.ok) throw Error('World overview unavailable')
      return response.json()
    })
    .then(geojson=>{
      if(!abort.signal.aborted) fallback.addData(geojson)
    })
    .catch(()=>{
      if(!abort.signal.aborted && container.dataset.basemap!=='terrain') container.dataset.basemap='unavailable'
    })

  // Keep the overview visible until the first real vector features arrive.
  let vector:L.MaplibreGL|undefined
  let logo:L.Control|undefined
  let contextLoss:(event:Event)=>void
  if(import.meta.env.VITE_EXPLORE_BASEMAP!=='overview' && document.createElement('canvas').getContext('webgl2')){
    void import('@maplibre/maplibre-gl-leaflet').then(({maplibreGL})=>{
      if(abort.signal.aborted) return
      vector=maplibreGL({
        style:exploreTerrainStyle,
        interactive:false,
        attributionControl:false,
        renderWorldCopies:false,
        minZoom:-1,
        maxZoom:15,
        fadeDuration:100
      }).addTo(map)
      vector.getContainer().style.pointerEvents='none'
      vector.getContainer().style.visibility='hidden'
      const live=vector.getMaplibreMap()
      const show=()=>{
        if(abort.signal.aborted || !vector || logo) return
        const hasTiles=live.queryRenderedFeatures({layers:['surface-water','land','country-lines','vegetation']}).length>0
        if(!hasTiles) return
        vector.getContainer().style.visibility='visible'
        container.dataset.basemap='terrain'
        map.attributionControl.removeAttribution(naturalEarth)
        map.attributionControl.addAttribution(onlineCredits)
        logo=providerLogo().addTo(map)
      }
      const hide=()=>{
        if(abort.signal.aborted || !vector || !logo) return
        vector.getContainer().style.visibility='hidden'
        container.dataset.basemap='overview'
        logo.remove()
        logo=undefined
        map.attributionControl.removeAttribution(onlineCredits)
        map.attributionControl.addAttribution(naturalEarth)
      }
      contextLoss=(event)=>{event.preventDefault();hide()}
      vector.getCanvas().addEventListener('webglcontextlost',contextLoss)
      live.on('idle',show)
      live.on('webglcontextrestored',()=>{
        live.once('idle',show)
      })
    }).catch(()=>{
      // The standalone Leaflet overview still supports zoom and reset.
    })
  }
  return ()=>{
    abort.abort()
    logo?.remove()
    if(vector){
      vector.getCanvas().removeEventListener('webglcontextlost',contextLoss)
      vector.remove()
    }
    fallback.remove()
    map.attributionControl.removeAttribution(onlineCredits)
  }
}
