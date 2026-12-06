import {useEffect,useRef,useState} from 'react'
import {Focus,Maximize,Minimize,Minus,Plus} from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {useApi,type Place,type Money,money} from '../services/api'
import {mountExploreBasemap} from './exploreBasemap'
import Modal from './Modal'

export type ViewBounds = {north:number;south:number;west:number;east:number}
export type MapDestination = {destinationId:string;place:Place & {countryCode:string};minPrice:Money;priority:number}
interface Props {
  browse:boolean
  originId:string
  items:MapDestination[]
  selected:string
  highlighted:string
  onHighlight:(id:string)=>void
  onSelect:(id:string)=>void
  onBounds:(b:ViewBounds)=>void
  mapCompact:boolean
  onToggleMapSize:()=>void
}
const region = L.latLngBounds([-5,90],[43,146])
const world = L.latLngBounds([-85.0511,-180],[85.0511,180])
export default function ExploreMap({browse,originId,items,selected,highlighted,onHighlight,onSelect,onBounds,mapCompact,onToggleMapSize}:Props){
  const places=useApi<{items:Place[]}>(originId?'/places?q='+encodeURIComponent(originId):null)
  const originPlace=places.data?.items.find(p=>p.id===originId)
  const box=useRef<HTMLDivElement>(null)
  const map=useRef<L.Map|null>(null)
  const initialZoom=useRef<number>()
  const [viewportRevision,setViewportRevision]=useState(0)
  const markers=useRef(new Map<string,L.Marker>())
  const [zoomLimits,setZoomLimits]=useState({canZoomIn:false,canZoomOut:false})
  const [shortcutsOpen,setShortcutsOpen]=useState(false)
  const actions=useRef({onSelect,onBounds,onHighlight})
  actions.current={onSelect,onBounds,onHighlight}
  useEffect(()=>{
    const el=box.current!
    const m=L.map(el,{minZoom:0,maxZoom:16,zoomSnap:0.25,zoomControl:false,maxBounds:world,maxBoundsViscosity:1})
    map.current=m
    initialZoom.current=undefined
    let disposeBasemap:(()=>void)|undefined
    let pending:number|undefined
    const cancelReport=()=>window.clearTimeout(pending)
    const report=()=>{
      if(!el.clientWidth||!el.clientHeight)return
      const b=m.getBounds()
      setViewportRevision(version=>version+1)
      cancelReport()
      const round=(n:number)=>Math.round(n*10000)/10000
      const bounds={north:round(Math.min(90,b.getNorth())),south:round(Math.max(-90,b.getSouth())),
        west:round(Math.max(-180,b.getWest())),east:round(Math.min(180,b.getEast()))}
      if(bounds.north>bounds.south && bounds.east>bounds.west)
        pending=window.setTimeout(()=>actions.current.onBounds(bounds),initialZoom.current===undefined?0:260)
    }
    const reportZoom=()=>{
      const zoom=m.getZoom()
      setZoomLimits({canZoomIn:zoom<m.getMaxZoom(),canZoomOut:zoom>m.getMinZoom()})
    }
    m.on('movestart',cancelReport)
    m.on('moveend',report)
    m.on('zoomend',reportZoom)
    let fitted=false
    const resize=()=>{
      if(!el.clientWidth||!el.clientHeight)return
      const worldZoom=Math.floor(Math.log2(Math.min(el.clientWidth,el.clientHeight)/256)*4)/4
      m.setMinZoom(worldZoom)
      if(fitted){m.invalidateSize();reportZoom();return}
      fitted=true
      m.fitBounds(region)
      initialZoom.current=m.getZoom()
      disposeBasemap=mountExploreBasemap(m)
      reportZoom()
    }
    const ro=new ResizeObserver(resize)
    ro.observe(el)
    resize()
    return ()=>{cancelReport();ro.disconnect();disposeBasemap?.();m.remove();map.current=null}
  },[])
  useEffect(()=>{
    const currentMap=map.current
    if(!currentMap || viewportRevision===0)return
    const group=L.layerGroup().addTo(currentMap)
    const origin = originPlace?L.latLng(originPlace.location.lat,originPlace.location.lng):null
    if(origin) L.circleMarker(origin,{radius:6,color:'#fff',weight:2,fillColor:'#1a73e8',fillOpacity:1})
      .bindTooltip(originId).addTo(group)
    const destination=items.find(item=>item.destinationId===selected)
    if(destination&&origin){
      const {lat,lng}=destination.place.location
      L.polyline([origin,[lat,lng]],{color:'#1a73e8',weight:2,opacity:.8,dashArray:'6 5',interactive:false}).addTo(group)
    }
    const scale=currentMap.getZoom()-(initialZoom.current??currentMap.getZoom())
    const overview=scale<.75
    const limit=overview?14:scale<2?26:48
    const gap=overview?138:scale<2?116:100
    const bounds=currentMap.getBounds()
    const countries=new Set<string>()
    const positions:L.Point[]=[]
    const ordered=items.slice().sort((a,b)=>Number(b.destinationId===selected)-Number(a.destinationId===selected)||b.priority-a.priority)
    for(const d of ordered){
      const id=d.destinationId
      const {lat,lng}=d.place.location
      const point=currentMap.latLngToContainerPoint([lat,lng])
      if(id!==selected && (!bounds.contains([lat,lng]) || positions.length>=limit ||
        (overview && countries.has(d.place.countryCode)) ||
        positions.some(p=>Math.abs(p.x-point.x)<gap && Math.abs(p.y-point.y)<49)))continue
      positions.push(point)
      countries.add(d.place.countryCode)
      const price=money(d.minPrice)
      const name=d.place.name+' · '+price
      const label=document.createElement('span')
      label.className='geo-label'+(id===selected?' chosen':'')
      const city=document.createElement('span')
      city.className='geo-city'
      city.textContent=d.place.name
      const separator=document.createElement('span')
      separator.className='geo-separator'
      separator.textContent=' · '
      const fare=document.createElement('span')
      fare.className='geo-price'
      fare.textContent=price
      label.append(city,separator,fare)
      const marker=L.marker([lat,lng],{
        title:name,
        icon:L.divIcon({className:'geo-marker',html:label,iconSize:undefined,iconAnchor:[0,0]})
      }).on('click',()=>actions.current.onSelect(id))
        .on('mouseover',()=>actions.current.onHighlight(id))
        .on('mouseout',()=>actions.current.onHighlight(''))
      marker.on('add',()=>{
        marker.getElement()?.setAttribute('aria-label',name)
        marker.getElement()?.setAttribute('aria-pressed',String(id===selected))
      }).addTo(group)
      markers.current.set(id,marker)
    }
    return ()=>{markers.current.clear();group.remove()}
  },[items,selected,originPlace,originId,viewportRevision])
  useEffect(()=>{
    for(const [id,marker] of markers.current){
      marker.getElement()?.classList.toggle('geo-highlighted',id===highlighted)
      marker.setZIndexOffset(id===selected ? 2000 : id===highlighted ? 1000 : 0)
    }
  },[highlighted,selected,items,originPlace,originId])
  const mapSizeLabel=mapCompact ? "View larger map" : "View smaller map"
  const resizeIcon=mapCompact ? <Maximize size={18} aria-hidden /> : <Minimize size={18} aria-hidden />
  return <>
    <div className="geo-map" aria-label={browse?'Interactive map':undefined} ref={box}/>
    {browse && <>
      <button type="button" className="geo-shortcuts" onClick={()=>setShortcutsOpen(true)}>Keyboard shortcuts</button>
      <Modal open={shortcutsOpen} title="Map keyboard shortcuts" onClose={()=>setShortcutsOpen(false)}>
        <p>Focus the map to use these keys.</p>
        <dl className="geo-shortcut-keys">
          <dt>Arrow keys</dt><dd>Pan the map</dd>
          <dt>+</dt><dd>Zoom in</dd>
          <dt>−</dt><dd>Zoom out</dd>
        </dl>
      </Modal>
    </>}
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
