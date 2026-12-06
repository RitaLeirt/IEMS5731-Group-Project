import {useEffect,useRef,useState} from 'react'
import {Focus,Maximize,Minimize,Minus,Plus} from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {mountExploreBasemap} from './exploreBasemap'
import Modal from './Modal'
import './travel-map.css'

export type ViewBounds = {north:number;south:number;west:number;east:number}
export type TravelMapMarker = {
  id:string
  lat:number
  lng:number
  label:string
  price?:string
  role?:'property'|'nearby'
  category?:string
  distanceMeters?:number
}
type Props = {
  markers:TravelMapMarker[]
  variant?:'flight'|'hotel'|'rental'
  selected?:string
  focusSelected?:boolean
  highlighted?:string
  origin?:{lat:number;lng:number;label:string}
  onSelect?:(id:string)=>void
  onHighlight?:(id:string)=>void
  onBounds?:(bounds:ViewBounds)=>void
  showShortcuts?:boolean
  sizeControl?:{expanded:boolean;toggle:()=>void}
}
const region=L.latLngBounds([-5,90],[43,146])
const world=L.latLngBounds([-85.0511,-180],[85.0511,180])

function fitHome(map:L.Map,properties:TravelMapMarker[]){
  if(properties.length){
    const bounds=L.latLngBounds(properties.map(marker=>[marker.lat,marker.lng]))
    map.fitBounds(bounds,{padding:[42,56],maxZoom:12,animate:false})
  }else map.fitBounds(region)
}

function arrangePriceLabels(map:L.Map,markers:Map<string,L.Marker>,selected:string,focusSelected:boolean){
  const viewport=map.getContainer().getBoundingClientRect()
  const occupied:DOMRect[]=[]
  const prioritized=[...markers].sort(([first],[second])=>Number(second===selected)-Number(first===selected))
  const pins=new Map<string,DOMRect>()
  // Keep each pointer target reachable, even when coordinates project to the same pixel.
  for(const [id,marker] of prioritized){
    const el=marker.getElement()
    if(!el) continue
    const anchor=map.latLngToContainerPoint(marker.getLatLng())
    let dx=0,dy=0,index=0
    while([...pins.values()].some(pin=>Math.abs(pin.x-(anchor.x+dx))<22 && Math.abs(pin.y-(anchor.y+dy))<22)){
      index++
      const radius=16*Math.sqrt(index)
      dx=Math.round(radius*Math.cos(index*2.4))
      dy=Math.round(radius*Math.sin(index*2.4))
    }
    el.style.marginLeft=(dx-10)+'px'
    el.style.marginTop=(dy-10)+'px'
    pins.set(id,new DOMRect(anchor.x+dx,anchor.y+dy,20,20))
  }
  for(const [id,marker] of prioritized){
    const wrapper=marker.getElement()
    const label=wrapper?.querySelector('.geo-label')
    if(!label || !wrapper) continue
    const rect=label.getBoundingClientRect()
    const outside=rect.left<viewport.left+8||rect.right>viewport.right-8||
      rect.top<viewport.top+8||rect.bottom>viewport.bottom-8
    const coversPin=[...pins].some(([other,p])=>other!==id &&
      rect.left<viewport.left+p.x+11 && rect.right>viewport.left+p.x-11 &&
      rect.top<viewport.top+p.y+11 && rect.bottom>viewport.top+p.y-11)
    const overlaps=occupied.some(prior=>rect.left<prior.right+6&&rect.right>prior.left-6&&
      rect.top<prior.bottom+8&&rect.bottom>prior.top-8)
    const keepSelected=focusSelected&&id===selected
    const compact=outside||(!keepSelected&&(coversPin||overlaps))
    wrapper.classList.toggle('geo-marker-compact',compact)
    if(!compact)occupied.push(rect)
  }
}

