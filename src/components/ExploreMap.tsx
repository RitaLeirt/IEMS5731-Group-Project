import {useEffect,useRef,useState} from 'react'
import {Focus,Maximize,Minimize,Minus,Plus} from 'lucide-react'
import L from 'leaflet'
import type {Destination} from '../types'
import coast from '../assets/explore-coast.svg'

export type ViewBounds = {north:number;south:number;west:number;east:number}
interface Props {
  items:Destination[]
  selected:string
  onSelect:(id:string)=>void
  onBounds:(b:ViewBounds)=>void
  mapCompact:boolean
  onToggleMapSize:()=>void
}
const region = L.latLngBounds([-5,90],[43,146])
export default function ExploreMap({items,selected,onSelect,onBounds,mapCompact,onToggleMapSize}:Props){
  const box=useRef<HTMLDivElement>(null)
  const map=useRef<L.Map|null>(null)
  const [zoomLimits,setZoomLimits]=useState({canZoomIn:false,canZoomOut:false})
  const actions=useRef({onSelect,onBounds})
  actions.current={onSelect,onBounds}
  useEffect(()=>{
    const el=box.current!
    const key=import.meta.env.VITE_TIANDITU_TK
    const tiles=key && key!=='your_tianditu_key_here'
    const m=L.map(el,{crs:tiles?L.CRS.EPSG3857:L.CRS.EPSG4326,minZoom:2,maxZoom:tiles?16:8,zoomSnap:0.25,zoomControl:false}).fitBounds(region)
    map.current=m
    if(tiles) L.tileLayer('https://t{s}.tianditu.gov.cn/DataServer?T=vec_w&x={x}&y={y}&l={z}&tk='+key,{subdomains:'01234567',attribution:'Tianditu'}).addTo(m)
    else L.imageOverlay(coast,region,{attribution:'Natural Earth · regional overview'}).addTo(m)
    const report=()=>{const b=m.getBounds();actions.current.onBounds({north:b.getNorth(),south:b.getSouth(),west:b.getWest(),east:b.getEast()})}
    const reportZoom=()=>{
      const zoom=m.getZoom()
      setZoomLimits({canZoomIn:zoom<m.getMaxZoom(),canZoomOut:zoom>m.getMinZoom()})
    }
    m.on('moveend',report)
    m.on('zoomend',reportZoom)
    report()
    reportZoom()
    const ro=new ResizeObserver(()=>{if(el.clientWidth)m.invalidateSize()});ro.observe(el)
    return ()=>{ro.disconnect();m.remove();map.current=null}
  },[])
  useEffect(()=>{
    if(!map.current)return
    const group=L.layerGroup().addTo(map.current)
    const origin = L.latLng(31.14,121.81)
    L.circleMarker(origin,{radius:6,color:'#fff',weight:2,fillColor:'#424c82',fillOpacity:1})
      .bindTooltip('Shanghai Pudong (PVG)').addTo(group)
    const destination = items.find(item=>item.id===selected)
    if(destination) L.polyline([origin,[destination.lat,destination.lng]],{color:'#424c82',weight:2,opacity:.8,dashArray:'6 5',interactive:false}).addTo(group)
    for(const d of items){
      const label=document.createElement('span')
      label.className='geo-label'+(d.id===selected?' chosen':'')
      label.textContent=d.city+' · '+new Intl.NumberFormat('en-US',{style:'currency',currency:d.currency,maximumFractionDigits:0}).format(d.price)
      L.marker([d.lat,d.lng],{title:label.textContent,alt:label.textContent,icon:L.divIcon({className:'geo-marker',html:label,iconSize:[0,0]})}).on('click',()=>actions.current.onSelect(d.id)).addTo(group)
    }
    return ()=>{group.remove()}
  },[items,selected])
  const mapSizeLabel=mapCompact ? "View larger map" : "View smaller map"
  const resizeIcon=mapCompact ? <Maximize size={18} aria-hidden /> : <Minimize size={18} aria-hidden />
  return <>
    <div className="geo-map" ref={box}/>
    <button type="button" className="geo-size-toggle" aria-label={mapSizeLabel} title={mapSizeLabel} onClick={onToggleMapSize}>
      {resizeIcon}
    </button>
    <div className="geo-toolbar" role="group" aria-label="Map navigation">
      <button type="button" className="geo-reset" aria-label="Reset map view" title="Reset map view" onClick={()=>map.current?.fitBounds(region)}>
        <Focus size={19} aria-hidden />
      </button>
      <div className="geo-zoom">
        <button type="button" aria-label="Zoom in" title="Zoom in" disabled={!zoomLimits.canZoomIn} onClick={()=>map.current?.zoomIn()}>
          <Plus size={21} aria-hidden />
        </button>
        <button type="button" aria-label="Zoom out" title="Zoom out" disabled={!zoomLimits.canZoomOut} onClick={()=>map.current?.zoomOut()}>
          <Minus size={21} aria-hidden />
        </button>
      </div>
    </div>
  </>
}
