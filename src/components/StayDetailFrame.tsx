import {useId,type ReactNode} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {MapPin} from 'lucide-react'
import StayMap from './StayMap'
import type {TravelMapMarker} from './TravelMap'

type Listing = TravelMapMarker & {image:string;href:string}
type Props = {kind:'hotel'|'rental';label:string;city:string;back:string;items:Listing[];property:TravelMapMarker;children:ReactNode}
export function StayDetailFrame({kind,label,city,back,items,property,children}:Props){
  const navigate=useNavigate()
  const id=property.id
  const markers=items.some(item=>item.id===id)?items:[...items,property]
  return <div className="stay-split">
    <aside className="stay-split-list" aria-label={label+' in '+city}>
      <Link className="stay-split-search" to={back}><MapPin size={16}/> {city} <span>Change search</span></Link>
      <h2>{label} in {city}</h2>
      {items.map(item=><Link key={item.id} to={item.href} aria-current={item.id===id?'page':undefined} className="stay-split-item">
        {item.image&&<img src={item.image} alt=""/>}<span><strong>{item.label}</strong><small>{item.price} / night</small></span>
      </Link>)}
    </aside>
    {children}
    <aside className="stay-split-map" aria-label="Map of nearby listings">
      <StayMap key={city} kind={kind} label={label+' map'} markers={markers} selected={id}
        onSelect={key=>{const item=items.find(value=>value.id===key);if(item&&key!==id)navigate(item.href)}} />
    </aside>
  </div>
}

export function StayDetailTabs({tabs,active,onSelect,children}:{tabs:string[];active:string;onSelect:(name:string)=>void;children:ReactNode}){
  const id=useId()
  return <>
    <nav className="stay-detail-nav" aria-label="Property sections" role="tablist">
      {tabs.map((name,index)=><button type="button" role="tab" key={name} id={id+'-'+name}
        aria-selected={active===name} aria-controls={id+'-content'} tabIndex={active===name?0:-1}
        onClick={()=>onSelect(name)} onKeyDown={event=>{
          if(event.key!=='ArrowRight'&&event.key!=='ArrowLeft')return
          event.preventDefault()
          const next=tabs[(index+(event.key==='ArrowRight'?1:tabs.length-1))%tabs.length]
          onSelect(next)
          document.getElementById(id+'-'+next)?.focus()
        }}>{name}</button>)}
    </nav>
    <div role="tabpanel" id={id+'-content'} aria-labelledby={id+'-'+active}>{children}</div>
  </>
}

export function StayPropertyPage({name,price,action,onAction,children}:{name:string;price:string;action:string;onAction:()=>void;children:ReactNode}){
  return <div className="stay-property-page">
    {children}
    <footer className="stay-property-bar">
      <strong>{name}</strong><span>{price} / night</span>
      <button className="primary-btn" onClick={onAction}>{action}</button>
    </footer>
  </div>
}

export function StayLocationMap({marker,kind,nearby=[]}:{marker:TravelMapMarker;kind:'hotel'|'rental';nearby?:TravelMapMarker[]}){
  const property={...marker,price:nearby.length ? undefined : marker.price,role:'property' as const}
  return <div className="stay-location-map"><StayMap key={marker.id} kind={kind} label="Property location map"
    markers={[property,...nearby]} selected={marker.id} location/></div>
}