export default function TravelMap({markers:items,variant='flight',selected='',focusSelected=false,highlighted='',origin,
  onSelect,onHighlight,onBounds,showShortcuts,sizeControl}:Props){
  const box=useRef<HTMLDivElement>(null)
  const map=useRef<L.Map|null>(null)
  const markers=useRef(new Map<string,L.Marker>())
  const fittedProperties=useRef(false)
  const [zoomLimits,setZoomLimits]=useState({canZoomIn:false,canZoomOut:false})
  const [shortcutsOpen,setShortcutsOpen]=useState(false)
  const focusedProperty=focusSelected?items.find(item=>item.id===selected):undefined
  const actions=useRef({onSelect,onBounds,onHighlight,items,focusedProperty})
  actions.current={onSelect,onBounds,onHighlight,items,focusedProperty}
  const fitProperties=variant!=='flight'
  const hasProperties=fitProperties&&items.length>0
  useEffect(()=>{
    const el=box.current!
    const m=L.map(el,{minZoom:0,maxZoom:16,zoomSnap:0.25,zoomControl:false,maxBounds:world,maxBoundsViscosity:1})
    map.current=m
    let disposeBasemap:(()=>void)|undefined
    const report=()=>{
      if(!el.clientWidth||!el.clientHeight||!actions.current.onBounds)return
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
      const properties=fitProperties?actions.current.items:[]
      fittedProperties.current=properties.length>0
      fitHome(m,properties)
      const property=actions.current.focusedProperty
      if(property)m.panTo([property.lat,property.lng],{animate:false})
      disposeBasemap=mountExploreBasemap(m)
      reportZoom()
    }
    const ro=new ResizeObserver(resize)
    ro.observe(el)
    resize()
    return ()=>{ro.disconnect();disposeBasemap?.();m.remove();map.current=null}
  },[fitProperties])
  useEffect(()=>{
    const m=map.current
    if(!m||!hasProperties||fittedProperties.current||!box.current?.clientWidth||!box.current?.clientHeight)return
    fittedProperties.current=true
    fitHome(m,actions.current.items)
  },[hasProperties])
  const focusLat=focusedProperty?.lat
  const focusLng=focusedProperty?.lng
  useEffect(()=>{
    const m=map.current
    if(m&&focusLat!==undefined&&focusLng!==undefined&&box.current?.clientWidth){
      m.panTo([focusLat,focusLng],{animate:false})
    }
  },[focusLat,focusLng])
  const interactive=!!onSelect
  useEffect(()=>{
    const m=map.current
    if(!m)return
    const group=L.layerGroup().addTo(m)
    if(origin) L.circleMarker(origin,{radius:6,color:'#fff',weight:2,fillColor:'#424c82',fillOpacity:1})
      .bindTooltip(origin.label).addTo(group)
    const destination=items.find(item=>item.id===selected)
    if(destination&&origin) L.polyline([[origin.lat,origin.lng],[destination.lat,destination.lng]],{color:'#424c82',weight:2,opacity:.8,dashArray:'6 5',interactive:false}).addTo(group)
    for(const item of items){
      const active=item.id===selected
      const isNearby=item.role==='nearby'
      const name=[item.label,item.category,item.distanceMeters != null ? `${item.distanceMeters} m` : item.price].filter(Boolean).join(', ')
      const label=document.createElement('span')
      label.className='geo-label'+(active?' chosen':'')
      const title=document.createElement('span')
      title.className='geo-city'
      title.textContent=item.label
      if(item.price){
        const price=document.createElement('span')
        price.className='geo-price'
        price.textContent=item.price
        label.append(title,price)
      }else label.append(title)
      const pin=document.createElement('span')
      pin.className='geo-pin geo-'+variant+'-pin'+(isNearby?' geo-nearby-pin':'')+(active?' chosen':'')
      pin.setAttribute('aria-hidden','true')
      const icon=document.createElement('div')
      icon.append(pin,label)
      const marker=L.marker([item.lat,item.lng],{
        title:name,interactive,keyboard:interactive,
        icon:L.divIcon({className:'geo-marker',html:icon,iconSize:[20,20],iconAnchor:[10,10]})
      }).on('click',()=>actions.current.onSelect?.(item.id))
        .on('mouseover',()=>actions.current.onHighlight?.(item.id))
        .on('mouseout',()=>actions.current.onHighlight?.(''))
      marker.on('add',()=>{
        const element=marker.getElement()
        element?.setAttribute('aria-label',name)
        if(interactive) element?.setAttribute('aria-pressed',String(active))
      }).addTo(group)
      markers.current.set(item.id,marker)
    }
    let frame=0
    const layout=()=>{
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(()=>arrangePriceLabels(m,markers.current,selected,focusSelected))
    }
    m.on('moveend resize',layout)
    layout()
    return ()=>{
      cancelAnimationFrame(frame)
      m.off('moveend resize',layout)
      markers.current.clear()
      group.remove()
    }
  },[items,selected,focusSelected,origin,variant,interactive])
  useEffect(()=>{
    for(const [id,marker] of markers.current){
      marker.getElement()?.classList.toggle('geo-highlighted',id===highlighted)
      marker.setZIndexOffset(id===selected ? 2000 : id===highlighted ? 1000 : 0)
    }
  },[highlighted,selected,items,origin,variant,interactive])
  const sizeLabel=sizeControl?.expanded?'View smaller map':'View larger map'
  return <>
    <div className={focusSelected?'geo-map geo-property-focus':'geo-map'} aria-label="Interactive map" ref={box}/>
    {showShortcuts && <>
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
    {sizeControl&&<button type="button" className="geo-size-toggle" aria-label={sizeLabel} title={sizeLabel} onClick={sizeControl.toggle}>
      {sizeControl.expanded?<Minimize size={18} aria-hidden/>:<Maximize size={18} aria-hidden/>}
    </button>}
    <div className="geo-toolbar" role="group" aria-label="Map navigation">
      <button type="button" className="geo-reset" aria-label="Recenter" title="Recenter" onClick={()=>{
        if(map.current){
          fitHome(map.current,fitProperties?items:[])
          if(focusedProperty)map.current.panTo([focusedProperty.lat,focusedProperty.lng],{animate:false})
        }
      }}>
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
