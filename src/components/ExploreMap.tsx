import {useEffect,useRef,useState} from 'react'
import {Focus,Maximize,Minimize,Minus,Plus} from 'lucide-react'
import L from 'leaflet'
import type {Destination} from '../types'
import {useApi,type Place,money} from '../services/api'
import {mountExploreBasemap} from './exploreBasemap'
import Modal from './Modal'

export type ViewBounds = {north:number;south:number;west:number;east:number}
interface Props {
  browse:boolean
  originId:string
  items:Destination[]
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
function arrangePriceLabels(map:L.Map,markers:Map<string,L.Marker>,selected:string){
  const viewport=map.getContainer().getBoundingClientRect()
  const occupied:DOMRect[]=[]
  const prioritized=[...markers].sort(([first],[second])=>Number(second===selected)-Number(first===selected))
  for(const [id,marker] of prioritized){
    const wrapper=marker.getElement()
    const label=wrapper?.querySelector('.geo-label')
    if(!label) continue
    const rect=label.getBoundingClientRect()
    const outside=rect.left<viewport.left+8||rect.right>viewport.right-8||
      rect.top<viewport.top+8||rect.bottom>viewport.bottom-8
    const overlaps=occupied.some(prior=>rect.left<prior.right+6&&rect.right>prior.left-6&&
      rect.top<prior.bottom+8&&rect.bottom>prior.top-8)
    const compact=id!==selected&&(outside||overlaps)
    wrapper?.classList.toggle('geo-marker-compact',compact)
    if(!compact) occupied.push(rect)
  }
}

export default function ExploreMap({browse,originId,items,selected,highlighted,onHighlight,onSelect,onBounds,mapCompact,onToggleMapSize}:Props){
  const places=useApi<{items:Place[]}>(originId?'/places?q='+encodeURIComponent(originId):null)
  const originPlace=places.data?.items.find(p=>p.id===originId)
  const box=useRef<HTMLDivElement>(null)
  const map=useRef<L.Map|null>(null)
  const markers=useRef(new Map<string,L.Marker>())
  const [zoomLimits,setZoomLimits]=useState({canZoomIn:false,canZoomOut:false})
  const [shortcutsOpen,setShortcutsOpen]=useState(false)
  const actions=useRef({onSelect,onBounds,onHighlight})
  actions.current={onSelect,onBounds,onHighlight}
  useEffect(()=>{
    const el=box.current!
    const m=L.map(el,{
      minZoom:0,maxZoom:16,zoomSnap:0.25,zoomControl:false,maxBounds:world,maxBoundsViscosity:1
    })
    map.current=m
    let disposeBasemap:(()=>void)|undefined
    const report=()=>{
      if(!el.clientWidth||!el.clientHeight)return
      const b=m.getBounds()
      actions.current.onBounds({north:Math.min(90,b.getNorth()),south:Math.max(-90,b.getSouth()),west:Math.max(-180,b.getWest()),east:Math.min(180,b.getEast())})
    }
    const reportZoom=()=>{
      const zoom=m.getZoom()
      setZoomLimits({canZoomIn:zoom<m.getMaxZoom(),canZoomOut:zoom>m.getMinZoom()})
    }
    m.on('moveend',report)
    m.on('zoomend',reportZoom)
    let fitted=false
    const resize=()=>{
      if(!el.clientWidth||!el.clientHeight)return
      // At the minimum zoom one Mercator world fits inside the shorter edge.
      const worldZoom=Math.max(0,Math.floor(Math.log2(Math.min(el.clientWidth,el.clientHeight)/256)*4)/4)
      m.setMinZoom(worldZoom)
      if(fitted){m.invalidateSize();reportZoom();return}
      fitted=true
      m.fitBounds(region)
      disposeBasemap=mountExploreBasemap(m)
      reportZoom()
    }
    const ro=new ResizeObserver(resize)
    ro.observe(el)
    resize()
    return ()=>{ro.disconnect();disposeBasemap?.();m.remove();map.current=null}
  },[])
  useEffect(()=>{
    if(!map.current)return
    const group=L.layerGroup().addTo(map.current)
    const origin = originPlace?L.latLng(originPlace.location.lat,originPlace.location.lng):null
    if(origin) L.circleMarker(origin,{radius:6,color:'#fff',weight:2,fillColor:'#424c82',fillOpacity:1})
      .bindTooltip(originId).addTo(group)
    const destination = items.find(item=>item.id===selected)
    if(destination&&origin) L.polyline([origin,[destination.lat,destination.lng]],{color:'#424c82',weight:2,opacity:.8,dashArray:'6 5',interactive:false}).addTo(group)
    for(const d of items){
      const price=money({amountMinor:Math.round(d.price*100),currency:d.currency})
      const name=d.city+', '+price
      const label=document.createElement('span')
      label.className='geo-label'+(d.id===selected?' chosen':'')
      const city=document.createElement('span')
      city.className='geo-city'
      city.textContent=d.city
      const fare=document.createElement('span')
      fare.className='geo-price'
      fare.textContent=price
      label.append(city,fare)
      const pin=document.createElement('span')
      pin.className='geo-flight-pin'
      pin.setAttribute('aria-hidden','true')
      const icon=document.createElement('div')
      icon.append(pin,label)
      const marker=L.marker([d.lat,d.lng],{
        title:name,
        icon:L.divIcon({className:'geo-marker',html:icon,iconSize:[20,20],iconAnchor:[10,10]})
      }).on('click',()=>actions.current.onSelect(d.id))
        .on('mouseover',()=>actions.current.onHighlight(d.id))
        .on('mouseout',()=>actions.current.onHighlight(''))
      marker.on('add',()=>{
        marker.getElement()?.setAttribute('aria-label',name)
        marker.getElement()?.setAttribute('aria-pressed',String(d.id===selected))
      }).addTo(group)
      markers.current.set(d.id,marker)
    }
    const m=map.current
    let frame=0
    const layout=()=>{
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(()=>arrangePriceLabels(m,markers.current,selected))
    }
    m.on('moveend resize',layout)
    layout()
    return ()=>{
      cancelAnimationFrame(frame)
      m.off('moveend resize',layout)
      markers.current.clear()
      group.remove()
    }
  },[items,selected,originPlace,originId])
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
